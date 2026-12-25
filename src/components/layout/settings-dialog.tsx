import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Unlock,
  Upload,
  UserCog,
  X,
} from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useAuth } from "@/context/auth-context.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { type ThemePreference, useThemePreference } from "@/lib/theme.ts";
import { cn } from "@/lib/utils.ts";
import type { CefrLevel } from "@/schemas/curriculum.schema.ts";

export interface SettingsDialogProps {
  readonly dialogRef: RefObject<HTMLDialogElement | null>;
}

const CEFR_OPTIONS: readonly CefrLevel[] = ["A1", "A2", "B1", "B2"];
const TARGET_SCORE_CHOICES: readonly number[] = [3.5, 3.8, 4.2, 4.5];
const DAILY_MINUTES_CHOICES: readonly number[] = [120, 140, 160, 180];

export function SettingsDialog({ dialogRef }: SettingsDialogProps) {
  const titleId = useId();
  const profileNameId = useId();
  const examDateId = useId();
  const bioGoalId = useId();
  const apiKeyId = useId();
  const apiKeyHintId = useId();
  const unlockPwdId = useId();
  const currentPwdId = useId();
  const newPwdId = useId();
  const importInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    profile,
    vaultStatus,
    decryptedGeminiApiKey,
    hasDecryptedGeminiKey,
    hasSessionVaultKey,
    updateProfile,
    updateAccountTheme,
    saveEncryptedGeminiKey,
    unlockGeminiVault,
    changePassword,
    signOut,
  } = useAuth();

  const {
    hasLegacyBrowserProgress,
    exportBackupJson,
    importBackupJsonText,
    importLegacyBrowserProgress,
    resetAllProgress,
  } = useProgress();

  const { preference, systemIsDark, setThemePreference } = useThemePreference();

  // Profile form state
  const [displayNameDraft, setDisplayNameDraft] = useState<string>(profile?.displayName ?? "");
  const [currentCefrDraft, setCurrentCefrDraft] = useState<CefrLevel>(profile?.currentCefr ?? "B1");
  const [targetScoreDraft, setTargetScoreDraft] = useState<number>(profile?.targetItepScore ?? 3.8);
  const [examDateDraft, setExamDateDraft] = useState<string>(profile?.examDate ?? "");
  const [dailyMinutesDraft, setDailyMinutesDraft] = useState<number>(
    profile?.dailyGoalMinutes ?? 140,
  );
  const [bioGoalDraft, setBioGoalDraft] = useState<string>(profile?.bioGoal ?? "");
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  // Encrypted Gemini API key vault state
  const [apiKeyDraft, setApiKeyDraft] = useState<string>(decryptedGeminiApiKey ?? "");
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [vaultPasswordDraft, setVaultPasswordDraft] = useState<string>("");
  const [isSavingKey, setIsSavingKey] = useState<boolean>(false);

  // Password change state
  const [currentPasswordDraft, setCurrentPasswordDraft] = useState<string>("");
  const [newPasswordDraft, setNewPasswordDraft] = useState<string>("");
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);

  // Backup & reset state
  const [confirmingReset, setConfirmingReset] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    readonly tone: "success" | "error";
    readonly text: string;
  } | null>(null);

  useEffect(() => {
    if (!profile) {
      return;
    }
    setDisplayNameDraft(profile.displayName);
    setCurrentCefrDraft(profile.currentCefr);
    setTargetScoreDraft(profile.targetItepScore);
    setExamDateDraft(profile.examDate ?? "");
    setDailyMinutesDraft(profile.dailyGoalMinutes);
    setBioGoalDraft(profile.bioGoal);
  }, [profile]);

  useEffect(() => {
    setApiKeyDraft(decryptedGeminiApiKey ?? "");
  }, [decryptedGeminiApiKey]);

  useEffect(() => {
    const dialogEl = dialogRef.current;
    if (!dialogEl) {
      return;
    }

    const handleClose = () => {
      dialogEl.returnValue = "";
      setConfirmingReset(false);
      setVaultPasswordDraft("");
      setCurrentPasswordDraft("");
      setNewPasswordDraft("");
      setFeedback(null);
    };

    dialogEl.addEventListener("close", handleClose);
    return () => {
      dialogEl.removeEventListener("close", handleClose);
    };
  }, [dialogRef]);

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingProfile) {
      return;
    }
    setIsSavingProfile(true);
    try {
      const res = await updateProfile({
        displayName: displayNameDraft,
        currentCefr: currentCefrDraft,
        targetItepScore: targetScoreDraft,
        examDate: examDateDraft.trim().length > 0 ? examDateDraft.trim() : null,
        dailyGoalMinutes: dailyMinutesDraft,
        bioGoal: bioGoalDraft,
      });
      if (res.ok) {
        setFeedback({
          tone: "success",
          text: res.messageEs ?? "Perfil actualizado correctamente.",
        });
      } else {
        setFeedback({ tone: "error", text: res.errorEs });
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSelectTheme = (next: ThemePreference) => {
    setThemePreference(next);
    void updateAccountTheme(next);
  };

  const handleSaveApiKey = async () => {
    if (isSavingKey) {
      return;
    }
    setIsSavingKey(true);
    try {
      const res = await saveEncryptedGeminiKey(apiKeyDraft, vaultPasswordDraft);
      if (res.ok) {
        setVaultPasswordDraft("");
        setFeedback({
          tone: "success",
          text:
            res.messageEs ??
            (apiKeyDraft.trim().length > 0
              ? "Tu clave de Gemini se guardó de forma segura en tu cuenta."
              : "Tu clave de Gemini fue eliminada de tu cuenta."),
        });
      } else {
        setFeedback({ tone: "error", text: res.errorEs });
      }
    } finally {
      setIsSavingKey(false);
    }
  };

  const handleClearApiKey = async () => {
    if (isSavingKey) {
      return;
    }
    setIsSavingKey(true);
    try {
      const res = await saveEncryptedGeminiKey("", vaultPasswordDraft);
      if (res.ok) {
        setApiKeyDraft("");
        setVaultPasswordDraft("");
        setFeedback({
          tone: "success",
          text: res.messageEs ?? "Tu clave de Gemini fue eliminada.",
        });
      } else {
        setFeedback({ tone: "error", text: res.errorEs });
      }
    } finally {
      setIsSavingKey(false);
    }
  };

  const handleUnlockVault = async () => {
    if (isSavingKey) {
      return;
    }
    setIsSavingKey(true);
    try {
      const res = await unlockGeminiVault(vaultPasswordDraft);
      if (res.ok) {
        setVaultPasswordDraft("");
        setFeedback({
          tone: "success",
          text: res.messageEs ?? "Tu clave de Gemini quedó activada para esta sesión.",
        });
      } else {
        setFeedback({ tone: "error", text: res.errorEs });
      }
    } finally {
      setIsSavingKey(false);
    }
  };

  const handlePasswordChangeSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isChangingPassword) {
      return;
    }
    setIsChangingPassword(true);
    try {
      const res = await changePassword(currentPasswordDraft, newPasswordDraft);
      if (res.ok) {
        setCurrentPasswordDraft("");
        setNewPasswordDraft("");
        setFeedback({
          tone: "success",
          text: res.messageEs ?? "Contraseña actualizada correctamente.",
        });
      } else {
        setFeedback({ tone: "error", text: res.errorEs });
      }
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleExport = () => {
    exportBackupJson();
    setFeedback({
      tone: "success",
      text: "Descarga iniciada: road-to-b2-backup.json",
    });
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = "";
    if (!selectedFile) {
      return;
    }

    if (selectedFile.size > 2 * 1024 * 1024) {
      setFeedback({
        tone: "error",
        text: "El archivo supera el límite máximo permitido de 2 MB.",
      });
      return;
    }

    try {
      const rawText = await selectedFile.text();
      const result = importBackupJsonText(rawText);
      if (result.ok) {
        setFeedback({ tone: "success", text: result.messageEs });
      } else {
        setFeedback({ tone: "error", text: result.errorEs });
      }
    } catch {
      setFeedback({
        tone: "error",
        text: "No se pudo leer el archivo seleccionado. Verifica que sea un respaldo válido.",
      });
    }
  };

  const handleImportLegacy = () => {
    const res = importLegacyBrowserProgress();
    if (res.ok) {
      setFeedback({ tone: "success", text: res.messageEs });
    } else {
      setFeedback({ tone: "error", text: res.errorEs });
    }
  };

  const handleConfirmReset = () => {
    resetAllProgress();
    setConfirmingReset(false);
    setFeedback({
      tone: "success",
      text: "Tu progreso se reinició a su estado inicial.",
    });
  };

  const handleSignOutFromDialog = async () => {
    dialogRef.current?.close();
    await signOut();
  };

  const themeOptions: readonly {
    readonly id: ThemePreference;
    readonly label: string;
    readonly Icon: typeof Monitor;
  }[] = [
    {
      id: "system",
      label: `Sistema (${systemIsDark ? "oscuro" : "claro"})`,
      Icon: Monitor,
    },
    { id: "light", label: "Claro", Icon: Sun },
    { id: "dark", label: "Oscuro", Icon: Moon },
  ];

  const vaultStatusLabel =
    vaultStatus === "unlocked"
      ? "Activa y protegida"
      : vaultStatus === "locked"
        ? "Bloqueada"
        : "Sin configurar";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto w-[min(95dvw,44rem)] rounded-3xl border border-line bg-card p-0 text-ink shadow-2xl"
    >
      <div className="max-h-[88dvh] overflow-y-auto p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-line/80 pb-4">
          <div>
            <h2 id={titleId} className="text-lg font-bold tracking-tight text-ink">
              Ajustes de tu cuenta
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Sesión activa:{" "}
              <span className="font-semibold text-ink">{profile?.email ?? "Cuenta personal"}</span>
            </p>
          </div>
          <form method="dialog">
            <button
              type="submit"
              value="close"
              aria-label="Cerrar ajustes"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-line bg-muted/60 text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        {feedback ? (
          <div
            role={feedback.tone === "error" ? "alert" : "status"}
            className={cn(
              "mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium",
              feedback.tone === "error"
                ? "border-err-border/45 bg-err-bg text-err-fg"
                : "border-ok-border/45 bg-ok-bg text-ok-fg",
            )}
          >
            {feedback.tone === "error" ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        <div className="mt-5 space-y-5">
          {/* 1. Perfil Personal del Estudiante */}
          <section className="rounded-2xl border border-line/80 bg-muted/25 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <UserCog className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>Tu perfil de estudio</span>
              </h3>
              <span className="text-[11px] font-medium text-ok-fg">Sincronizado</span>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={profileNameId} className="text-xs font-semibold text-ink">
                    Nombre visible <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id={profileNameId}
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={80}
                    value={displayNameDraft}
                    onChange={(e) => setDisplayNameDraft(e.target.value)}
                    className="min-h-11 rounded-xl border border-line bg-card px-3.5 py-2 text-xs text-ink transition-colors hover:border-line-strong focus:border-brand"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor={examDateId} className="text-xs font-semibold text-ink">
                    Fecha estimada del examen (opcional)
                  </label>
                  <input
                    id={examDateId}
                    name="examDate"
                    type="date"
                    value={examDateDraft}
                    onChange={(e) => setExamDateDraft(e.target.value)}
                    className="min-h-11 rounded-xl border border-line bg-card px-3.5 py-2 text-xs text-ink tabular-nums transition-colors hover:border-line-strong focus:border-brand"
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <fieldset>
                  <legend className="text-xs font-semibold text-ink">Nivel actual</legend>
                  <div className="mt-1.5 grid grid-cols-4 gap-1">
                    {CEFR_OPTIONS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        aria-pressed={currentCefrDraft === lvl}
                        onClick={() => setCurrentCefrDraft(lvl)}
                        className={cn(
                          "min-h-10 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors",
                          currentCefrDraft === lvl
                            ? "border-brand bg-brand-soft/85 text-brand"
                            : "border-line bg-card text-ink-muted hover:border-line-strong hover:text-ink",
                        )}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="text-xs font-semibold text-ink">Puntaje meta</legend>
                  <div className="mt-1.5 grid grid-cols-4 gap-1">
                    {TARGET_SCORE_CHOICES.map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        aria-pressed={targetScoreDraft === sc}
                        onClick={() => setTargetScoreDraft(sc)}
                        className={cn(
                          "min-h-10 rounded-lg border px-1.5 py-1.5 text-xs font-semibold tabular-nums transition-colors",
                          targetScoreDraft === sc
                            ? "border-brand bg-brand-soft/85 text-brand"
                            : "border-line bg-card text-ink-muted hover:border-line-strong hover:text-ink",
                        )}
                      >
                        {sc.toFixed(1)}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="text-xs font-semibold text-ink">Meta diaria (min)</legend>
                  <div className="mt-1.5 grid grid-cols-4 gap-1">
                    {DAILY_MINUTES_CHOICES.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        aria-pressed={dailyMinutesDraft === mins}
                        onClick={() => setDailyMinutesDraft(mins)}
                        className={cn(
                          "min-h-10 rounded-lg border px-1 py-1.5 text-[11px] font-semibold tabular-nums transition-colors",
                          dailyMinutesDraft === mins
                            ? "border-brand bg-brand-soft/85 text-brand"
                            : "border-line bg-card text-ink-muted hover:border-line-strong hover:text-ink",
                        )}
                      >
                        {mins}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={bioGoalId} className="text-xs font-semibold text-ink">
                  Tu motivación u objetivo (opcional)
                </label>
                <input
                  id={bioGoalId}
                  name="bioGoal"
                  type="text"
                  maxLength={240}
                  value={bioGoalDraft}
                  onChange={(e) => setBioGoalDraft(e.target.value)}
                  placeholder="Ej. Requisito de titulación o beca universitaria B2"
                  className="min-h-11 rounded-xl border border-line bg-card px-3.5 py-2 text-xs text-ink transition-colors hover:border-line-strong focus:border-brand"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="ocean-primary-btn inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  {isSavingProfile ? "Guardando..." : "Guardar perfil"}
                </button>
              </div>
            </form>
          </section>

          {/* 2. Selector de Tema por Cuenta */}
          <section className="rounded-2xl border border-line/80 bg-muted/25 p-5">
            <h3 className="text-sm font-bold text-ink">Apariencia</h3>
            <p className="mt-1 text-xs text-ink-muted">
              Elige el tema más cómodo para tus sesiones de estudio.
            </p>
            <fieldset
              aria-label="Preferencia de apariencia"
              className="mt-3 grid gap-2 sm:grid-cols-3"
            >
              {themeOptions.map(({ id, label, Icon }) => {
                const active = preference === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectTheme(id)}
                    className={cn(
                      "flex min-h-11 items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-xs transition-colors",
                      active
                        ? "border-brand bg-brand-soft/85 font-semibold text-brand"
                        : "border-line bg-card text-ink-muted hover:border-line-strong hover:text-ink",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </fieldset>
          </section>

          {/* 3. Asistencia con Gemini (Clave personal) */}
          <section className="rounded-2xl border border-line/80 bg-muted/25 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <KeyRound className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>Clave personal de Gemini</span>
              </h3>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                  vaultStatus === "unlocked"
                    ? "border-ok-border/40 bg-ok-bg text-ok-fg"
                    : vaultStatus === "locked"
                      ? "border-warn-border/45 bg-warn-bg text-warn-fg"
                      : "border-line bg-card text-ink-muted",
                )}
              >
                {vaultStatus === "unlocked" ? (
                  <Unlock className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Lock className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{vaultStatusLabel}</span>
              </span>
            </div>

            {vaultStatus === "locked" ? (
              <div className="mt-3 rounded-xl border border-warn-border/45 bg-warn-bg p-3.5 text-xs text-warn-fg">
                <p className="font-medium">
                  Tu clave de Gemini está protegida. Ingresa tu contraseña para activarla en esta
                  sesión (o para cambiarla o eliminarla):
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <label htmlFor={unlockPwdId} className="visually-hidden">
                    Contraseña de tu cuenta para activar tu clave de Gemini
                  </label>
                  <input
                    id={unlockPwdId}
                    type="password"
                    autoComplete="current-password"
                    value={vaultPasswordDraft}
                    onChange={(e) => setVaultPasswordDraft(e.target.value)}
                    placeholder="Tu contraseña..."
                    className="min-h-10 flex-1 rounded-xl border border-warn-border/50 bg-card px-3 py-1.5 text-xs text-ink"
                  />
                  <button
                    type="button"
                    disabled={isSavingKey}
                    onClick={() => {
                      void handleUnlockVault();
                    }}
                    className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold disabled:opacity-60"
                  >
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Desbloquear clave</span>
                  </button>
                </div>
              </div>
            ) : !hasSessionVaultKey ? (
              <div className="mt-3 rounded-xl border border-line bg-card p-3.5 text-xs text-ink-muted">
                <label htmlFor={unlockPwdId} className="block font-semibold text-ink">
                  Confirma tu contraseña para guardar una nueva clave en esta sesión
                </label>
                <input
                  id={unlockPwdId}
                  type="password"
                  autoComplete="current-password"
                  value={vaultPasswordDraft}
                  onChange={(e) => setVaultPasswordDraft(e.target.value)}
                  placeholder="Tu contraseña..."
                  className="mt-2 min-h-10 w-full rounded-xl border border-line bg-canvas/55 px-3 py-1.5 text-xs text-ink focus:border-brand focus:bg-card"
                />
              </div>
            ) : null}

            <label htmlFor={apiKeyId} className="mt-3.5 block text-xs font-semibold text-ink">
              Clave de Google AI Studio (opcional)
            </label>
            <p id={apiKeyHintId} className="mt-1 text-xs leading-relaxed text-ink-muted">
              Activa comentarios automáticos en Writing y sugerencias de vocabulario. Se cifra con
              tu contraseña y nunca se guarda en texto visible.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              <div className="relative min-w-56 flex-1">
                <input
                  id={apiKeyId}
                  type={showApiKey ? "text" : "password"}
                  value={apiKeyDraft}
                  onChange={(e) => setApiKeyDraft(e.target.value)}
                  aria-describedby={apiKeyHintId}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="AIzaSy..."
                  className="min-h-11 w-full rounded-xl border border-line bg-card px-3.5 py-2 pr-11 font-mono text-xs text-ink transition-colors hover:border-line-strong focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((prev) => !prev)}
                  aria-label={showApiKey ? "Ocultar clave de Gemini" : "Mostrar clave de Gemini"}
                  className="absolute inset-y-1 right-1 inline-flex w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-muted hover:text-ink"
                >
                  {showApiKey ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <button
                type="button"
                disabled={isSavingKey}
                onClick={() => {
                  void handleSaveApiKey();
                }}
                className="ocean-primary-btn inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                Guardar clave
              </button>
              {hasDecryptedGeminiKey || vaultStatus !== "empty" ? (
                <button
                  type="button"
                  disabled={isSavingKey}
                  onClick={() => {
                    void handleClearApiKey();
                  }}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/60 disabled:opacity-60"
                >
                  Borrar clave
                </button>
              ) : null}
            </div>
          </section>

          {/* 4. Contraseña y sesión */}
          <section className="rounded-2xl border border-line/80 bg-muted/25 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>Contraseña y sesión</span>
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Al actualizar tu contraseña, tu clave de Gemini se actualiza de forma automática y se
              cierran otras sesiones abiertas.
            </p>

            <form
              onSubmit={handlePasswordChangeSubmit}
              className="mt-3.5 grid gap-3 sm:grid-cols-3"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor={currentPwdId} className="text-xs font-semibold text-ink">
                  Contraseña actual
                </label>
                <input
                  id={currentPwdId}
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPasswordDraft}
                  onChange={(e) => setCurrentPasswordDraft(e.target.value)}
                  className="min-h-10 rounded-xl border border-line bg-card px-3 py-1.5 text-xs text-ink transition-colors hover:border-line-strong focus:border-brand"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={newPwdId} className="text-xs font-semibold text-ink">
                  Nueva contraseña (mín. 8)
                </label>
                <input
                  id={newPwdId}
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={newPasswordDraft}
                  onChange={(e) => setNewPasswordDraft(e.target.value)}
                  className="min-h-10 rounded-xl border border-line bg-card px-3 py-1.5 text-xs text-ink transition-colors hover:border-line-strong focus:border-brand"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/60 disabled:opacity-60"
                >
                  {isChangingPassword ? "Actualizando..." : "Cambiar contraseña"}
                </button>
              </div>
            </form>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => {
                  void handleSignOutFromDialog();
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:border-err-border/45 hover:bg-err-bg hover:text-err-fg"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </section>

          {/* 5. Copia de seguridad y reinicio */}
          <section className="rounded-2xl border border-line/80 bg-muted/25 p-5">
            <h3 className="text-sm font-bold text-ink">Copia de seguridad y reinicio</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Descarga una copia de tu progreso para conservarla o restaura un archivo anterior. Tu
              clave de Gemini se omite por privacidad.
            </p>

            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/55"
              >
                <Download className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>Exportar respaldo</span>
              </button>

              <input
                ref={fileInputRef}
                id={importInputId}
                type="file"
                accept=".json,application/json"
                aria-label="Seleccionar archivo de respaldo"
                tabIndex={-1}
                onChange={handleImportFile}
                className="visually-hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/55"
              >
                <Upload className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>Importar respaldo</span>
              </button>

              {hasLegacyBrowserProgress ? (
                <button
                  type="button"
                  onClick={handleImportLegacy}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-brand/40 bg-brand-soft/75 px-3.5 py-2 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Recuperar progreso anterior</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                disabled={confirmingReset}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-err-border/45 bg-err-bg px-3.5 py-2 text-xs font-semibold text-err-fg transition-colors hover:border-err-border disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reiniciar progreso</span>
              </button>
            </div>

            {confirmingReset ? (
              <div
                role="alert"
                className="mt-3.5 rounded-xl border border-err-border/60 bg-err-bg p-4 text-xs text-err-fg"
              >
                <p className="font-semibold">
                  ¿Seguro que quieres reiniciar todo tu avance (días, diagnóstico, borradores y
                  simulacros)?
                </p>
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="inline-flex min-h-9 items-center rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-muted"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="inline-flex min-h-9 items-center rounded-lg border border-err-border bg-card px-3 py-1.5 text-xs font-bold text-err-fg hover:bg-muted"
                  >
                    Confirmar reinicio
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        </div>

        <div className="mt-6 flex justify-end border-t border-line/80 pt-4">
          <form method="dialog">
            <button
              type="submit"
              value="done"
              className="inline-flex min-h-10 items-center rounded-xl border border-line bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/60"
            >
              Listo
            </button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
