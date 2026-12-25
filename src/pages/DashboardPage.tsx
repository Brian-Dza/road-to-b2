import { ArrowRight, BookMarked, Layers, Timer } from "lucide-react";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import {
  ITEP_SKILLS_META,
  StatusBadge,
  StatusSelectControl,
} from "@/components/ui/status-control.tsx";
import { useAuth } from "@/context/auth-context.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
import { getFriendlyDayMeta, getFriendlyFoundationMeta } from "@/lib/friendly-labels.ts";
import { getVocabularyItemStatus, isVocabularyRecordDue } from "@/lib/srs.ts";
import { cn } from "@/lib/utils.ts";
import type { RoadmapDay } from "@/schemas/curriculum.schema.ts";

const STAGE_METADATA: Readonly<
  Record<1 | 2 | 3, { readonly title: string; readonly subtitleEs: string }>
> = {
  1: {
    title: "Etapa 1 · Días 1 al 5",
    subtitleEs: "Bases sólidas para expresarte con seguridad en nivel B2",
  },
  2: {
    title: "Etapa 2 · Días 6 al 10",
    subtitleEs: "Ritmo real de examen y primer simulacro completo",
  },
  3: {
    title: "Etapa 3 · Días 11 al 15",
    subtitleEs: "Ajuste de detalles y simulacro final de 80 minutos",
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
    return Math.ceil((targetMs - Date.now()) / (1000 * 60 * 60 * 24));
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
    };
  }, [
    getDayStatus,
    getFoundationStatus,
    getSectionStatus,
    getVocabularySrsRecord,
    progress.mockAttempts,
    progress.vocabulary.customItems,
  ]);

  const stages: readonly (1 | 2 | 3)[] = [1, 2, 3];
  const diagnostic = progress.diagnosticAttempt;
  const heroDay = metrics.recommendedDay;
  const allDaysMastered = metrics.masteredDays === days.length;

  const heroFriendly = heroDay
    ? getFriendlyDayMeta(heroDay.dayNumber, heroDay.title, heroDay.subtitleEs)
    : null;
  const heroCompletedSkills = heroDay
    ? ITEP_SKILLS_META.filter((sk) => getSectionStatus(heroDay.dayNumber, sk.skill) === "mastered")
        .length
    : 0;

  const renderDayRow = (day: RoadmapDay) => {
    const dayStatus = getDayStatus(day.dayNumber);
    const headingId = `dashboard-day-title-${day.dayNumber}`;
    const isRecommended = !allDaysMastered && heroDay?.dayNumber === day.dayNumber;
    const friendly = getFriendlyDayMeta(day.dayNumber, day.title, day.subtitleEs);
    const completedSkillsCount = ITEP_SKILLS_META.filter(
      (sk) => getSectionStatus(day.dayNumber, sk.skill) === "mastered",
    ).length;

    return (
      <article
        key={day.dayNumber}
        aria-labelledby={headingId}
        className={cn(
          "flex flex-col gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-6",
          isRecommended ? "bg-brand-soft/35" : "hover:bg-muted/35",
        )}
      >
        <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
          <span
            className={cn(
              "mt-0.5 inline-flex h-9 w-14 shrink-0 items-center justify-center rounded-xl text-xs font-bold tabular-nums sm:mt-0",
              isRecommended ? "bg-brand text-on-brand" : "bg-brand-soft text-brand",
            )}
          >
            Día {day.dayNumber}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 id={headingId} className="text-sm font-semibold text-ink">
                {friendly.titleEs}
              </h3>
              {day.isMockExamDay ? <Badge variant="warning">Simulacro 80 min</Badge> : null}
            </div>
            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
              {day.estimatedMinutes} min · {completedSkillsCount} de 5 áreas listas
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:justify-end">
          <StatusSelectControl
            value={dayStatus}
            onChange={(next) => setDayStatus(day.dayNumber, next)}
            ariaLabel={`Estado de dominio del Día ${day.dayNumber}`}
          />

          <a
            href={`#/day/${day.dayNumber}`}
            className={cn(
              "inline-flex min-h-9 items-center justify-center rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors",
              isRecommended
                ? "ocean-primary-btn"
                : "bg-brand-soft/80 text-brand hover:bg-brand hover:text-on-brand",
            )}
          >
            Estudiar Día {day.dayNumber}
          </a>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      {/* Encabezado limpio y personal */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {profile ? `Hola, ${profile.displayName}` : "Tu plan de estudio"}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Meta{" "}
            <span className="font-semibold text-ink tabular-nums">
              {(profile?.targetItepScore ?? 3.8).toFixed(1)} / 6.0
            </span>
            {profile ? ` · Nivel ${profile.currentCefr}` : ""}
            {profile?.bioGoal.trim() ? ` · ${profile.bioGoal}` : ""}
            {daysUntilExam !== null && daysUntilExam > 0
              ? ` · Faltan ${daysUntilExam} días`
              : daysUntilExam === 0
                ? " · Examen hoy"
                : ""}
          </p>
        </div>
      </header>

      {/* Tarjeta principal: tu siguiente sesión */}
      {heroDay && heroFriendly ? (
        <section
          aria-labelledby="hero-next-session-heading"
          className="ocean-feature-band rounded-3xl p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-brand tabular-nums">
              {allDaysMastered ? "Plan completado · Repaso" : "Tu siguiente sesión"} · Día{" "}
              {heroDay.dayNumber} de 15 · {heroDay.estimatedMinutes} min
            </span>
            <StatusBadge status={getDayStatus(heroDay.dayNumber)} />
          </div>

          <div className="mt-4 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="min-w-0 max-w-xl">
              <h2
                id="hero-next-session-heading"
                className="text-xl font-bold tracking-tight text-ink sm:text-2xl"
              >
                {heroFriendly.titleEs}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {heroFriendly.summaryEs}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <a
                href={`#/day/${heroDay.dayNumber}`}
                className="ocean-primary-btn inline-flex min-h-11 items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                <span>Continuar Día {heroDay.dayNumber}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>

              {heroDay.isMockExamDay && heroDay.mockExamId ? (
                <a
                  href={`#/mock/${heroDay.mockExamId}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 py-2.5 text-xs font-semibold text-brand shadow-xs transition-colors hover:bg-brand-soft/60"
                >
                  <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Abrir simulacro</span>
                </a>
              ) : null}
            </div>
          </div>

          <div className="mt-6 flex items-center gap-4 border-t border-line/60 pt-4">
            <progress
              value={heroCompletedSkills}
              max={5}
              aria-label={`Avance de secciones del Día ${heroDay.dayNumber}`}
              className="h-2 flex-1"
            />
            <span className="shrink-0 text-xs font-medium text-ink-muted tabular-nums">
              {heroCompletedSkills} de 5 áreas listas
            </span>
          </div>
        </section>
      ) : null}

      {/* Franja limpia de progreso general */}
      <section
        aria-label="Resumen de progreso"
        className="ocean-card grid grid-cols-2 divide-y divide-line/60 rounded-3xl sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        <div className="p-5">
          <p className="text-xs text-ink-muted">Días completados</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {metrics.masteredDays} / 15
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {metrics.inReviewDays} en repaso
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-ink-muted">Áreas listas</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {metrics.masteredSections} / 75
          </p>
          <p className="mt-1 text-xs text-ink-muted">5 por día</p>
        </div>

        <div className="p-5">
          <p className="text-xs text-ink-muted">Tiempo invertido</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {(metrics.completedMinutes / 60).toFixed(1)} h
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            de {(metrics.totalMinutes / 60).toFixed(0)} h en total
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-ink-muted">Simulacros</p>
          {metrics.latestMock ? (
            <>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-ink tabular-nums">
                  {metrics.latestMock.estimatedItepScore.toFixed(1)}
                </span>
                <Badge
                  variant={metrics.latestMock.estimatedItepScore >= 3.5 ? "success" : "warning"}
                >
                  {metrics.latestMock.estimatedCefr}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                {progress.mockAttempts.length}{" "}
                {progress.mockAttempts.length === 1 ? "realizado" : "realizados"}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 text-lg font-bold text-ink">Pendiente</p>
              <p className="mt-1 text-xs text-ink-muted">Días 8 y 14</p>
            </>
          )}
        </div>
      </section>

      {/* Plan de 15 días en 3 etapas limpias */}
      <div className="space-y-8">
        {stages.map((stageNum) => {
          const stageInfo = STAGE_METADATA[stageNum];
          const stageDays = days.filter((d) => d.sprintNumber === stageNum);
          const stageMastered = stageDays.filter(
            (d) => getDayStatus(d.dayNumber) === "mastered",
          ).length;

          return (
            <section key={stageNum} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                <div>
                  <h2 className="text-base font-bold tracking-tight text-ink">{stageInfo.title}</h2>
                  <p className="mt-0.5 text-xs text-ink-muted">{stageInfo.subtitleEs}</p>
                </div>
                <span className="text-xs font-medium text-ink-muted tabular-nums">
                  {stageMastered} de {stageDays.length} días
                </span>
              </div>

              <div className="ocean-card overflow-hidden rounded-3xl divide-y divide-line/60">
                {stageDays.map((day) => renderDayRow(day))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Módulos complementarios en 3 tarjetas serenas */}
      <section aria-label="Recursos complementarios" className="grid gap-4 md:grid-cols-3">
        <article className="ocean-card flex flex-col justify-between rounded-3xl p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-bold text-ink">Base A1–B1</h2>
              </div>
              <span className="text-xs font-semibold text-ink-muted tabular-nums">
                {metrics.masteredFoundations} / 6
              </span>
            </div>

            {diagnostic ? (
              <div className="mt-3 space-y-2 text-xs leading-relaxed text-ink-muted">
                <p className="tabular-nums">
                  Diagnóstico: <strong className="text-ink">{diagnostic.scorePercent}%</strong>
                </p>
                {diagnostic.recommendedModuleIds.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {diagnostic.recommendedModuleIds.slice(0, 2).map((modId) => {
                      const modObj = foundations.find((m) => m.id === modId);
                      const friendlyMod = modObj
                        ? getFriendlyFoundationMeta(modObj.id, modObj.title, modObj.subtitleEs)
                        : null;
                      return (
                        <a
                          key={modId}
                          href={`#/foundations/${modId}`}
                          className="rounded-lg bg-warn-bg px-2 py-0.5 text-[11px] font-medium text-warn-fg hover:underline"
                        >
                          {friendlyMod ? friendlyMod.titleEs : modId}
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <p className="font-medium text-ok-fg">Base sólida sin pendientes.</p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                Test rápido de 30 preguntas para reforzar bases de inglés si lo necesitas.
              </p>
            )}
          </div>

          <a
            href="#/foundations"
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:text-brand-hover"
          >
            <span>{diagnostic ? "Ver diagnóstico y repasos" : "Hacer diagnóstico A1–B1"}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        </article>

        <article className="ocean-card flex flex-col justify-between rounded-3xl p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Timer className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-bold text-ink">Simulacros</h2>
              </div>
              <span className="text-xs font-medium text-ink-muted">80 min</span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              Presenta los 2 exámenes completos (Días 8 y 14) y conoce tu puntaje estimado sobre
              6.0.
            </p>
          </div>

          <a
            href="#/mocks"
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:text-brand-hover"
          >
            <span>Ir a Simulacros</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        </article>

        <article className="ocean-card flex flex-col justify-between rounded-3xl p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <BookMarked className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-bold text-ink">Vocabulario</h2>
              </div>
              <span className="text-xs font-semibold text-ink-muted tabular-nums">
                {metrics.vocabMastered} / {metrics.vocabTotal}
              </span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              <strong className="text-ink tabular-nums">{metrics.vocabDue} por repasar</strong> hoy
              con pronunciación en inglés y tus propias tarjetas.
            </p>
          </div>

          <a
            href="#/vocabulary"
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:text-brand-hover"
          >
            <span>Practicar vocabulario</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        </article>
      </section>
    </div>
  );
}
