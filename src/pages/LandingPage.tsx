import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Compass,
  Headphones,
  Mic,
  Monitor,
  Moon,
  PenTool,
  Sun,
} from "lucide-react";
import { type ThemePreference, useThemePreference } from "@/lib/theme.ts";

const ITEP_SECTIONS_SHOWCASE = [
  {
    code: "G",
    titleEn: "Grammar",
    duration: "10 min",
    summaryEs: "Completa frases y corrige errores frecuentes con explicaciones claras.",
    Icon: Compass,
  },
  {
    code: "L",
    titleEn: "Listening",
    duration: "20 min",
    summaryEs: "Conversaciones y clases en inglés con una sola escucha, como en la prueba real.",
    Icon: Headphones,
  },
  {
    code: "R",
    titleEn: "Reading",
    duration: "20 min",
    summaryEs: "Textos universitarios con preguntas de sentido, vocabulario y orden de ideas.",
    Icon: BookOpenCheck,
  },
  {
    code: "W",
    titleEn: "Writing",
    duration: "25 min",
    summaryEs: "Nota corta y ensayo sin autocorrector, con contador de palabras y ejemplos B2.",
    Icon: PenTool,
  },
  {
    code: "S",
    titleEn: "Speaking",
    duration: "5 min",
    summaryEs: "Tiempo guiado para pensar, grabar tu voz en el navegador y escucharte al instante.",
    Icon: Mic,
  },
] as const;

const STAGES_OVERVIEW = [
  {
    step: "01",
    range: "Días 1 al 5",
    titleEs: "Construye seguridad",
    detailEs:
      "Refuerza las estructuras más útiles del nivel B2 y familiarízate con cada tipo de ejercicio.",
  },
  {
    step: "02",
    range: "Días 6 al 10",
    titleEs: "Toma ritmo real",
    detailEs:
      "Practica con lecturas y audios más largos y presenta tu primer simulacro completo en el Día 8.",
  },
  {
    step: "03",
    range: "Días 11 al 15",
    titleEs: "Llega listo al examen",
    detailEs:
      "Afina tus puntos débiles, haz el simulacro final en el Día 14 y cierra con un repaso tranquilo.",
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

      {/* Header minimalista */}
      <header className="ocean-header-glass sticky top-0 z-30 border-b border-line/60">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <a
              href="#/"
              className="inline-flex min-h-10 items-center gap-2.5 text-ink transition-colors hover:text-brand"
            >
              <span className="ocean-brand-tile inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold tracking-tight">Road to B2</span>
            </a>

            <nav aria-label="Secciones de la página" className="hidden items-center gap-1 md:flex">
              <button
                type="button"
                onClick={() =>
                  document.getElementById("landing-areas")?.scrollIntoView({ behavior: "smooth" })
                }
                className="inline-flex min-h-9 items-center rounded-full px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-muted/70 hover:text-ink"
              >
                El examen
              </button>
              <button
                type="button"
                onClick={() =>
                  document.getElementById("landing-stages")?.scrollIntoView({ behavior: "smooth" })
                }
                className="inline-flex min-h-9 items-center rounded-full px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-muted/70 hover:text-ink"
              >
                Cómo funciona
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`Cambiar apariencia (${themeLabel})`}
              title={`Apariencia: ${themeLabel}`}
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-muted/80 hover:text-ink"
            >
              <ThemeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>

            <a
              href="#/login"
              className="inline-flex min-h-10 items-center rounded-full px-3.5 py-2 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
            >
              Iniciar sesión
            </a>

            <a
              href="#/signup"
              className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
            >
              <span>Crear cuenta gratis</span>
            </a>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        {/* Hero sereno y espacioso */}
        <section className="ocean-hero-backdrop">
          <div className="mx-auto grid max-w-5xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8 lg:py-24">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                Plan de 15 días · Meta nivel B2
              </p>

              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem] lg:leading-[1.14]">
                Pasa de <span className="text-brand">B1 a B2</span> en el examen{" "}
                <span lang="en">iTEP</span> en 15 días
              </h1>

              <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-muted">
                Un plan diario claro y sin distracciones para practicar las 5 partes del examen con
                audios reales, lecturas académicas, escritura sin autocorrector y práctica oral
                guiada.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#/signup"
                  className="ocean-primary-btn inline-flex min-h-12 items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
                >
                  <span>Empezar gratis</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>

                <a
                  href="#/login"
                  className="inline-flex min-h-12 items-center rounded-full px-4 py-3 text-sm font-medium text-ink-muted transition-colors hover:text-brand"
                >
                  Ya tengo cuenta
                </a>
              </div>

              <dl className="mt-12 flex flex-wrap gap-x-10 gap-y-4 border-t border-line/60 pt-7">
                <div>
                  <dt className="text-xs text-ink-muted">Duración</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-ink tabular-nums">15 días</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Formato real</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-ink tabular-nums">
                    5 áreas · 80 min
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Meta B2 segura</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-brand tabular-nums">
                    3.8 – 4.4
                  </dd>
                </div>
              </dl>
            </div>

            {/* Vista previa tranquila de un día de estudio */}
            <div className="lg:col-span-5">
              <div className="ocean-card rounded-3xl p-7">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-brand">Ejemplo de tu rutina diaria</span>
                  <span className="text-ink-muted tabular-nums">Día 4 de 15</span>
                </div>

                <p className="mt-3 text-base font-semibold text-ink">
                  Énfasis formal y equilibrio en las frases
                </p>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span>Avance del día</span>
                    <span className="font-semibold text-ink tabular-nums">3 de 5 listas</span>
                  </div>
                  <progress
                    value={60}
                    max={100}
                    aria-label="Ejemplo de progreso diario"
                    className="mt-2 h-1.5 w-full"
                  />
                </div>

                <ul className="mt-6 space-y-3 border-t border-line/60 pt-5 text-xs text-ink-muted">
                  <li className="flex items-center gap-2.5 text-ink">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-ok-fg" aria-hidden="true" />
                    <span>Gramática y lectura académica con explicaciones</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-ink">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-ok-fg" aria-hidden="true" />
                    <span>Audios en inglés de una sola escucha</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-brand/50" aria-hidden="true" />
                    <span>Escritura sin autocorrector, voz y vocabulario</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Las 5 áreas del examen */}
        <section
          id="landing-areas"
          className="landing-deferred-section mx-auto max-w-5xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand">
              Examen completo
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Las 5 áreas de la prueba, en un solo lugar
            </h2>
          </div>

          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {ITEP_SECTIONS_SHOWCASE.map(({ code, titleEn, duration, summaryEs, Icon }) => (
              <article key={code} className="ocean-card-interactive flex flex-col rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-medium text-ink-muted tabular-nums">
                    {duration}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-ink" lang="en">
                  {titleEn}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{summaryEs}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Tu camino en 3 pasos */}
        <section
          id="landing-stages"
          className="landing-deferred-section scroll-mt-20 border-t border-line/60"
        >
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                Paso a paso
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Avanza en 3 etapas claras
              </h2>
            </div>

            <div className="mt-9 grid gap-6 md:grid-cols-3">
              {STAGES_OVERVIEW.map((item) => (
                <div key={item.step} className="ocean-card-interactive rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-brand">{item.range}</span>
                    <span className="font-mono text-xs font-semibold text-ink-muted/65">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-ink">{item.titleEs}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-muted">{item.detailEs}</p>
                </div>
              ))}
            </div>

            {/* Cierre sereno */}
            <div className="ocean-feature-band mt-14 rounded-3xl px-6 py-12 text-center sm:px-10">
              <h2 className="text-2xl font-semibold tracking-tight text-ink">
                Empieza hoy tu Día 1 con calma
              </h2>
              <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-ink-muted">
                Incluye repaso de bases A1–B1, 60 tarjetas de vocabulario con audio y 2 simulacros
                completos. Tu avance se guarda automáticamente.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="#/signup"
                  className="ocean-primary-btn inline-flex min-h-12 items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
                >
                  <span>Crear mi cuenta</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/60 py-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-ink-muted sm:px-6 lg:px-8">
          <span>Road to B2 · Plan de 15 días para el examen iTEP</span>
          <span>Repaso diario guiado</span>
        </div>
      </footer>
    </div>
  );
}
