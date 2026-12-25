import {
  ArrowRight,
  BookMarked,
  BookOpenCheck,
  CheckCircle2,
  Cloud,
  Compass,
  Headphones,
  Layers,
  Mic,
  Monitor,
  Moon,
  PenTool,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { type ThemePreference, useThemePreference } from "@/lib/theme.ts";
import { cn } from "@/lib/utils.ts";

const ITEP_SECTIONS_SHOWCASE = [
  {
    code: "G",
    titleEn: "Grammar",
    duration: "10 min",
    summaryEs:
      "Completa estructuras de nivel B2 e identifica errores frecuentes con explicaciones claras para cada pregunta.",
    Icon: Compass,
  },
  {
    code: "L",
    titleEn: "Listening",
    duration: "20 min",
    summaryEs:
      "Diálogos universitarios y clases cortas con audio en inglés y una sola reproducción, igual que el día del examen.",
    Icon: Headphones,
  },
  {
    code: "R",
    titleEn: "Reading",
    duration: "20 min",
    summaryEs:
      "Dos lecturas académicas con comprensión de detalle, vocabulario en contexto e inserción de oraciones.",
    Icon: BookOpenCheck,
  },
  {
    code: "W",
    titleEn: "Writing",
    duration: "25 min",
    summaryEs:
      "Nota formal y ensayo argumentativo sin autocorrector, con contador de palabras y guía para pulir tus textos.",
    Icon: PenTool,
  },
  {
    code: "S",
    titleEn: "Speaking",
    duration: "5 min",
    summaryEs:
      "Tiempos guiados de preparación y respuesta, grabación desde tu navegador y respuestas modelo de nivel B2.",
    Icon: Mic,
  },
] as const;

const SPRINTS_OVERVIEW = [
  {
    step: "01",
    sprint: "Días 1 al 5",
    titleEs: "Bases sólidas para nivel B2",
    detailEs:
      "Refuerza las estructuras clave del examen, conectores académicos y la seguridad al leer, escuchar y redactar.",
  },
  {
    step: "02",
    sprint: "Días 6 al 10",
    titleEs: "Ritmo real y Simulacro #1",
    detailEs:
      "Gana resistencia con lecturas y audios más exigentes y mide tu puntaje real con el primer simulacro completo en el Día 8.",
  },
  {
    step: "03",
    sprint: "Días 11 al 15",
    titleEs: "Ajuste fino y Simulacro #2",
    detailEs:
      "Corrige los detalles que marcan la diferencia, presenta tu segundo simulacro en el Día 14 y llega con confianza a tu prueba.",
  },
] as const;

export function LandingPage() {
  const { preference, setThemePreference } = useThemePreference();

  const cycleTheme = () => {
    const order: readonly ThemePreference[] = ["system", "light", "dark"];
    const idx = order.indexOf(preference);
    const next = order[(idx + 1) % order.length] ?? "system";
    setThemePreference(next);
  };

  const ThemeIcon = preference === "dark" ? Moon : preference === "light" ? Sun : Monitor;
  const themeLabel =
    preference === "dark" ? "Oscuro" : preference === "light" ? "Claro" : "Sistema";

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <a
        href="#main-content"
        className="visually-hidden focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-on-brand focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>

      {/* Public Header */}
      <header className="ocean-header-glass sticky top-0 z-30 border-b border-line/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <a
            href="#/"
            className="inline-flex min-h-11 items-center gap-3 rounded-xl px-1 py-0.5 text-ink transition-colors hover:text-brand"
          >
            <span className="ocean-brand-tile inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
              <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-base font-bold tracking-tight leading-tight">
                Road to B2
              </span>
              <span className="block text-[11px] font-medium text-ink-muted">
                Preparación iTEP Academic-Plus
              </span>
            </div>
          </a>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`Cambiar apariencia (${themeLabel})`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-card/85 px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              <ThemeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{themeLabel}</span>
            </button>

            <a
              href="#/login"
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-line bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/50"
            >
              Iniciar sesión
            </a>

            <a
              href="#/signup"
              className="ocean-primary-btn inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <span>Crear cuenta gratis</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        {/* Hero Above-the-Fold */}
        <section className="ocean-hero-backdrop border-b border-line/70">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 rounded-full border border-info-border/30 bg-brand-soft/80 px-3.5 py-1 text-xs font-semibold text-info-fg">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Plan intensivo de 15 días · Meta nivel B2</span>
              </p>

              <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
                Pasa de <span className="text-brand">B1 a B2</span> en el examen{" "}
                <span lang="en">
                  iTEP <span className="whitespace-nowrap">Academic-Plus</span>
                </span>{" "}
                en 15 días
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted">
                Entrena cada día con las mismas reglas y tiempos del examen oficial de 80 minutos:
                audios de una sola escucha, lecturas académicas, redacción sin autocorrector y
                práctica oral guiada.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#/signup"
                  className="ocean-primary-btn inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
                >
                  <span>Comenzar mi Bootcamp B2</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>

                <a
                  href="#/login"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-card px-5 py-3 text-sm font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/50"
                >
                  Ya tengo cuenta
                </a>
              </div>

              <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line/75 pt-6 sm:grid-cols-4">
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Duración</dt>
                  <dd className="mt-1 text-xl font-bold tracking-tight text-ink tabular-nums">
                    15 días
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Práctica guiada</dt>
                  <dd className="mt-1 text-xl font-bold tracking-tight text-ink tabular-nums">
                    75 bloques
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Simulacros</dt>
                  <dd className="mt-1 text-xl font-bold tracking-tight text-ink tabular-nums">
                    2 × 80 min
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Meta segura B2</dt>
                  <dd className="mt-1 text-xl font-bold tracking-tight text-ok-fg tabular-nums">
                    3.8 – 4.4
                  </dd>
                </div>
              </dl>
            </div>

            {/* Right Interactive Preview Card */}
            <div className="lg:col-span-5">
              <div className="ocean-card rounded-3xl p-6 sm:p-7">
                <div className="flex items-center justify-between gap-3 border-b border-line/80 pb-4">
                  <div>
                    <p className="text-sm font-bold text-ink">Tu rutina diaria de estudio</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Organizada para avanzar sin distracciones
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-ok-border/35 bg-ok-bg px-2.5 py-1 text-[11px] font-semibold text-ok-fg">
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sincronizado</span>
                  </span>
                </div>

                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl border border-line/80 bg-muted/45 p-4">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink" lang="en">
                        Day 4 · Conditionals & Academic Tone
                      </span>
                      <span className="font-medium text-brand tabular-nums">3 / 5 listas</span>
                    </div>

                    <progress
                      value={60}
                      max={100}
                      aria-label="Ejemplo de progreso diario"
                      className="mt-2.5 h-2 w-full"
                    />

                    <div className="mt-3 grid grid-cols-5 gap-1.5 text-center text-[11px] font-semibold">
                      {(["G", "L", "R", "W", "S"] as const).map((code, index) => (
                        <div
                          key={code}
                          className={cn(
                            "flex items-center justify-center gap-1 rounded-lg border py-1.5",
                            index < 3
                              ? "border-ok-border/40 bg-ok-bg text-ok-fg"
                              : "border-line bg-card text-ink-muted",
                          )}
                        >
                          {index < 3 ? (
                            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : null}
                          <span>{code}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-muted/50 p-3.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <BookMarked className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                        <span>Vocabulario con audio</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                        60 palabras académicas con pronunciación y repaso inteligente a tu ritmo.
                      </p>
                    </div>

                    <div className="rounded-2xl bg-muted/50 p-3.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <Layers className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                        <span>Nivelación A1–B1</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                        Diagnóstico breve y repasos puntuales para cerrar dudas de base.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Below the fold #1: 5 Official iTEP Sections */}
        <section className="landing-deferred-section mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">
              Examen completo de 80 minutos
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Practica las 5 secciones con el formato oficial
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
              Cada actividad está diseñada con nivel académico real para que llegues familiarizado
              con el ritmo y las instrucciones de <span lang="en">iTEP Academic-Plus</span>.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {ITEP_SECTIONS_SHOWCASE.map(({ code, titleEn, duration, summaryEs, Icon }) => (
              <article key={code} className="ocean-card flex flex-col rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-ink-muted tabular-nums">
                    {duration}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-ink" lang="en">
                  {titleEn}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{summaryEs}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Below the fold #2: 3 Stages + Unified CTA */}
        <section className="landing-deferred-section border-t border-line/70 bg-card/45">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="grid items-start gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                  Ruta clara de 15 días
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Avanza en 3 etapas progresivas
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                  Pensado para quienes ya tienen una base intermedia y buscan alcanzar un puntaje B2
                  sólido con sesiones diarias enfocadas.
                </p>

                <div className="mt-6 space-y-3.5">
                  {SPRINTS_OVERVIEW.map((item) => (
                    <div
                      key={item.sprint}
                      className="ocean-card flex items-start gap-4 rounded-2xl p-5"
                    >
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft font-mono text-sm font-bold text-brand">
                        {item.step}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-brand">{item.sprint}</p>
                        <h3 className="mt-0.5 text-base font-bold text-ink">{item.titleEs}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          {item.detailEs}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="ocean-feature-band rounded-3xl p-6 sm:p-7">
                  <div className="flex items-center gap-2.5 text-sm font-bold text-ink">
                    <ShieldCheck className="h-5 w-5 text-ok-fg" aria-hidden="true" />
                    <span>Pensado para estudiar con calma</span>
                  </div>

                  <ul className="mt-5 space-y-3.5 text-xs leading-relaxed text-ink-muted">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-ok-fg"
                        aria-hidden="true"
                      />
                      <span>
                        Tu avance se guarda en tu cuenta para que continúes desde tu computadora o
                        celular sin perder nada.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-ok-fg"
                        aria-hidden="true"
                      />
                      <span>
                        Define tu puntaje meta, tu fecha de examen y cambia entre tema claro u
                        oscuro cuando prefieras.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-ok-fg"
                        aria-hidden="true"
                      />
                      <span>
                        Si quieres retroalimentación automática con Gemini en Writing o Vocabulario,
                        puedes conectar tu propia clave de forma privada.
                      </span>
                    </li>
                  </ul>

                  <div className="mt-7 border-t border-line/70 pt-6">
                    <h3 className="text-base font-bold text-ink">¿Listo para iniciar el Día 1?</h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      Crea tu cuenta gratuita en menos de un minuto y empieza hoy mismo.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <a
                        href="#/signup"
                        className="ocean-primary-btn inline-flex min-h-11 items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold"
                      >
                        <span>Crear mi cuenta ahora</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </a>
                      <a
                        href="#/login"
                        className="inline-flex min-h-11 items-center rounded-xl border border-line bg-card px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/50"
                      >
                        Iniciar sesión
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/80 bg-card/70 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-ink-muted sm:px-6 lg:px-8">
          <span>Road to B2 · Plan intensivo de 15 días para iTEP Academic-Plus</span>
          <span>Espacio personal sincronizado en la nube</span>
        </div>
      </footer>
    </div>
  );
}
