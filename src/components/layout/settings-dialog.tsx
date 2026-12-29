import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Unlock,
  Upload,
  X,
} from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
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
  const cefrSelectId = useId();
  const scoreSelectId = useId();
  const minutesSelectId = useId();
  const bioGoalId = useId();
  const apiKeyId = useId();
  const apiKeyHintId = useId();
  const unlockPwdId = useId();
  const currentPwdId = useId();
  const newPwdId = useId();
  const importInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const profileSecRef = useRef<HTMLElement | null>(null);
  const themeSecRef = useRef<HTMLElement | null>(null);
  const geminiSecRef = useRef<HTMLElement | null>(null);
  const passwordSecRef = useRef<HTMLElement | null>(null);
  const backupSecRef = useRef<HTMLElement | null>(null);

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

  const [displayNameDraft, setDisplayNameDraft] = useState<string>(profile?.displayName ?? "");
  const [currentCefrDraft, setCurrentCefrDraft] = useState<CefrLevel>(profile?.currentCefr ?? "B1");
  const [targetScoreDraft, setTargetScoreDraft] = useState<number>(profile?.targetItepScore ?? 3.8);
  const [examDateDraft, setExamDateDraft] = useState<string>(profile?.examDate ?? "");
  const [dailyMinutesDraft, setDailyMinutesDraft] = useState<number>(
    profile?.dailyGoalMinutes ?? 140,
  );
  const [bioGoalDraft, setBioGoalDraft] = useState<string>(profile?.bioGoal ?? "");
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  const [apiKeyDraft, setApiKeyDraft] = useState<string>(decryptedGeminiApiKey ?? "");
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [vaultPasswordDraft, setVaultPasswordDraft] = useState<string>("");
  const [isSavingKey, setIsSavingKey] = useState<boolean>(false);

  const [currentPasswordDraft, setCurrentPasswordDraft] = useState<string>("");
  const [newPasswordDraft, setNewPasswordDraft] = useState<string>("");
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);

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

  const fieldClass =
    "min-h-10 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-xs text-ink transition-colors hover:border-line-strong focus:border-brand focus:bg-card";

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) {
      event.currentTarget.close("backdrop");
    }
  };

  const sectionJumpItems = [
    { label: "Perfil", ref: profileSecRef },
    { label: "Apariencia", ref: themeSecRef },
    { label: "Gemini", ref: geminiSecRef },
    { label: "Contraseña", ref: passwordSecRef },
    { label: "Respaldo", ref: backupSecRef },
  ] as const;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClick={handleBackdropClick}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.close("escape");
        }
      }}
      className="m-auto w-[min(95dvw,38rem)] overflow-hidden rounded-3xl border border-line/80 bg-card p-0 text-ink shadow-2xl"
    >
      <div className="flex max-h-[86dvh] flex-col overflow-hidden">
        <div className="shrink-0 border-b border-line/65 px-6 pt-6 pb-3 sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="text-lg font-semibold tracking-tight text-ink">
                Ajustes de tu cuenta
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">{profile?.email ?? "Cuenta personal"}</p>
            </div>
            <form method="dialog">
              <button
                type="submit"
                value="close"
                aria-label="Cerrar ajustes"
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full bg-muted/70 text-ink-muted transition-colors hover:bg-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>

          <nav
            aria-label="Secciones de ajustes"
            className="subtle-scrollbar mt-4 flex items-center gap-1 overflow-x-auto pb-1"
          >
            {sectionJumpItems.map((sec) => (
              <button
                key={sec.label}
                type="button"
                onClick={() =>
                  sec.ref.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className="inline-flex min-h-8 shrink-0 items-center rounded-full bg-muted/65 px-3 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-brand-soft hover:text-brand"
              >
                {sec.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="subtle-scrollbar flex-1 overflow-y-auto px-6 py-5 sm:px-8">
          {feedback ? (
            <div
              role={feedback.tone === "error" ? "alert" : "status"}
              className={cn(
                "mb-5 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs font-medium",
                feedback.tone === "error" ? "bg-err-bg text-err-fg" : "bg-ok-bg text-ok-fg",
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

          <div className="divide-y divide-line/65">
            {/* 1. Perfil */}
            <section ref={profileSecRef} className="scroll-mt-4 py-5 first:pt-0">
              <h3 className="text-sm font-semibold text-ink">Tu perfil</h3>
              <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={profileNameId} className="text-xs font-medium text-ink-muted">
                      Nombre visible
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
                      className={fieldClass}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={examDateId} className="text-xs font-medium text-ink-muted">
                      Fecha estimada del examen (opcional)
                    </label>
                    <input
                      id={examDateId}
                      name="examDate"
                      type="date"
                      value={examDateDraft}
                      onChange={(e) => setExamDateDraft(e.target.value)}
                      className={cn(fieldClass, "tabular-nums")}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={cefrSelectId} className="text-xs font-medium text-ink-muted">
                      Nivel actual
                    </label>
                    <select
                      id={cefrSelectId}
                      value={currentCefrDraft}
                      onChange={(e) => setCurrentCefrDraft(e.target.value as CefrLevel)}
                      className={fieldClass}
                    >
                      {CEFR_OPTIONS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={scoreSelectId} className="text-xs font-medium text-ink-muted">
                      Puntaje meta
                    </label>
                    <select
                      id={scoreSelectId}
                      value={String(targetScoreDraft)}
                      onChange={(e) => setTargetScoreDraft(Number.parseFloat(e.target.value))}
                      className={cn(fieldClass, "tabular-nums")}
                    >
                      {TARGET_SCORE_CHOICES.map((sc) => (
                        <option key={sc} value={String(sc)}>
                          {sc.toFixed(1)} / 6.0
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={minutesSelectId} className="text-xs font-medium text-ink-muted">
                      Minutos al día
                    </label>
                    <select
                      id={minutesSelectId}
                      value={String(dailyMinutesDraft)}
                      onChange={(e) => setDailyMinutesDraft(Number.parseInt(e.target.value, 10))}
                      className={cn(fieldClass, "tabular-nums")}
                    >
                      {DAILY_MINUTES_CHOICES.map((mins) => (
                        <option key={mins} value={String(mins)}>
                          {mins} min
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor={bioGoalId} className="text-xs font-medium text-ink-muted">
                    Tu motivación u objetivo (opcional)
                  </label>
                  <input
                    id={bioGoalId}
                    name="bioGoal"
                    type="text"
                    maxLength={240}
                    value={bioGoalDraft}
                    onChange={(e) => setBioGoalDraft(e.target.value)}
                    placeholder="Ej. Titulación o beca universitaria"
                    className={fieldClass}
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="ocean-primary-btn inline-flex min-h-10 items-center justify-center rounded-full px-5 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    {isSavingProfile ? "Guardando..." : "Guardar perfil"}
                  </button>
                </div>
              </form>
            </section>

            {/* 2. Apariencia */}
            <section ref={themeSecRef} className="scroll-mt-4 py-5">
              <h3 className="text-sm font-semibold text-ink">Apariencia</h3>
              <fieldset
                aria-label="Preferencia de apariencia"
                className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-muted/75 p-1"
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
                        "flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-all",
                        active
                          ? "bg-card font-semibold text-brand shadow-xs"
                          : "text-ink-muted hover:text-ink",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </fieldset>
            </section>

            {/* 3. Asistente de escritura (opcional) */}
            <section ref={geminiSecRef} className="scroll-mt-4 py-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">Asistente con Gemini (opcional)</h3>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                    vaultStatus === "unlocked"
                      ? "bg-ok-bg text-ok-fg"
                      : vaultStatus === "locked"
                        ? "bg-warn-bg text-warn-fg"
                        : "bg-muted text-ink-muted",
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
                <div className="mt-3 rounded-2xl bg-warn-bg p-3.5 text-xs text-warn-fg">
                  <p className="font-medium">
                    Ingresa tu contraseña para activar tu clave en esta sesión:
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
                      className="min-h-10 flex-1 rounded-xl border border-warn-border/40 bg-card px-3 py-1.5 text-xs text-ink"
                    />
                    <button
                      type="button"
                      disabled={isSavingKey}
                      onClick={() => {
                        void handleUnlockVault();
                      }}
                      className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold disabled:opacity-60"
                    >
                      <span>Desbloquear clave</span>
                    </button>
                  </div>
                </div>
              ) : !hasSessionVaultKey ? (
                <div className="mt-3 rounded-2xl bg-muted/55 p-3.5 text-xs text-ink-muted">
                  <label htmlFor={unlockPwdId} className="block font-medium text-ink">
                    Confirma tu contraseña para guardar una nueva clave en esta sesión
                  </label>
                  <input
                    id={unlockPwdId}
                    type="password"
                    autoComplete="current-password"
                    value={vaultPasswordDraft}
                    onChange={(e) => setVaultPasswordDraft(e.target.value)}
                    placeholder="Tu contraseña..."
                    className={cn(fieldClass, "mt-2 bg-card")}
                  />
                </div>
              ) : null}

              <label htmlFor={apiKeyId} className="mt-3.5 block text-xs font-medium text-ink-muted">
                Clave de Google AI Studio (opcional)
              </label>
              <p id={apiKeyHintId} className="mt-1 text-xs leading-relaxed text-ink-muted">
                Recibe comentarios automáticos en tus redacciones y sugerencias de vocabulario. Se
                protege con tu contraseña.
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <div className="relative min-w-52 flex-1">
                  <input
                    id={apiKeyId}
                    type={showApiKey ? "text" : "password"}
                    value={apiKeyDraft}
                    onChange={(e) => setApiKeyDraft(e.target.value)}
                    aria-describedby={apiKeyHintId}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Pega tu clave aquí..."
                    className={cn(fieldClass, "pr-10 font-mono")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((prev) => !prev)}
                    aria-label={showApiKey ? "Ocultar clave de Gemini" : "Mostrar clave de Gemini"}
                    className="absolute inset-y-1 right-1 inline-flex w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-muted hover:text-ink"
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
                  className="ocean-primary-btn inline-flex min-h-10 items-center justify-center rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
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
                    className="inline-flex min-h-10 items-center justify-center rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-err-bg hover:text-err-fg disabled:opacity-60"
                  >
                    Borrar clave
                  </button>
                ) : null}
              </div>
            </section>

            {/* 4. Contraseña y sesión */}
            <section ref={passwordSecRef} className="scroll-mt-4 py-5">
              <h3 className="text-sm font-semibold text-ink">Contraseña</h3>
              <form
                onSubmit={handlePasswordChangeSubmit}
                className="mt-3 grid gap-2.5 sm:grid-cols-3"
              >
                <div className="flex flex-col gap-1">
                  <label htmlFor={currentPwdId} className="text-xs font-medium text-ink-muted">
                    Contraseña actual
                  </label>
                  <input
                    id={currentPwdId}
                    type="password"
                    autoComplete="current-password"
                    required
                    value={currentPasswordDraft}
                    onChange={(e) => setCurrentPasswordDraft(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor={newPwdId} className="text-xs font-medium text-ink-muted">
                    Nueva contraseña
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
                    className={fieldClass}
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-muted px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-brand-soft hover:text-brand disabled:opacity-60"
                  >
                    {isChangingPassword ? "Actualizando..." : "Cambiar contraseña"}
                  </button>
                </div>
              </form>
            </section>

            {/* 5. Copia de seguridad y reinicio */}
            <section ref={backupSecRef} className="scroll-mt-4 py-5">
              <h3 className="text-sm font-semibold text-ink">Copia de seguridad</h3>
              <p className="mt-1 text-xs text-ink-muted">
                Descarga una copia de tu avance o restaura un archivo guardado anteriormente.
              </p>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-brand-soft hover:text-brand"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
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
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-brand-soft hover:text-brand"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Importar respaldo</span>
                </button>

                {hasLegacyBrowserProgress ? (
                  <button
                    type="button"
                    onClick={handleImportLegacy}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand-soft px-3.5 py-2 text-xs font-semibold text-brand"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Recuperar progreso anterior</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  disabled={confirmingReset}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-err-bg px-3.5 py-2 text-xs font-semibold text-err-fg transition-colors hover:opacity-90 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reiniciar progreso</span>
                </button>
              </div>

              {confirmingReset ? (
                <div role="alert" className="mt-3.5 rounded-2xl bg-err-bg p-4 text-xs text-err-fg">
                  <p className="font-semibold">
                    ¿Seguro que quieres volver tu avance a cero? Esta acción borra días, escritos y
                    simulacros.
                  </p>
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="inline-flex min-h-9 items-center rounded-full bg-card px-3.5 py-1.5 text-xs font-semibold text-ink"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="inline-flex min-h-9 items-center rounded-full bg-err-fg px-3.5 py-1.5 text-xs font-semibold text-on-brand"
                    >
                      Confirmar reinicio
                    </button>
                  </div>
                </div>
              ) : null}
            </section>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-line/65 bg-card px-6 py-4 sm:px-8">
          <button
            type="button"
            onClick={() => {
              void handleSignOutFromDialog();
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-err-bg hover:text-err-fg"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>

          <form method="dialog">
            <button
              type="submit"
              value="done"
              className="inline-flex min-h-10 items-center rounded-full bg-muted px-5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-brand-soft hover:text-brand"
            >
              Listo
            </button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
