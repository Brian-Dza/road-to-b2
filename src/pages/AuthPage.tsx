import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  MailCheck,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { type FormEvent, useId, useRef, useState } from "react";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget.tsx";
import { useAuth } from "@/context/auth-context.tsx";
import type { AuthScreenMode } from "@/lib/router.ts";
import { TURNSTILE_SITE_KEY } from "@/lib/supabase.ts";
import { cn } from "@/lib/utils.ts";
import type { CefrLevel } from "@/schemas/curriculum.schema.ts";

export interface AuthPageProps {
  readonly mode: AuthScreenMode;
  readonly onSwitchMode: (nextMode: AuthScreenMode) => void;
  readonly onAuthenticated: () => void;
}

const STARTING_CEFR_OPTIONS: readonly {
  readonly value: CefrLevel;
  readonly label: string;
}[] = [
  { value: "A2", label: "A2 · Pre-intermedio" },
  { value: "B1", label: "B1 · Intermedio" },
  { value: "B2", label: "B2 · Consolidación" },
];

const TARGET_SCORE_OPTIONS: readonly {
  readonly value: number;
  readonly label: string;
}[] = [
  { value: 3.5, label: "3.5 · Meta B2" },
  { value: 3.8, label: "3.8 · B2 Seguro" },
  { value: 4.2, label: "4.2 · B2 Alto" },
];

function validateEmailFormat(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Ingresa tu correo electrónico.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return "Ingresa un correo válido (ejemplo: nombre@dominio.com).";
  }
  return null;
}

export function AuthPage({ mode, onSwitchMode, onAuthenticated }: AuthPageProps) {
  const { signIn, signUp } = useAuth();

  const headingId = useId();
  const passwordHintId = useId();
  const toggleWarningId = useId();
  const errorBannerRef = useRef<HTMLDivElement | null>(null);
  const signInEmailRef = useRef<HTMLInputElement | null>(null);
  const signInPasswordRef = useRef<HTMLInputElement | null>(null);
  const signUpNameRef = useRef<HTMLInputElement | null>(null);
  const signUpEmailRef = useRef<HTMLInputElement | null>(null);
  const signUpPasswordRef = useRef<HTMLInputElement | null>(null);

  // Sign-in state
  const [signInEmail, setSignInEmail] = useState<string>("");
  const [signInPassword, setSignInPassword] = useState<string>("");
  const [showSignInPassword, setShowSignInPassword] = useState<boolean>(false);
  const [signInFieldErrors, setSignInFieldErrors] = useState<{
    readonly email?: string;
    readonly password?: string;
  }>({});

  // Sign-up state
  const [signUpName, setSignUpName] = useState<string>("");
  const [signUpEmail, setSignUpEmail] = useState<string>("");
  const [signUpPassword, setSignUpPassword] = useState<string>("");
  const [showSignUpPassword, setShowSignUpPassword] = useState<boolean>(false);
  const [currentCefr, setCurrentCefr] = useState<CefrLevel>("B1");
  const [targetScore, setTargetScore] = useState<number>(3.8);
  const [signUpFieldErrors, setSignUpFieldErrors] = useState<{
    readonly name?: string;
    readonly email?: string;
    readonly password?: string;
  }>({});

  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetSignal, setCaptchaResetSignal] = useState<number>(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationNoticeEs, setConfirmationNoticeEs] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const switchModeCleanly = (nextMode: AuthScreenMode) => {
    setFormError(null);
    setConfirmationNoticeEs(null);
    setCaptchaToken(null);
    setCaptchaResetSignal((prev) => prev + 1);
    onSwitchMode(nextMode);
  };

  const handleSignInSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const emailErr = validateEmailFormat(signInEmail);
    const pwdErr = signInPassword.length === 0 ? "Ingresa tu contraseña." : undefined;

    if (emailErr || pwdErr) {
      setSignInFieldErrors({
        email: emailErr ?? undefined,
        password: pwdErr,
      });
      if (emailErr) {
        signInEmailRef.current?.focus();
      } else {
        signInPasswordRef.current?.focus();
      }
      return;
    }

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setFormError("Completa la verificación de seguridad antes de iniciar sesión.");
      errorBannerRef.current?.focus();
      return;
    }

    setFormError(null);
    setConfirmationNoticeEs(null);
    setIsSubmitting(true);
    try {
      const result = await signIn(signInEmail, signInPassword, captchaToken ?? undefined);
      if (!result.ok) {
        setFormError(result.errorEs);
        setCaptchaResetSignal((prev) => prev + 1);
        errorBannerRef.current?.focus();
        return;
      }
      onAuthenticated();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const trimmedName = signUpName.trim();
    const nameErr =
      trimmedName.length === 0
        ? "Ingresa tu nombre o cómo prefieres que te llamemos."
        : trimmedName.length > 80
          ? "El nombre no debe exceder 80 caracteres."
          : undefined;
    const emailErr = validateEmailFormat(signUpEmail) ?? undefined;
    const pwdErr =
      signUpPassword.length < 8
        ? "Usa una contraseña de al menos 8 caracteres."
        : signUpPassword.length > 128
          ? "La contraseña no debe exceder 128 caracteres."
          : undefined;

    if (nameErr || emailErr || pwdErr) {
      setSignUpFieldErrors({
        name: nameErr,
        email: emailErr,
        password: pwdErr,
      });
      if (nameErr) {
        signUpNameRef.current?.focus();
      } else if (emailErr) {
        signUpEmailRef.current?.focus();
      } else {
        signUpPasswordRef.current?.focus();
      }
      return;
    }

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setFormError("Completa la verificación de seguridad antes de crear tu cuenta.");
      errorBannerRef.current?.focus();
      return;
    }

    setFormError(null);
    setConfirmationNoticeEs(null);
    setIsSubmitting(true);
    try {
      const result = await signUp({
        displayName: trimmedName,
        email: signUpEmail,
        password: signUpPassword,
        currentCefr,
        targetItepScore: targetScore,
        captchaToken: captchaToken ?? undefined,
      });

      if (!result.ok) {
        setFormError(result.errorEs);
        setCaptchaResetSignal((prev) => prev + 1);
        errorBannerRef.current?.focus();
        return;
      }

      if (result.requiresEmailConfirmation) {
        setConfirmationNoticeEs(
          result.messageEs ??
            "Revisa tu correo electrónico y confirma tu cuenta con el enlace recibido antes de iniciar sesión.",
        );
        setSignUpPassword("");
        setCaptchaResetSignal((prev) => prev + 1);
        return;
      }

      onAuthenticated();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ocean-hero-backdrop min-h-dvh bg-canvas text-ink">
      <header className="ocean-header-glass border-b border-line/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a
            href="#/"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-muted/70 hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Volver al inicio</span>
          </a>

          <div className="inline-flex items-center gap-2.5 text-ink">
            <span className="ocean-brand-tile inline-flex h-8 w-8 items-center justify-center rounded-lg">
              <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight">Road to B2</span>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto grid max-w-5xl items-start gap-8 px-4 py-10 focus:outline-none sm:px-6 lg:grid-cols-12 lg:py-14"
      >
        {/* Primary Form Card First in DOM & Upper Viewport for Mobile Keyboard Ergonomics */}
        <section className="ocean-card rounded-3xl p-6 sm:p-8 lg:col-span-7">
          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="Modo de acceso a tu cuenta"
            className="ocean-pill-tabs grid grid-cols-2 gap-1 rounded-xl border border-line/80 bg-muted/70 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              onClick={() => switchModeCleanly("signin")}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all",
                mode === "signin"
                  ? "bg-card text-brand shadow-xs"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Iniciar sesión</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => switchModeCleanly("signup")}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all",
                mode === "signup"
                  ? "bg-card text-brand shadow-xs"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Crear cuenta</span>
            </button>
          </div>

          <div className="mt-6">
            <h1 id={headingId} className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {mode === "signin" ? "Bienvenido de vuelta" : "Crea tu cuenta personal"}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              {mode === "signin"
                ? "Retoma tu plan de 15 días, tu vocabulario y tus simulacros justo donde los dejaste."
                : "Configura tu meta y guarda todo tu progreso en un solo lugar."}
            </p>
          </div>

          {confirmationNoticeEs ? (
            <div
              role="status"
              className="mt-5 space-y-2.5 rounded-2xl border border-ok-border/45 bg-ok-bg px-4 py-3.5 text-xs text-ok-fg"
            >
              <div className="flex items-start gap-2.5 font-medium">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{confirmationNoticeEs}</span>
              </div>
              <button
                type="button"
                onClick={() => switchModeCleanly("signin")}
                className="inline-flex min-h-9 items-center rounded-lg border border-ok-border/40 bg-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-muted/60"
              >
                Ir a Iniciar sesión
              </button>
            </div>
          ) : null}

          {formError ? (
            <div
              ref={errorBannerRef}
              role="alert"
              tabIndex={-1}
              className="mt-5 flex items-start gap-2.5 rounded-2xl border border-err-border/45 bg-err-bg px-4 py-3 text-xs font-medium text-err-fg"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <span id={toggleWarningId} className="visually-hidden">
            Atención: mostrar la contraseña la hará visible en la pantalla.
          </span>

          {mode === "signin" ? (
            <form
              method="post"
              action="#/login"
              aria-labelledby={headingId}
              noValidate
              onSubmit={handleSignInSubmit}
              className="mt-6 space-y-4"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="signin-email" className="text-xs font-semibold text-ink">
                  Correo electrónico <span aria-hidden="true">*</span>
                </label>
                <input
                  ref={signInEmailRef}
                  id="signin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  required
                  enterKeyHint="next"
                  value={signInEmail}
                  aria-invalid={signInFieldErrors.email ? "true" : undefined}
                  aria-describedby={signInFieldErrors.email ? "signin-email-error" : undefined}
                  onChange={(e) => {
                    setSignInEmail(e.target.value);
                    if (signInFieldErrors.email) {
                      setSignInFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  onBlur={() => {
                    if (signInEmail.length > 0) {
                      const err = validateEmailFormat(signInEmail);
                      setSignInFieldErrors((prev) => ({ ...prev, email: err ?? undefined }));
                    }
                  }}
                  placeholder="tu.correo@ejemplo.com"
                  className="min-h-12 w-full rounded-xl border border-line bg-canvas/55 px-3.5 py-2.5 text-sm text-ink transition-colors hover:border-line-strong focus:border-brand focus:bg-card"
                />
                {signInFieldErrors.email ? (
                  <p id="signin-email-error" className="text-xs font-medium text-err-fg">
                    {signInFieldErrors.email}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="signin-password" className="text-xs font-semibold text-ink">
                  Contraseña <span aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    ref={signInPasswordRef}
                    id="signin-password"
                    name="password"
                    type={showSignInPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    minLength={8}
                    enterKeyHint="done"
                    value={signInPassword}
                    aria-invalid={signInFieldErrors.password ? "true" : undefined}
                    aria-describedby={
                      signInFieldErrors.password ? "signin-password-error" : undefined
                    }
                    onChange={(e) => {
                      setSignInPassword(e.target.value);
                      if (signInFieldErrors.password) {
                        setSignInFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    className="min-h-12 w-full rounded-xl border border-line bg-canvas/55 px-3.5 py-2.5 pr-12 text-sm text-ink transition-colors hover:border-line-strong focus:border-brand focus:bg-card"
                  />
                  <button
                    type="button"
                    aria-pressed={showSignInPassword}
                    aria-label={showSignInPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    aria-describedby={toggleWarningId}
                    onClick={() => setShowSignInPassword((prev) => !prev)}
                    className="absolute inset-y-1 right-1 inline-flex w-10 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-muted hover:text-ink"
                  >
                    {showSignInPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {signInFieldErrors.password ? (
                  <p id="signin-password-error" className="text-xs font-medium text-err-fg">
                    {signInFieldErrors.password}
                  </p>
                ) : null}
              </div>

              {TURNSTILE_SITE_KEY ? (
                <TurnstileWidget
                  siteKey={TURNSTILE_SITE_KEY}
                  resetSignal={captchaResetSignal}
                  onTokenChange={setCaptchaToken}
                  onLoadError={() =>
                    setFormError(
                      "No se pudo cargar la verificación de seguridad. Recarga la página e inténtalo de nuevo.",
                    )
                  }
                />
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="ocean-primary-btn inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold disabled:opacity-60"
              >
                <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isSubmitting ? "Entrando..." : "Iniciar sesión"}</span>
              </button>

              <p className="pt-1 text-center text-xs text-ink-muted">
                ¿Aún no tienes cuenta?{" "}
                <button
                  type="button"
                  onClick={() => switchModeCleanly("signup")}
                  className="font-semibold text-brand underline underline-offset-2 hover:text-brand-hover"
                >
                  Crear una cuenta nueva
                </button>
              </p>
            </form>
          ) : (
            <form
              method="post"
              action="#/signup"
              aria-labelledby={headingId}
              noValidate
              onSubmit={handleSignUpSubmit}
              className="mt-6 space-y-4"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="signup-name" className="text-xs font-semibold text-ink">
                  Tu nombre <span aria-hidden="true">*</span>
                </label>
                <input
                  ref={signUpNameRef}
                  id="signup-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={80}
                  enterKeyHint="next"
                  value={signUpName}
                  aria-invalid={signUpFieldErrors.name ? "true" : undefined}
                  aria-describedby={signUpFieldErrors.name ? "signup-name-error" : undefined}
                  onChange={(e) => {
                    setSignUpName(e.target.value);
                    if (signUpFieldErrors.name) {
                      setSignUpFieldErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  onBlur={() => {
                    if (signUpName.length > 0 && signUpName.trim().length === 0) {
                      setSignUpFieldErrors((prev) => ({
                        ...prev,
                        name: "Ingresa tu nombre.",
                      }));
                    }
                  }}
                  placeholder="Ej. Ana Sofía Morales"
                  className="min-h-12 w-full rounded-xl border border-line bg-canvas/55 px-3.5 py-2.5 text-sm text-ink transition-colors hover:border-line-strong focus:border-brand focus:bg-card"
                />
                {signUpFieldErrors.name ? (
                  <p id="signup-name-error" className="text-xs font-medium text-err-fg">
                    {signUpFieldErrors.name}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="signup-email" className="text-xs font-semibold text-ink">
                  Correo electrónico <span aria-hidden="true">*</span>
                </label>
                <input
                  ref={signUpEmailRef}
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  required
                  enterKeyHint="next"
                  value={signUpEmail}
                  aria-invalid={signUpFieldErrors.email ? "true" : undefined}
                  aria-describedby={signUpFieldErrors.email ? "signup-email-error" : undefined}
                  onChange={(e) => {
                    setSignUpEmail(e.target.value);
                    if (signUpFieldErrors.email) {
                      setSignUpFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  onBlur={() => {
                    if (signUpEmail.length > 0) {
                      const err = validateEmailFormat(signUpEmail);
                      setSignUpFieldErrors((prev) => ({ ...prev, email: err ?? undefined }));
                    }
                  }}
                  placeholder="tu.correo@ejemplo.com"
                  className="min-h-12 w-full rounded-xl border border-line bg-canvas/55 px-3.5 py-2.5 text-sm text-ink transition-colors hover:border-line-strong focus:border-brand focus:bg-card"
                />
                {signUpFieldErrors.email ? (
                  <p id="signup-email-error" className="text-xs font-medium text-err-fg">
                    {signUpFieldErrors.email}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="signup-password" className="text-xs font-semibold text-ink">
                  Contraseña <span aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    ref={signUpPasswordRef}
                    id="signup-password"
                    name="new-password"
                    type={showSignUpPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    enterKeyHint="done"
                    value={signUpPassword}
                    aria-invalid={signUpFieldErrors.password ? "true" : undefined}
                    aria-describedby={
                      signUpFieldErrors.password
                        ? `${passwordHintId} signup-password-error`
                        : passwordHintId
                    }
                    onChange={(e) => {
                      setSignUpPassword(e.target.value);
                      if (signUpFieldErrors.password) {
                        setSignUpFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    onBlur={() => {
                      if (signUpPassword.length > 0 && signUpPassword.length < 8) {
                        setSignUpFieldErrors((prev) => ({
                          ...prev,
                          password: "Usa al menos 8 caracteres.",
                        }));
                      }
                    }}
                    className="min-h-12 w-full rounded-xl border border-line bg-canvas/55 px-3.5 py-2.5 pr-12 text-sm text-ink transition-colors hover:border-line-strong focus:border-brand focus:bg-card"
                  />
                  <button
                    type="button"
                    aria-pressed={showSignUpPassword}
                    aria-label={showSignUpPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    aria-describedby={toggleWarningId}
                    onClick={() => setShowSignUpPassword((prev) => !prev)}
                    className="absolute inset-y-1 right-1 inline-flex w-10 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-muted hover:text-ink"
                  >
                    {showSignUpPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <p id={passwordHintId} className="text-xs text-ink-muted">
                  Mínimo 8 caracteres. Combina letras y números para mayor seguridad.
                </p>
                {signUpFieldErrors.password ? (
                  <p id="signup-password-error" className="text-xs font-medium text-err-fg">
                    {signUpFieldErrors.password}
                  </p>
                ) : null}
              </div>

              <fieldset className="rounded-2xl border border-line/80 bg-muted/35 p-3.5">
                <legend className="px-1 text-xs font-semibold text-ink">
                  Tu nivel actual estimado
                </legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {STARTING_CEFR_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                        currentCefr === opt.value
                          ? "border-brand bg-brand-soft/75 font-semibold text-info-fg"
                          : "border-line bg-card text-ink hover:border-line-strong",
                      )}
                    >
                      <input
                        type="radio"
                        name="currentCefr"
                        value={opt.value}
                        checked={currentCefr === opt.value}
                        onChange={() => setCurrentCefr(opt.value)}
                        className="h-4 w-4 shrink-0"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="rounded-2xl border border-line/80 bg-muted/35 p-3.5">
                <legend className="px-1 text-xs font-semibold text-ink">
                  Puntaje meta en iTEP
                </legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {TARGET_SCORE_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium tabular-nums transition-colors",
                        targetScore === opt.value
                          ? "border-brand bg-brand-soft/75 font-semibold text-info-fg"
                          : "border-line bg-card text-ink hover:border-line-strong",
                      )}
                    >
                      <input
                        type="radio"
                        name="targetScore"
                        value={String(opt.value)}
                        checked={targetScore === opt.value}
                        onChange={() => setTargetScore(opt.value)}
                        className="h-4 w-4 shrink-0"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {TURNSTILE_SITE_KEY ? (
                <TurnstileWidget
                  siteKey={TURNSTILE_SITE_KEY}
                  resetSignal={captchaResetSignal}
                  onTokenChange={setCaptchaToken}
                  onLoadError={() =>
                    setFormError(
                      "No se pudo cargar la verificación de seguridad. Recarga la página e inténtalo de nuevo.",
                    )
                  }
                />
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="ocean-primary-btn inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isSubmitting ? "Creando tu cuenta..." : "Crear cuenta y comenzar Bootcamp"}
                </span>
              </button>

              <p className="pt-1 text-center text-xs text-ink-muted">
                ¿Ya tienes cuenta?{" "}
                <button
                  type="button"
                  onClick={() => switchModeCleanly("signin")}
                  className="font-semibold text-brand underline underline-offset-2 hover:text-brand-hover"
                >
                  Inicia sesión aquí
                </button>
              </p>
            </form>
          )}
        </section>

        {/* Side Benefits Panel */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="ocean-feature-band rounded-3xl p-6">
            <div className="flex items-center gap-2.5 text-sm font-bold text-ink">
              <ShieldCheck className="h-5 w-5 text-ok-fg" aria-hidden="true" />
              <span>Tu espacio personal de estudio</span>
            </div>
            <ul className="mt-4 space-y-3.5 text-xs leading-relaxed text-ink-muted">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok-fg" aria-hidden="true" />
                <span>
                  <strong className="text-ink">Progreso en cualquier dispositivo:</strong> tus 15
                  días, repasos de base, escritos y tarjetas de vocabulario se guardan
                  automáticamente en tu cuenta.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <span>
                  <strong className="text-ink">Privacidad protegida:</strong> solo tú tienes acceso
                  a tu historial. Si añades una clave de Gemini en Ajustes, se protege con tu propia
                  contraseña.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok-fg" aria-hidden="true" />
                <span>
                  <strong className="text-ink">A tu ritmo y preferencia:</strong> ajusta tu puntaje
                  objetivo, la fecha de tu examen y el modo claro u oscuro en cualquier momento.
                </span>
              </li>
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}
