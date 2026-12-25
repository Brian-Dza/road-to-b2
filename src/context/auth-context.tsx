import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CURRENT_PBKDF2_ITERATIONS,
  type DerivedVaultKeyHandle,
  decryptSecretWithVaultKey,
  deriveNonExtractableVaultKey,
  encryptSecretWithVaultKey,
  generateVaultSaltB64,
  needsVaultEnvelopeUpgrade,
  purgeLegacySessionVaultKeys,
} from "@/lib/crypto-vault.ts";
import {
  clearScopedUserProgressCache,
  loadScopedUserProgressCache,
  parseCloudProgressPayload,
  saveScopedUserProgressCache,
} from "@/lib/storage.ts";
import { supabase } from "@/lib/supabase.ts";
import { applyThemePreferenceImperatively, type ThemePreference } from "@/lib/theme.ts";
import {
  type EncryptedSecretEnvelope,
  EncryptedSecretEnvelopeSchema,
  ThemePreferenceSchema,
  type UserProfile,
  UserProfileSchema,
  type UserProfileUpdateInput,
  UserProfileUpdateInputSchema,
} from "@/schemas/account.schema.ts";
import { type CefrLevel, CefrLevelSchema } from "@/schemas/curriculum.schema.ts";
import { createInitialUserProgress, type UserProgress } from "@/schemas/progress.schema.ts";

export type AuthStatus = "loading" | "unauthenticated" | "authenticated";
type VaultStatus = "empty" | "unlocked" | "locked";
export type CloudSyncState = "synced" | "syncing" | "offline";

export type AuthActionResult =
  | {
      readonly ok: true;
      readonly messageEs?: string;
      readonly requiresEmailConfirmation?: boolean;
    }
  | { readonly ok: false; readonly errorEs: string };

export interface SignUpFormPayload {
  readonly displayName: string;
  readonly email: string;
  readonly password: string;
  readonly currentCefr: CefrLevel;
  readonly targetItepScore: number;
  readonly captchaToken?: string;
}

interface HydratedAccountBundle {
  readonly profile: UserProfile;
  readonly initialProgress: UserProgress;
  readonly hasUnsyncedLocalChanges: boolean;
  readonly recoveredFromCorruption: boolean;
  readonly freezeCloudWrites: boolean;
  readonly decryptedGeminiKey: string | null;
}

interface AuthContextValue {
  readonly status: AuthStatus;
  readonly profile: UserProfile | null;
  readonly initialProgress: UserProgress;
  readonly hasUnsyncedLocalChangesOnBoot: boolean;
  readonly recoveredFromCorruption: boolean;
  readonly freezeCloudWritesOnBoot: boolean;
  readonly decryptedGeminiApiKey: string | null;
  readonly hasDecryptedGeminiKey: boolean;
  readonly hasSessionVaultKey: boolean;
  readonly vaultStatus: VaultStatus;
  readonly cloudSyncState: CloudSyncState;
  readonly setCloudSyncState: (state: CloudSyncState) => void;
  readonly registerBeforeSignOutFlusher: (flusher: (() => Promise<void>) | null) => void;
  readonly handleUnauthorizedSession: () => void;
  readonly signIn: (
    email: string,
    password: string,
    captchaToken?: string,
  ) => Promise<AuthActionResult>;
  readonly signUp: (payload: SignUpFormPayload) => Promise<AuthActionResult>;
  readonly signOut: () => Promise<void>;
  readonly updateProfile: (input: UserProfileUpdateInput) => Promise<AuthActionResult>;
  readonly updateAccountTheme: (theme: ThemePreference) => Promise<void>;
  readonly saveEncryptedGeminiKey: (
    plainKey: string,
    passwordIfLocked?: string,
  ) => Promise<AuthActionResult>;
  readonly unlockGeminiVault: (password: string) => Promise<AuthActionResult>;
  readonly changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function isSupabaseAuthError(error: {
  readonly code?: string;
  readonly status?: number;
  readonly message?: string;
}): boolean {
  if (error.status === 401 || error.status === 403) {
    return true;
  }
  if (error.code === "PGRST301" || error.code === "PGRST302" || error.code === "42501") {
    return true;
  }
  const lower = (error.message ?? "").toLowerCase();
  return (
    lower.includes("jwt expired") ||
    lower.includes("invalid jwt") ||
    lower.includes("session_not_found") ||
    lower.includes("user from sub claim in jwt does not exist") ||
    lower.includes("invalid refresh token") ||
    lower.includes("auth session missing")
  );
}

function buildFallbackDisplayName(user: SupabaseUser): string {
  const metaName = user.user_metadata?.display_name;
  if (typeof metaName === "string" && metaName.trim().length > 0) {
    return metaName.trim().slice(0, 80);
  }
  const emailPrefix = user.email?.split("@")[0]?.trim();
  if (emailPrefix && emailPrefix.length > 0) {
    return emailPrefix.slice(0, 80);
  }
  return "Estudiante iTEP";
}

function parseProfileRow(row: Record<string, unknown> | null, user: SupabaseUser): UserProfile {
  const fallbackName = buildFallbackDisplayName(user);
  const rawName = typeof row?.display_name === "string" ? row.display_name.trim() : "";
  const displayName = rawName.length > 0 ? rawName.slice(0, 80) : fallbackName;

  const metaCefr = user.user_metadata?.current_cefr;
  const parsedCefr = CefrLevelSchema.safeParse(row?.current_cefr ?? metaCefr);
  const currentCefr: CefrLevel = parsedCefr.success ? parsedCefr.data : "B1";

  const rawTarget = row?.target_itep_score ?? user.user_metadata?.target_itep_score;
  const numericScore =
    typeof rawTarget === "number"
      ? rawTarget
      : typeof rawTarget === "string"
        ? Number.parseFloat(rawTarget)
        : 3.8;
  const targetItepScore =
    Number.isFinite(numericScore) && numericScore >= 3.5 && numericScore <= 6.0
      ? Math.round(numericScore * 10) / 10
      : 3.8;

  const examDate =
    typeof row?.exam_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.exam_date)
      ? row.exam_date
      : null;

  const rawDaily = typeof row?.daily_goal_minutes === "number" ? row.daily_goal_minutes : 140;
  const dailyGoalMinutes =
    Number.isInteger(rawDaily) && rawDaily >= 60 && rawDaily <= 300 ? rawDaily : 140;

  const parsedTheme = ThemePreferenceSchema.safeParse(row?.theme_preference);
  const themePreference: ThemePreference = parsedTheme.success ? parsedTheme.data : "system";

  const bioGoal = typeof row?.bio_goal === "string" ? row.bio_goal.slice(0, 240) : "";

  const metaSalt = user.user_metadata?.vault_salt;
  const rawSalt = typeof row?.vault_salt === "string" ? row.vault_salt : metaSalt;
  const vaultSalt =
    typeof rawSalt === "string" && rawSalt.length >= 16 && rawSalt.length <= 128 ? rawSalt : null;

  let encryptedGeminiKey: EncryptedSecretEnvelope | null = null;
  if (row?.encrypted_gemini_key !== null && row?.encrypted_gemini_key !== undefined) {
    const parsedEnvelope = EncryptedSecretEnvelopeSchema.safeParse(row.encrypted_gemini_key);
    if (parsedEnvelope.success) {
      encryptedGeminiKey = parsedEnvelope.data;
    }
  }

  return UserProfileSchema.parse({
    userId: user.id,
    email: user.email ?? "estudiante@roadtob2.app",
    displayName,
    currentCefr,
    targetItepScore,
    examDate,
    dailyGoalMinutes,
    themePreference,
    bioGoal,
    vaultSalt,
    encryptedGeminiKey,
  });
}

function translateAuthErrorEs(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Correo electrónico o contraseña incorrectos. Verifica tus credenciales.";
  }
  if (lower.includes("email not confirmed")) {
    return "Tu correo aún no está confirmado. Revisa tu bandeja de entrada y abre el enlace de verificación.";
  }
  if (lower.includes("captcha")) {
    return "La verificación de seguridad expiró. Inténtalo de nuevo.";
  }
  if (lower.includes("password") && (lower.includes("weak") || lower.includes("should contain"))) {
    return "Usa una contraseña más sólida (mínimo 8 caracteres combinando mayúsculas, minúsculas y números).";
  }
  if (lower.includes("already registered") || lower.includes("user already exists")) {
    return "No se pudo completar el registro con estos datos. Si ya tienes cuenta, inicia sesión.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Demasiados intentos seguidos. Espera unos segundos antes de volver a intentar.";
  }
  if (lower.includes("network") || lower.includes("fetch")) {
    return "Error de conexión a internet. Verifica tu red e inténtalo de nuevo.";
  }
  return "No se pudo completar la autenticación. Verifica tus datos e inténtalo de nuevo.";
}

export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initialProgress, setInitialProgress] = useState<UserProgress>(() =>
    createInitialUserProgress(),
  );
  const [hasUnsyncedLocalChangesOnBoot, setHasUnsyncedLocalChangesOnBoot] =
    useState<boolean>(false);
  const [recoveredFromCorruption, setRecoveredFromCorruption] = useState<boolean>(false);
  const [freezeCloudWritesOnBoot, setFreezeCloudWritesOnBoot] = useState<boolean>(false);
  const [decryptedGeminiApiKey, setDecryptedGeminiApiKey] = useState<string | null>(null);
  const [hasSessionVaultKey, setHasSessionVaultKey] = useState<boolean>(false);
  const [cloudSyncState, setCloudSyncState] = useState<CloudSyncState>("synced");

  const vaultKeyHandleRef = useRef<DerivedVaultKeyHandle | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const manualAuthInFlightRef = useRef<boolean>(false);
  const beforeSignOutFlusherRef = useRef<(() => Promise<void>) | null>(null);

  const registerBeforeSignOutFlusher = useCallback((flusher: (() => Promise<void>) | null) => {
    beforeSignOutFlusherRef.current = flusher;
  }, []);

  const clearAuthState = useCallback((userIdToPurge?: string | null) => {
    const targetUserId = userIdToPurge ?? activeUserIdRef.current;
    if (targetUserId) {
      clearScopedUserProgressCache(targetUserId);
    }
    activeUserIdRef.current = null;
    vaultKeyHandleRef.current = null;
    purgeLegacySessionVaultKeys();
    setProfile(null);
    setInitialProgress(createInitialUserProgress());
    setHasUnsyncedLocalChangesOnBoot(false);
    setRecoveredFromCorruption(false);
    setFreezeCloudWritesOnBoot(false);
    setDecryptedGeminiApiKey(null);
    setHasSessionVaultKey(false);
    setStatus("unauthenticated");
  }, []);

  const handleUnauthorizedSession = useCallback(() => {
    const outgoingUserId = activeUserIdRef.current;
    void supabase.auth.signOut({ scope: "local" }).finally(() => {
      if (typeof window !== "undefined") {
        window.location.hash = "#/login";
      }
      clearAuthState(outgoingUserId);
    });
  }, [clearAuthState]);

  const hydrateUserFromCloud = useCallback(
    async (
      user: SupabaseUser,
      passwordIfJustEntered?: string,
    ): Promise<HydratedAccountBundle | null> => {
      purgeLegacySessionVaultKeys();
      const localCache = loadScopedUserProgressCache(user.id);

      const [profileRes, progressRes] = await Promise.all([
        supabase.from("user_profiles").select("*").eq("user_id", user.id).maybeSingle(),
        supabase
          .from("user_study_progress")
          .select("progress_payload, updated_at")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);

      if (
        (profileRes.error && isSupabaseAuthError(profileRes.error)) ||
        (progressRes.error && isSupabaseAuthError(progressRes.error))
      ) {
        return null;
      }

      let resolvedProfile = parseProfileRow(
        (profileRes.data as Record<string, unknown> | null) ?? null,
        user,
      );

      if (!profileRes.data && !profileRes.error) {
        const freshSalt = resolvedProfile.vaultSalt ?? generateVaultSaltB64();
        await supabase.from("user_profiles").upsert(
          {
            user_id: user.id,
            display_name: resolvedProfile.displayName,
            current_cefr: resolvedProfile.currentCefr,
            target_itep_score: resolvedProfile.targetItepScore,
            vault_salt: freshSalt,
          },
          { onConflict: "user_id" },
        );
        resolvedProfile = { ...resolvedProfile, vaultSalt: freshSalt };
      }

      let resolvedVaultHandle: DerivedVaultKeyHandle | null =
        activeUserIdRef.current === user.id ? vaultKeyHandleRef.current : null;
      let decryptedKey: string | null = null;

      if (passwordIfJustEntered) {
        const existingEnvelope = resolvedProfile.encryptedGeminiKey;
        const targetSalt =
          existingEnvelope?.saltB64 ?? resolvedProfile.vaultSalt ?? generateVaultSaltB64();

        if (!resolvedProfile.vaultSalt) {
          await supabase
            .from("user_profiles")
            .update({ vault_salt: targetSalt })
            .eq("user_id", user.id);
          resolvedProfile = { ...resolvedProfile, vaultSalt: targetSalt };
        }

        const initialIterations = existingEnvelope?.iterations ?? CURRENT_PBKDF2_ITERATIONS;
        resolvedVaultHandle = await deriveNonExtractableVaultKey(
          passwordIfJustEntered,
          targetSalt,
          initialIterations,
        );

        if (existingEnvelope) {
          try {
            decryptedKey = await decryptSecretWithVaultKey(
              existingEnvelope,
              resolvedVaultHandle,
              user.id,
            );

            // Transparently upgrade v1 or low-iteration envelopes to v2 (600k PBKDF2 + AAD)
            if (needsVaultEnvelopeUpgrade(existingEnvelope)) {
              const upgradedSalt = generateVaultSaltB64();
              const upgradedHandle = await deriveNonExtractableVaultKey(
                passwordIfJustEntered,
                upgradedSalt,
                CURRENT_PBKDF2_ITERATIONS,
              );
              const upgradedEnvelope = await encryptSecretWithVaultKey(
                decryptedKey,
                upgradedHandle,
                user.id,
              );
              const { error: upgradeErr } = await supabase
                .from("user_profiles")
                .update({
                  vault_salt: upgradedSalt,
                  encrypted_gemini_key: upgradedEnvelope,
                })
                .eq("user_id", user.id);

              if (!upgradeErr) {
                resolvedVaultHandle = upgradedHandle;
                resolvedProfile = {
                  ...resolvedProfile,
                  vaultSalt: upgradedSalt,
                  encryptedGeminiKey: upgradedEnvelope,
                };
              }
            }
          } catch {
            decryptedKey = null;
          }
        }
      } else if (resolvedProfile.encryptedGeminiKey && resolvedVaultHandle) {
        try {
          decryptedKey = await decryptSecretWithVaultKey(
            resolvedProfile.encryptedGeminiKey,
            resolvedVaultHandle,
            user.id,
          );
        } catch {
          decryptedKey = null;
          resolvedVaultHandle = null;
        }
      }

      vaultKeyHandleRef.current = resolvedVaultHandle;

      let resolvedProgress = localCache.progress;
      let hasUnsynced = false;
      let hadCorruption = localCache.recoveredFromCorruption;
      let freezeCloudWrites = false;

      const cloudUpdatedRaw = progressRes.data?.updated_at;
      const parsedCloudUpdatedMs =
        typeof cloudUpdatedRaw === "string" ? Date.parse(cloudUpdatedRaw) : 0;
      const cloudUpdatedMs = Number.isFinite(parsedCloudUpdatedMs) ? parsedCloudUpdatedMs : 0;

      const cloudParsed = progressRes.data
        ? parseCloudProgressPayload(progressRes.data.progress_payload)
        : null;

      if (cloudParsed?.hadSchemaError) {
        hadCorruption = true;
        freezeCloudWrites = true;
      }

      const localHasUnsynced =
        localCache.hasCachedEntry && localCache.updatedAtMs > localCache.syncedAtMs;
      const cloudHasValidData = Boolean(
        cloudParsed && !cloudParsed.isEmptyObject && !cloudParsed.hadSchemaError,
      );

      if (localHasUnsynced && (!cloudHasValidData || localCache.updatedAtMs >= cloudUpdatedMs)) {
        resolvedProgress = localCache.progress;
        hasUnsynced = !freezeCloudWrites;
      } else if (cloudHasValidData && cloudParsed) {
        resolvedProgress = cloudParsed.progress;
        const effectiveTs = Math.max(cloudUpdatedMs, Date.now());
        saveScopedUserProgressCache(user.id, resolvedProgress, {
          updatedAtMs: effectiveTs,
          syncedAtMs: effectiveTs,
        });
      } else if (!localCache.hasCachedEntry) {
        resolvedProgress = createInitialUserProgress();
        if (!progressRes.error && !progressRes.data) {
          await supabase.from("user_study_progress").upsert(
            {
              user_id: user.id,
              schema_version: 1,
              progress_payload: {},
            },
            { onConflict: "user_id" },
          );
        }
      }

      if (profileRes.error || progressRes.error) {
        setCloudSyncState("offline");
      } else {
        setCloudSyncState("synced");
      }

      return {
        profile: resolvedProfile,
        initialProgress: resolvedProgress,
        hasUnsyncedLocalChanges: hasUnsynced,
        recoveredFromCorruption: hadCorruption,
        freezeCloudWrites,
        decryptedGeminiKey: decryptedKey,
      };
    },
    [],
  );

  const applyHydratedBundle = useCallback((bundle: HydratedAccountBundle) => {
    activeUserIdRef.current = bundle.profile.userId;
    setProfile(bundle.profile);
    setInitialProgress(bundle.initialProgress);
    setHasUnsyncedLocalChangesOnBoot(bundle.hasUnsyncedLocalChanges);
    setRecoveredFromCorruption(bundle.recoveredFromCorruption);
    setFreezeCloudWritesOnBoot(bundle.freezeCloudWrites);
    setDecryptedGeminiApiKey(bundle.decryptedGeminiKey);
    setHasSessionVaultKey(vaultKeyHandleRef.current !== null);
    applyThemePreferenceImperatively(bundle.profile.themePreference);
    setStatus("authenticated");
  }, []);

  useEffect(() => {
    let cancelled = false;
    purgeLegacySessionVaultKeys();

    const bootstrapSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (cancelled) {
          return;
        }

        if (!session?.user) {
          setStatus("unauthenticated");
          return;
        }

        // Verify token validity against Supabase Auth server (prevent stale revoked sessions)
        let verifiedUser: SupabaseUser = session.user;
        const { data: userData, error: userErr } = await supabase.auth.getUser();
        if (cancelled) {
          return;
        }

        if (userErr) {
          if (isSupabaseAuthError(userErr)) {
            await supabase.auth.signOut({ scope: "local" });
            clearAuthState(session.user.id);
            return;
          }
          // Network/offline error: allow cached session only if JWT is not already expired
          const nowSec = Math.floor(Date.now() / 1000);
          if (typeof session.expires_at === "number" && session.expires_at <= nowSec) {
            clearAuthState(session.user.id);
            return;
          }
        } else if (userData.user) {
          verifiedUser = userData.user;
        }

        const bundle = await hydrateUserFromCloud(verifiedUser);
        if (cancelled) {
          return;
        }
        if (!bundle) {
          await supabase.auth.signOut({ scope: "local" });
          clearAuthState(verifiedUser.id);
          return;
        }
        applyHydratedBundle(bundle);
      } catch {
        if (!cancelled) {
          setStatus("unauthenticated");
        }
      }
    };

    void bootstrapSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (manualAuthInFlightRef.current) {
        return;
      }
      if (event === "SIGNED_OUT" || !session?.user) {
        if (!cancelled) {
          clearAuthState();
        }
        return;
      }
      if (event === "SIGNED_IN" && activeUserIdRef.current !== session.user.id) {
        const nextUser = session.user;
        queueMicrotask(() => {
          void hydrateUserFromCloud(nextUser).then((bundle) => {
            if (cancelled) {
              return;
            }
            if (!bundle) {
              clearAuthState(nextUser.id);
              return;
            }
            applyHydratedBundle(bundle);
          });
        });
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [applyHydratedBundle, clearAuthState, hydrateUserFromCloud]);

  const signIn = useCallback(
    async (email: string, password: string, captchaToken?: string): Promise<AuthActionResult> => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        return {
          ok: false,
          errorEs: "Ingresa tu correo electrónico y tu contraseña.",
        };
      }

      manualAuthInFlightRef.current = true;
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
          ...(captchaToken ? { options: { captchaToken } } : {}),
        });

        if (error || !data.user) {
          return {
            ok: false,
            errorEs: translateAuthErrorEs(error?.message ?? ""),
          };
        }

        const bundle = await hydrateUserFromCloud(data.user, password);
        if (!bundle) {
          await supabase.auth.signOut({ scope: "local" });
          clearAuthState(data.user.id);
          return {
            ok: false,
            errorEs: "Tu sesión no pudo validarse en el servidor. Intenta iniciar sesión de nuevo.",
          };
        }

        applyHydratedBundle(bundle);
        return { ok: true };
      } finally {
        manualAuthInFlightRef.current = false;
      }
    },
    [applyHydratedBundle, clearAuthState, hydrateUserFromCloud],
  );

  const signUp = useCallback(
    async (payload: SignUpFormPayload): Promise<AuthActionResult> => {
      const displayName = payload.displayName.trim();
      const email = payload.email.trim().toLowerCase();
      const password = payload.password;

      if (displayName.length < 1 || displayName.length > 80) {
        return { ok: false, errorEs: "Ingresa tu nombre o alias (1 a 80 caracteres)." };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return { ok: false, errorEs: "Ingresa un correo electrónico válido." };
      }
      if (password.length < 8 || password.length > 128) {
        return { ok: false, errorEs: "La contraseña debe tener entre 8 y 128 caracteres." };
      }

      const vaultSalt = generateVaultSaltB64();
      const emailRedirectTo =
        typeof window !== "undefined" ? `${window.location.origin}/#/login` : undefined;

      manualAuthInFlightRef.current = true;
      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            ...(emailRedirectTo ? { emailRedirectTo } : {}),
            ...(payload.captchaToken ? { captchaToken: payload.captchaToken } : {}),
            data: {
              display_name: displayName,
              current_cefr: payload.currentCefr,
              target_itep_score: payload.targetItepScore,
              vault_salt: vaultSalt,
            },
          },
        });

        if (error) {
          return {
            ok: false,
            errorEs: translateAuthErrorEs(error.message),
          };
        }

        // Email confirmation enabled in Supabase Auth (secure production flow)
        if (!data.session || !data.user) {
          return {
            ok: true,
            requiresEmailConfirmation: true,
            messageEs:
              "Revisa tu correo electrónico y abre el enlace de verificación para activar tu cuenta. Luego podrás iniciar sesión con tu contraseña.",
          };
        }

        const bundle = await hydrateUserFromCloud(data.user, password);
        if (!bundle) {
          await supabase.auth.signOut({ scope: "local" });
          clearAuthState(data.user.id);
          return {
            ok: false,
            errorEs: "No se pudo inicializar tu cuenta en este momento. Intenta iniciar sesión.",
          };
        }

        applyHydratedBundle(bundle);
        return { ok: true };
      } finally {
        manualAuthInFlightRef.current = false;
      }
    },
    [applyHydratedBundle, clearAuthState, hydrateUserFromCloud],
  );

  const signOut = useCallback(async (): Promise<void> => {
    const outgoingUserId = activeUserIdRef.current;
    manualAuthInFlightRef.current = true;
    try {
      // Flush any pending local progress to Supabase before invalidating the session JWT
      await beforeSignOutFlusherRef.current?.();
      await supabase.auth.signOut();
    } catch {
      // Proceed with local teardown even if remote sign-out fails while offline
    } finally {
      if (typeof window !== "undefined") {
        window.location.hash = "#/";
      }
      clearAuthState(outgoingUserId);
      manualAuthInFlightRef.current = false;
    }
  }, [clearAuthState]);

  const updateProfile = useCallback(
    async (input: UserProfileUpdateInput): Promise<AuthActionResult> => {
      if (!profile) {
        return { ok: false, errorEs: "No hay una sesión activa." };
      }

      const validated = UserProfileUpdateInputSchema.safeParse(input);
      if (!validated.success) {
        const msg = validated.error.issues[0]?.message ?? "Revisa los campos de tu perfil.";
        return { ok: false, errorEs: msg };
      }

      setCloudSyncState("syncing");
      const { error } = await supabase
        .from("user_profiles")
        .update({
          display_name: validated.data.displayName,
          current_cefr: validated.data.currentCefr,
          target_itep_score: validated.data.targetItepScore,
          exam_date: validated.data.examDate,
          daily_goal_minutes: validated.data.dailyGoalMinutes,
          bio_goal: validated.data.bioGoal,
        })
        .eq("user_id", profile.userId);

      if (error) {
        if (isSupabaseAuthError(error)) {
          handleUnauthorizedSession();
          return {
            ok: false,
            errorEs: "Tu sesión expiró. Vuelve a iniciar sesión para guardar tus cambios.",
          };
        }
        setCloudSyncState("offline");
        return {
          ok: false,
          errorEs: "No se pudo guardar el perfil en la nube. Verifica tu conexión.",
        };
      }

      setCloudSyncState("synced");
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: validated.data.displayName,
              currentCefr: validated.data.currentCefr,
              targetItepScore: validated.data.targetItepScore,
              examDate: validated.data.examDate,
              dailyGoalMinutes: validated.data.dailyGoalMinutes,
              bioGoal: validated.data.bioGoal,
            }
          : null,
      );

      return {
        ok: true,
        messageEs: "Perfil personal actualizado y sincronizado en tu cuenta.",
      };
    },
    [handleUnauthorizedSession, profile],
  );

  const updateAccountTheme = useCallback(
    async (theme: ThemePreference): Promise<void> => {
      applyThemePreferenceImperatively(theme);
      if (!profile) {
        return;
      }
      setProfile((prev) => (prev ? { ...prev, themePreference: theme } : null));
      const { error } = await supabase
        .from("user_profiles")
        .update({ theme_preference: theme })
        .eq("user_id", profile.userId);
      if (error) {
        if (isSupabaseAuthError(error)) {
          handleUnauthorizedSession();
          return;
        }
        setCloudSyncState("offline");
      } else {
        setCloudSyncState("synced");
      }
    },
    [handleUnauthorizedSession, profile],
  );

  const saveEncryptedGeminiKey = useCallback(
    async (plainKey: string, passwordIfLocked?: string): Promise<AuthActionResult> => {
      if (!profile) {
        return { ok: false, errorEs: "No hay una sesión activa." };
      }

      const trimmed = plainKey.trim();
      if (trimmed.length === 0) {
        // Require re-authentication if an encrypted vault exists and is currently locked
        if (profile.encryptedGeminiKey && !vaultKeyHandleRef.current) {
          if (!passwordIfLocked || passwordIfLocked.length === 0) {
            return {
              ok: false,
              errorEs:
                "Ingresa tu contraseña para confirmar que deseas eliminar tu clave de Gemini.",
            };
          }

          manualAuthInFlightRef.current = true;
          try {
            const { error: verifyErr } = await supabase.auth.signInWithPassword({
              email: profile.email,
              password: passwordIfLocked,
            });
            if (verifyErr) {
              return {
                ok: false,
                errorEs: "La contraseña ingresada no coincide con tu cuenta.",
              };
            }
          } finally {
            manualAuthInFlightRef.current = false;
          }
        }

        setCloudSyncState("syncing");
        const { error } = await supabase
          .from("user_profiles")
          .update({ encrypted_gemini_key: null })
          .eq("user_id", profile.userId);

        if (error) {
          if (isSupabaseAuthError(error)) {
            handleUnauthorizedSession();
            return {
              ok: false,
              errorEs: "Tu sesión expiró. Vuelve a iniciar sesión.",
            };
          }
          setCloudSyncState("offline");
          return {
            ok: false,
            errorEs: "No se pudo eliminar tu clave en la nube. Intenta de nuevo.",
          };
        }

        setCloudSyncState("synced");
        setDecryptedGeminiApiKey(null);
        setProfile((prev) => (prev ? { ...prev, encryptedGeminiKey: null } : null));
        return {
          ok: true,
          messageEs: "Tu clave de Gemini fue eliminada de esta cuenta.",
        };
      }

      if (trimmed.length < 16 || trimmed.length > 256 || !/^[!-~]+$/.test(trimmed)) {
        return {
          ok: false,
          errorEs: "Formato de clave inválido. Pega tu clave de Google AI Studio sin espacios.",
        };
      }

      let keyHandle = vaultKeyHandleRef.current;

      // Require re-derivation with current baseline if vault is locked or using legacy iterations
      if (!keyHandle || keyHandle.iterations < CURRENT_PBKDF2_ITERATIONS) {
        if (!passwordIfLocked || passwordIfLocked.length === 0) {
          return {
            ok: false,
            errorEs: "Confirma tu contraseña para guardar tu clave de Gemini de forma protegida.",
          };
        }

        manualAuthInFlightRef.current = true;
        try {
          const { error: verifyErr } = await supabase.auth.signInWithPassword({
            email: profile.email,
            password: passwordIfLocked,
          });
          if (verifyErr) {
            return {
              ok: false,
              errorEs: "La contraseña ingresada no coincide con tu cuenta.",
            };
          }
        } finally {
          manualAuthInFlightRef.current = false;
        }

        const effectiveSalt = generateVaultSaltB64();
        keyHandle = await deriveNonExtractableVaultKey(
          passwordIfLocked,
          effectiveSalt,
          CURRENT_PBKDF2_ITERATIONS,
        );
        vaultKeyHandleRef.current = keyHandle;
        setHasSessionVaultKey(true);
      }

      const envelope = await encryptSecretWithVaultKey(trimmed, keyHandle, profile.userId);

      setCloudSyncState("syncing");
      const { error } = await supabase
        .from("user_profiles")
        .update({
          vault_salt: keyHandle.saltB64,
          encrypted_gemini_key: envelope,
        })
        .eq("user_id", profile.userId);

      if (error) {
        if (isSupabaseAuthError(error)) {
          handleUnauthorizedSession();
          return {
            ok: false,
            errorEs: "Tu sesión expiró. Vuelve a iniciar sesión para guardar tu clave.",
          };
        }
        setCloudSyncState("offline");
        return {
          ok: false,
          errorEs: "No se pudo guardar tu clave en la nube. Verifica tu conexión.",
        };
      }

      setCloudSyncState("synced");
      setDecryptedGeminiApiKey(trimmed);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              vaultSalt: keyHandle.saltB64,
              encryptedGeminiKey: envelope,
            }
          : null,
      );

      return {
        ok: true,
        messageEs: "Tu clave de Gemini se guardó de forma segura en tu cuenta.",
      };
    },
    [handleUnauthorizedSession, profile],
  );

  const unlockGeminiVault = useCallback(
    async (password: string): Promise<AuthActionResult> => {
      if (!profile?.encryptedGeminiKey) {
        return { ok: false, errorEs: "No hay ninguna clave guardada en tu cuenta." };
      }
      if (!password) {
        return { ok: false, errorEs: "Ingresa tu contraseña para activar tu clave." };
      }

      try {
        let keyHandle = await deriveNonExtractableVaultKey(
          password,
          profile.encryptedGeminiKey.saltB64,
          profile.encryptedGeminiKey.iterations,
        );
        const plain = await decryptSecretWithVaultKey(
          profile.encryptedGeminiKey,
          keyHandle,
          profile.userId,
        );

        let nextSalt = profile.vaultSalt;
        let nextEnvelope: EncryptedSecretEnvelope = profile.encryptedGeminiKey;

        if (needsVaultEnvelopeUpgrade(profile.encryptedGeminiKey)) {
          const upgradedSalt = generateVaultSaltB64();
          const upgradedHandle = await deriveNonExtractableVaultKey(
            password,
            upgradedSalt,
            CURRENT_PBKDF2_ITERATIONS,
          );
          const upgradedEnvelope = await encryptSecretWithVaultKey(
            plain,
            upgradedHandle,
            profile.userId,
          );
          const { error: upgradeErr } = await supabase
            .from("user_profiles")
            .update({
              vault_salt: upgradedSalt,
              encrypted_gemini_key: upgradedEnvelope,
            })
            .eq("user_id", profile.userId);

          if (!upgradeErr) {
            keyHandle = upgradedHandle;
            nextSalt = upgradedSalt;
            nextEnvelope = upgradedEnvelope;
          }
        }

        vaultKeyHandleRef.current = keyHandle;
        setHasSessionVaultKey(true);
        setDecryptedGeminiApiKey(plain);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                vaultSalt: nextSalt,
                encryptedGeminiKey: nextEnvelope,
              }
            : null,
        );

        return {
          ok: true,
          messageEs: "Tu clave de Gemini quedó activada para esta sesión.",
        };
      } catch {
        return {
          ok: false,
          errorEs: "Contraseña incorrecta. No se pudo activar tu clave de Gemini.",
        };
      }
    },
    [profile],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<AuthActionResult> => {
      if (!profile) {
        return { ok: false, errorEs: "No hay una sesión activa." };
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        return {
          ok: false,
          errorEs: "La nueva contraseña debe tener entre 8 y 128 caracteres.",
        };
      }
      if (currentPassword === newPassword) {
        return {
          ok: false,
          errorEs: "La nueva contraseña debe ser distinta a la actual.",
        };
      }

      manualAuthInFlightRef.current = true;
      try {
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email: profile.email,
          password: currentPassword,
        });
        if (verifyErr) {
          return {
            ok: false,
            errorEs: "La contraseña actual es incorrecta.",
          };
        }

        let plainGeminiToReencrypt: string | null = decryptedGeminiApiKey;
        if (!plainGeminiToReencrypt && profile.encryptedGeminiKey) {
          try {
            const oldKeyHandle = await deriveNonExtractableVaultKey(
              currentPassword,
              profile.encryptedGeminiKey.saltB64,
              profile.encryptedGeminiKey.iterations,
            );
            plainGeminiToReencrypt = await decryptSecretWithVaultKey(
              profile.encryptedGeminiKey,
              oldKeyHandle,
              profile.userId,
            );
          } catch {
            return {
              ok: false,
              errorEs:
                "No pudimos verificar tu clave de Gemini actual. Elimínala en Ajustes antes de cambiar tu contraseña.",
            };
          }
        }

        const previousSalt = profile.vaultSalt;
        const previousEnvelope = profile.encryptedGeminiKey;

        const newSalt = generateVaultSaltB64();
        const newKeyHandle = await deriveNonExtractableVaultKey(
          newPassword,
          newSalt,
          CURRENT_PBKDF2_ITERATIONS,
        );
        const newEnvelope: EncryptedSecretEnvelope | null = plainGeminiToReencrypt
          ? await encryptSecretWithVaultKey(plainGeminiToReencrypt, newKeyHandle, profile.userId)
          : null;

        // Step 1: persist re-encrypted vault first so auth password never drifts ahead on network errors
        setCloudSyncState("syncing");
        const { error: profileErr } = await supabase
          .from("user_profiles")
          .update({
            vault_salt: newSalt,
            encrypted_gemini_key: newEnvelope,
          })
          .eq("user_id", profile.userId);

        if (profileErr) {
          setCloudSyncState("offline");
          return {
            ok: false,
            errorEs:
              "No se pudo actualizar tu protección en la nube. Tu contraseña no cambió; verifica tu conexión e inténtalo de nuevo.",
          };
        }

        // Step 2: rotate password in Supabase Auth; roll back vault row if rotation fails
        const { error: updateAuthErr } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (updateAuthErr) {
          await supabase
            .from("user_profiles")
            .update({
              vault_salt: previousSalt,
              encrypted_gemini_key: previousEnvelope,
            })
            .eq("user_id", profile.userId);

          setCloudSyncState("synced");
          return {
            ok: false,
            errorEs:
              "No se pudo actualizar la contraseña. Elige una contraseña distinta y segura; tus datos siguen intactos.",
          };
        }

        // Step 3: revoke active sessions on other devices after credential rotation
        try {
          await supabase.auth.signOut({ scope: "others" });
        } catch {
          // Non-fatal if no secondary sessions exist
        }

        setCloudSyncState("synced");
        vaultKeyHandleRef.current = newKeyHandle;
        setHasSessionVaultKey(true);
        if (plainGeminiToReencrypt) {
          setDecryptedGeminiApiKey(plainGeminiToReencrypt);
        }
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                vaultSalt: newSalt,
                encryptedGeminiKey: newEnvelope,
              }
            : null,
        );

        return {
          ok: true,
          messageEs:
            "Contraseña actualizada y sesiones en otros dispositivos cerradas por seguridad.",
        };
      } catch {
        return {
          ok: false,
          errorEs: "Ocurrió un error al actualizar tu contraseña. Inténtalo de nuevo.",
        };
      } finally {
        manualAuthInFlightRef.current = false;
      }
    },
    [decryptedGeminiApiKey, profile],
  );

  const vaultStatus: VaultStatus = useMemo(() => {
    if (!profile?.encryptedGeminiKey) {
      return "empty";
    }
    return decryptedGeminiApiKey ? "unlocked" : "locked";
  }, [decryptedGeminiApiKey, profile?.encryptedGeminiKey]);

  const hasDecryptedGeminiKey = Boolean(
    decryptedGeminiApiKey && decryptedGeminiApiKey.trim().length > 0,
  );

  const value: AuthContextValue = useMemo(
    () => ({
      status,
      profile,
      initialProgress,
      hasUnsyncedLocalChangesOnBoot,
      recoveredFromCorruption,
      freezeCloudWritesOnBoot,
      decryptedGeminiApiKey,
      hasDecryptedGeminiKey,
      hasSessionVaultKey,
      vaultStatus,
      cloudSyncState,
      setCloudSyncState,
      registerBeforeSignOutFlusher,
      handleUnauthorizedSession,
      signIn,
      signUp,
      signOut,
      updateProfile,
      updateAccountTheme,
      saveEncryptedGeminiKey,
      unlockGeminiVault,
      changePassword,
    }),
    [
      changePassword,
      cloudSyncState,
      decryptedGeminiApiKey,
      freezeCloudWritesOnBoot,
      handleUnauthorizedSession,
      hasDecryptedGeminiKey,
      hasSessionVaultKey,
      hasUnsyncedLocalChangesOnBoot,
      initialProgress,
      profile,
      recoveredFromCorruption,
      registerBeforeSignOutFlusher,
      saveEncryptedGeminiKey,
      signIn,
      signOut,
      signUp,
      status,
      unlockGeminiVault,
      updateAccountTheme,
      updateProfile,
      vaultStatus,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be called inside <AuthProvider>");
  }
  return ctx;
}
