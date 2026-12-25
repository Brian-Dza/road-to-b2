import {
  ArrowRight,
  Award,
  BookMarked,
  BookOpenCheck,
  Clock,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
} from "lucide-react";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import {
  ITEP_SKILLS_META,
  STUDY_STATUS_META,
  StatusBadge,
  StatusSelectControl,
} from "@/components/ui/status-control.tsx";
import { useAuth } from "@/context/auth-context.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
import { getVocabularyItemStatus, isVocabularyRecordDue } from "@/lib/srs.ts";
import { cn } from "@/lib/utils.ts";
import type { RoadmapDay } from "@/schemas/curriculum.schema.ts";

const SPRINT_METADATA: Readonly<
  Record<1 | 2 | 3, { readonly title: string; readonly descriptionEs: string }>
> = {
  1: {
    title: "Etapa 1 · Días 1 al 5",
    descriptionEs: "Bases sólidas de nivel B2: estructuras clave, voz pasiva y conectores.",
  },
  2: {
    title: "Etapa 2 · Días 6 al 10",
    descriptionEs: "Ritmo real de examen, lectura ágil y primer simulacro completo en el Día 8.",
  },
  3: {
    title: "Etapa 3 · Días 11 al 15",
    descriptionEs: "Ajuste final de precisión y simulacro definitivo de 80 min en el Día 14.",
  },
};

const days = curriculumRegistry.roadmapDays;
const foundations = curriculumRegistry.foundationModules;
const coreVocab = curriculumRegistry.coreVocabulary;

export function DashboardPage() {
  const { profile } = useAuth();
  const {
    progress,
    getDayStatus,
    setDayStatus,
    getSectionStatus,
    getFoundationStatus,
    getVocabularySrsRecord,
  } = useProgress();

  const daysUntilExam = useMemo(() => {
    if (!profile?.examDate) {
      return null;
    }
    const targetMs = Date.parse(`${profile.examDate}T12:00:00`);
    if (!Number.isFinite(targetMs)) {
      return null;
    }
    const diffDays = Math.ceil((targetMs - Date.now()) / (1000 * 60 * 60 * 24));
    return diffDays;
  }, [profile?.examDate]);

  const metrics = useMemo(() => {
    let masteredDays = 0;
    let inReviewDays = 0;
    let masteredSections = 0;
    let completedMinutes = 0;
    let totalMinutes = 0;

    for (const day of days) {
      totalMinutes += day.estimatedMinutes;
      const dStatus = getDayStatus(day.dayNumber);
      if (dStatus === "mastered") {
        masteredDays += 1;
      } else if (dStatus === "in_review") {
        inReviewDays += 1;
      }

      let daySectionMinutes = 0;
      for (const skillMeta of ITEP_SKILLS_META) {
        const sStatus = getSectionStatus(day.dayNumber, skillMeta.skill);
        if (sStatus === "mastered") {
          masteredSections += 1;
          daySectionMinutes += day.sections[skillMeta.skill].estimatedMinutes;
        }
      }

      if (dStatus === "mastered") {
        completedMinutes += day.estimatedMinutes;
      } else {
        completedMinutes += Math.min(day.estimatedMinutes, daySectionMinutes);
      }
    }

    const masteredFoundations = foundations.filter(
      (mod) => getFoundationStatus(mod.id) === "mastered",
    ).length;

    const latestMock =
      progress.mockAttempts.length > 0
        ? progress.mockAttempts[progress.mockAttempts.length - 1]
        : undefined;

    const recommendedDay =
      days.find((day) => {
        const st = getDayStatus(day.dayNumber);
        return st === "pending" || st === "in_review";
      }) ?? days[0];

    const allVocab = [...coreVocab, ...progress.vocabulary.customItems];
    const nowMs = Date.now();
    let vocabMastered = 0;
    let vocabDue = 0;
    for (const item of allVocab) {
      const rec = getVocabularySrsRecord(item.id);
      if (getVocabularyItemStatus(rec) === "mastered") {
        vocabMastered += 1;
      }
      if (isVocabularyRecordDue(rec, nowMs)) {
        vocabDue += 1;
      }
    }

    return {
      masteredDays,
      inReviewDays,
      masteredSections,
      completedMinutes,
      totalMinutes,
      masteredFoundations,
      latestMock,
      recommendedDay,
      vocabMastered,
      vocabDue,
      vocabTotal: allVocab.length,
      customVocabCount: progress.vocabulary.customItems.length,
    };
  }, [
    getDayStatus,
    getFoundationStatus,
    getSectionStatus,
    getVocabularySrsRecord,
    progress.mockAttempts,
    progress.vocabulary.customItems,
  ]);

  const sprints: readonly (1 | 2 | 3)[] = [1, 2, 3];
  const diagnostic = progress.diagnosticAttempt;
  const heroDay = metrics.recommendedDay;
  const allDaysMastered = metrics.masteredDays === days.length;

  const renderCompactDayCard = (day: RoadmapDay) => {
    const dayStatus = getDayStatus(day.dayNumber);
    const headingId = `dashboard-day-title-${day.dayNumber}`;
    const isRecommended = !allDaysMastered && heroDay?.dayNumber === day.dayNumber;

    return (
      <article
        key={day.dayNumber}
        aria-labelledby={headingId}
        className={cn(
          "ocean-card-interactive flex min-w-0 flex-col justify-between rounded-2xl p-3",
          day.isMockExamDay
            ? "border-brand/50"
            : isRecommended
              ? "border-brand/60 ring-1 ring-brand/20"
              : "",
        )}
      >
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={cn(
                "inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums",
                isRecommended ? "bg-brand text-on-brand" : "bg-brand-soft text-brand",
              )}
            >
              Día {day.dayNumber}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums text-ink-muted">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{day.estimatedMinutes} min</span>
            </span>
          </div>

          {day.isMockExamDay ? (
            <div className="mt-2">
              <Badge variant="warning" className="w-full justify-center px-1.5 py-0.5 text-[10px]">
                <Timer className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Simulacro 80 min</span>
              </Badge>
            </div>
          ) : null}

          <h3
            id={headingId}
            lang="en"
            className="mt-2.5 line-clamp-3 text-xs font-semibold leading-snug text-ink"
          >
            {day.title}
          </h3>
        </div>

        <div className="mt-3 space-y-2 border-t border-line/70 pt-2.5">
          {/* 5 indicadores G / L / R / W / S accesibles (icono + código + etiqueta SR) */}
          <div className="grid grid-cols-5 gap-1">
            {ITEP_SKILLS_META.map((sk) => {
              const st = getSectionStatus(day.dayNumber, sk.skill);
              const stMeta = STUDY_STATUS_META[st];
              const StIcon = stMeta.Icon;
              return (
                <div
                  key={sk.skill}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 rounded-lg border py-1 text-[10px] font-semibold leading-none",
                    stMeta.pillClassName,
                  )}
                >
                  <StIcon className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                  <span>{sk.shortCode}</span>
                  <span className="visually-hidden">
                    {sk.label}: {stMeta.labelEs}
                  </span>
                </div>
              );
            })}
          </div>

          <StatusSelectControl
            value={dayStatus}
            onChange={(next) => setDayStatus(day.dayNumber, next)}
            ariaLabel={`Estado de dominio del Día ${day.dayNumber}`}
            className="min-h-9 w-full justify-between rounded-lg px-2 py-0.5 text-[11px]"
          />

          <div className="flex flex-col gap-1.5">
            <a
              href={`#/day/${day.dayNumber}`}
              className={cn(
                "inline-flex min-h-9 w-full items-center justify-center rounded-xl px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors",
                isRecommended
                  ? "ocean-primary-btn"
                  : "border border-brand/25 bg-brand-soft/65 text-brand hover:bg-brand hover:text-on-brand",
              )}
            >
              <span>Estudiar Día {day.dayNumber}</span>
            </a>

            {day.isMockExamDay && day.mockExamId ? (
              <a
                href={`#/mock/${day.mockExamId}`}
                className="inline-flex min-h-8 w-full items-center justify-center gap-1 rounded-lg border border-line bg-card px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-ink transition-colors hover:border-brand/40 hover:text-brand"
              >
                <Timer className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Abrir Simulacro</span>
              </a>
            ) : null}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-7">
      {/* Encabezado sereno y claro */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line/80 pb-5">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {profile ? `Hola, ${profile.displayName}` : "Tu plan Road to B2"}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Plan intensivo de 15 días para{" "}
            <span lang="en" className="font-medium text-ink">
              iTEP Academic-Plus
            </span>
            {profile?.bioGoal.trim() ? ` · ${profile.bioGoal}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success" className="tabular-nums">
            Meta {(profile?.targetItepScore ?? 3.8).toFixed(1)} / 6.0
          </Badge>
          {profile ? (
            <Badge variant="neutral" className="tabular-nums">
              Nivel {profile.currentCefr} · {profile.dailyGoalMinutes} min/día
            </Badge>
          ) : null}
          {daysUntilExam !== null ? (
            <Badge variant={daysUntilExam <= 5 ? "warning" : "default"} className="tabular-nums">
              {daysUntilExam > 0
                ? `Examen en ${daysUntilExam} días`
                : daysUntilExam === 0
                  ? "Examen hoy"
                  : `Fecha: ${profile?.examDate}`}
            </Badge>
          ) : null}
        </div>
      </header>

      {/* Arquitectura Bento Grid Asimétrica: Columna Principal (8) + Rail Derecho (4) */}
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        {/* ================================================================= */}
        {/* COLUMNA PRINCIPAL IZQUIERDA (lg:col-span-8)                       */}
        {/* ================================================================= */}
        <div className="min-w-0 space-y-7 lg:col-span-8">
          {/* Tarjeta Hero Superior: Siguiente Sesión Recomendada */}
          {heroDay ? (
            <article
              aria-labelledby="hero-next-session-heading"
              className="ocean-feature-band rounded-3xl p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-on-brand">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{allDaysMastered ? "Plan completado · Repaso" : "Siguiente sesión"}</span>
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-brand">
                    Día {heroDay.dayNumber} de 15
                  </span>
                  <span className="text-xs text-ink-muted tabular-nums">
                    · {heroDay.estimatedMinutes} min
                  </span>
                  {heroDay.isMockExamDay ? <Badge variant="warning">Simulacro 80 min</Badge> : null}
                </div>

                <StatusBadge status={getDayStatus(heroDay.dayNumber)} />
              </div>

              <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="min-w-0 max-w-[58ch]">
                  <h2
                    id="hero-next-session-heading"
                    lang="en"
                    className="text-xl font-bold leading-snug text-ink sm:text-2xl"
                  >
                    {heroDay.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
                    {heroDay.subtitleEs}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <a
                    href={`#/day/${heroDay.dayNumber}`}
                    className="ocean-primary-btn inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                  >
                    <span>Continuar Día {heroDay.dayNumber}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>

                  {heroDay.isMockExamDay && heroDay.mockExamId ? (
                    <a
                      href={`#/mock/${heroDay.mockExamId}`}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-brand/35 bg-card px-4 py-2.5 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft/50"
                    >
                      <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Iniciar Simulacro</span>
                    </a>
                  ) : null}
                </div>
              </div>

              {/* Estado detallado de las 5 secciones del día recomendado */}
              <div className="mt-5 border-t border-line/70 pt-4">
                <span className="text-xs font-semibold text-ink-muted">
                  Secciones del Día {heroDay.dayNumber}
                </span>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {ITEP_SKILLS_META.map((sk) => {
                    const st = getSectionStatus(heroDay.dayNumber, sk.skill);
                    const stMeta = STUDY_STATUS_META[st];
                    const StIcon = stMeta.Icon;
                    return (
                      <div
                        key={sk.skill}
                        className={cn(
                          "flex items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium",
                          stMeta.pillClassName,
                        )}
                      >
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <StIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span lang="en">{sk.shortCode}</span>
                        </span>
                        <span className="truncate text-[11px]">{stMeta.labelEs}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </article>
          ) : null}

          {/* Mapa Completo de 15 Días (3 etapas de 5 días) */}
          <div className="space-y-6">
            {sprints.map((sprintNum) => {
              const sprintInfo = SPRINT_METADATA[sprintNum];
              const sprintDays = days.filter((d) => d.sprintNumber === sprintNum);
              const sprintMastered = sprintDays.filter(
                (d) => getDayStatus(d.dayNumber) === "mastered",
              ).length;

              return (
                <section key={sprintNum} className="space-y-3.5">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-bold tracking-tight text-ink">
                        {sprintInfo.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-muted">{sprintInfo.descriptionEs}</p>
                    </div>
                    <Badge
                      variant={sprintMastered === sprintDays.length ? "success" : "neutral"}
                      className="tabular-nums"
                    >
                      {sprintMastered} / {sprintDays.length} días
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
                    {sprintDays.map((day) => renderCompactDayCard(day))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {/* ================================================================= */}
        {/* RAIL DERECHO (lg:col-span-4, sticky en escritorio)                */}
        {/* ================================================================= */}
        <aside
          aria-label="Progreso global y módulos complementarios"
          className="min-w-0 space-y-4 lg:col-span-4 lg:sticky lg:top-24"
        >
          {/* Card 1 — Progreso Global */}
          <article className="ocean-card rounded-2xl p-5">
            <h2 className="text-sm font-bold text-ink">Tu progreso general</h2>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <div className="min-w-0 rounded-xl bg-muted/55 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                  <BookOpenCheck className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <span>Días</span>
                </div>
                <p className="mt-1.5 text-xl font-bold tabular-nums text-ink">
                  {metrics.masteredDays} / 15
                </p>
                <progress
                  value={metrics.masteredDays}
                  max={15}
                  aria-label="Progreso de días dominados"
                  className="mt-2 h-1.5 w-full"
                />
                <p className="mt-1.5 text-[11px] tabular-nums text-ink-muted">
                  {metrics.inReviewDays} en repaso
                </p>
              </div>

              <div className="min-w-0 rounded-xl bg-muted/55 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <span>Bloques</span>
                </div>
                <p className="mt-1.5 text-xl font-bold tabular-nums text-ink">
                  {metrics.masteredSections} / 75
                </p>
                <progress
                  value={metrics.masteredSections}
                  max={75}
                  aria-label="Progreso de bloques de habilidad dominados"
                  className="mt-2 h-1.5 w-full"
                />
                <p className="mt-1.5 text-[11px] tabular-nums text-ink-muted">5 por día</p>
              </div>

              <div className="min-w-0 rounded-xl bg-muted/55 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <span>Tiempo</span>
                </div>
                <p className="mt-1.5 text-xl font-bold tabular-nums text-ink">
                  {(metrics.completedMinutes / 60).toFixed(1)} h
                </p>
                <progress
                  value={metrics.completedMinutes}
                  max={metrics.totalMinutes}
                  aria-label="Minutos de estudio completados"
                  className="mt-2 h-1.5 w-full"
                />
                <p className="mt-1.5 text-[11px] tabular-nums text-ink-muted">
                  de {(metrics.totalMinutes / 60).toFixed(0)} h totales
                </p>
              </div>

              <div className="min-w-0 rounded-xl bg-muted/55 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                  <Award className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <span>Simulacro</span>
                </div>
                {metrics.latestMock ? (
                  <>
                    <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
                      <span className="text-xl font-bold tabular-nums text-ink">
                        {metrics.latestMock.estimatedItepScore.toFixed(1)}
                      </span>
                      <Badge
                        variant={
                          metrics.latestMock.estimatedItepScore >= 3.5 ? "success" : "warning"
                        }
                        className="px-1.5 py-0.5 text-[10px]"
                      >
                        {metrics.latestMock.estimatedCefr}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-[11px] tabular-nums text-ink-muted">
                      {progress.mockAttempts.length}{" "}
                      {progress.mockAttempts.length === 1 ? "realizado" : "realizados"}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1.5 text-base font-bold text-ink">Pendiente</p>
                    <p className="mt-1.5 text-[11px] text-ink-muted">Días 8 y 14</p>
                  </>
                )}
              </div>
            </div>
          </article>

          {/* Card 2 — Cimientos A1–B1 */}
          <article className="ocean-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  {diagnostic ? (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <h2 className="text-sm font-bold text-ink">Cimientos A1–B1</h2>
              </div>
              <Badge variant="neutral" className="shrink-0 tabular-nums">
                {metrics.masteredFoundations} / 6
              </Badge>
            </div>

            {diagnostic ? (
              <div className="mt-3 space-y-2 text-xs leading-relaxed text-ink-muted">
                <p className="tabular-nums">
                  Diagnóstico: <strong className="text-ink">{diagnostic.scorePercent}%</strong> (A1:{" "}
                  {diagnostic.levelBreakdown.A1.correct}/{diagnostic.levelBreakdown.A1.total} · A2:{" "}
                  {diagnostic.levelBreakdown.A2.correct}/{diagnostic.levelBreakdown.A2.total} · B1:{" "}
                  {diagnostic.levelBreakdown.B1.correct}/{diagnostic.levelBreakdown.B1.total})
                </p>
                {diagnostic.recommendedModuleIds.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {diagnostic.recommendedModuleIds.map((modId) => {
                      const modObj = foundations.find((m) => m.id === modId);
                      return (
                        <a
                          key={modId}
                          href={`#/foundations/${modId}`}
                          className="rounded-lg border border-warn-border/40 bg-warn-bg px-2 py-0.5 text-[11px] font-medium text-warn-fg hover:underline"
                        >
                          {modObj ? `${modObj.cefrLevel}: ${modObj.title}` : modId}
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <p className="font-medium text-ok-fg">
                    ¡Base A1–B1 sólida! Sin temas pendientes prioritarios.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
                Haz el diagnóstico rápido de 30 preguntas para detectar si conviene reforzar algún
                tema base antes de avanzar.
              </p>
            )}

            <a
              href="#/foundations"
              className="mt-3.5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-line bg-muted/50 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-brand/40 hover:bg-brand-soft/60 hover:text-brand"
            >
              <span>{diagnostic ? "Ver diagnóstico y repasos" : "Hacer diagnóstico A1–B1"}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </article>

          {/* Card 3 — Simulacros */}
          <article className="ocean-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Timer className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-bold text-ink">Simulacros de 80 min</h2>
              </div>
              <Badge variant="neutral" className="tabular-nums">
                2 exámenes
              </Badge>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
              Practica el examen completo de corrido y obtén tu puntaje estimado sobre 6.0.
            </p>

            <div className="mt-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2">
                <span className="font-medium text-ink">Día 8 · Simulacro #1</span>
                <span className="tabular-nums text-[11px] text-ink-muted">80 min</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2">
                <span className="font-medium text-ink">Día 14 · Simulacro #2</span>
                <span className="tabular-nums text-[11px] text-ink-muted">80 min</span>
              </div>
            </div>

            <a
              href="#/mocks"
              className="mt-3.5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-line bg-muted/50 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-brand/40 hover:bg-brand-soft/60 hover:text-brand"
            >
              <span>Ir a Simulacros</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </article>

          {/* Card 4 — Vocabulario Inteligente · Byme Lenguage */}
          <article className="ocean-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <BookMarked className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-bold text-ink">Vocabulario · Byme</h2>
              </div>
              <Badge variant="default">A1–C2</Badge>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
              60 palabras académicas con audio en inglés y tus propias tarjetas con repaso
              inteligente.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-3 text-xs">
              <div>
                <p className="text-[11px] font-medium text-ink-muted">Dominadas</p>
                <p className="mt-0.5 font-bold tabular-nums text-ink">
                  {metrics.vocabMastered} / {metrics.vocabTotal}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-ink-muted">Para hoy</p>
                <p className="mt-0.5 font-bold tabular-nums text-brand">
                  {metrics.vocabDue} por repasar
                </p>
              </div>
            </div>

            <a
              href="#/vocabulary"
              className="mt-3.5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-line bg-muted/50 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-brand/40 hover:bg-brand-soft/60 hover:text-brand"
            >
              <span>Practicar vocabulario</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </article>
        </aside>
      </div>
    </div>
  );
}
