import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, Sparkles, XCircle } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import { StatusBadge, StatusSegmentedControl } from "@/components/ui/status-control.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
import { getFriendlyFoundationMeta } from "@/lib/friendly-labels.ts";
import { cn } from "@/lib/utils.ts";
import type {
  ChoiceId,
  FoundationModule,
  FoundationModuleId,
} from "@/schemas/curriculum.schema.ts";
import type { DiagnosticAttempt } from "@/schemas/progress.schema.ts";

export interface FoundationsPageProps {
  readonly initialModuleId?: FoundationModuleId;
}

type FoundationsTab = "diagnostic" | "capsules";
type LevelFilter = "ALL" | "A1" | "A2" | "B1";

const diagnosticTest = curriculumRegistry.diagnosticTest;
const modules = curriculumRegistry.foundationModules;

export function FoundationsPage({ initialModuleId }: FoundationsPageProps) {
  const diagTabId = useId();
  const capsulesTabId = useId();
  const tableCaptionId = useId();
  const resultsCardRef = useRef<HTMLDivElement | null>(null);

  const { progress, saveDiagnosticAttempt, getFoundationStatus, setFoundationStatus } =
    useProgress();

  const [activeTab, setActiveTab] = useState<FoundationsTab>(() =>
    initialModuleId ? "capsules" : "diagnostic",
  );
  const [selectedModuleId, setSelectedModuleId] = useState<FoundationModuleId>(
    () => initialModuleId ?? modules[0]?.id ?? "a1-core-structures",
  );

  useEffect(() => {
    if (initialModuleId) {
      setSelectedModuleId(initialModuleId);
      setActiveTab("capsules");
    }
  }, [initialModuleId]);

  const [diagAnswers, setDiagAnswers] = useState<Record<string, ChoiceId>>(
    () => progress.diagnosticAttempt?.answers ?? {},
  );
  const [levelFilter, setLevelFilter] = useState<LevelFilter>("ALL");

  const [capsuleQuizAnswers, setCapsuleQuizAnswers] = useState<
    Record<string, Record<string, ChoiceId>>
  >({});
  const [capsuleQuizChecked, setCapsuleQuizChecked] = useState<Record<string, boolean>>({});

  const moduleTitleById = useMemo(() => {
    const map = new Map<FoundationModuleId, FoundationModule>();
    for (const mod of modules) {
      map.set(mod.id, mod);
    }
    return map;
  }, []);

  const filteredDiagQuestions = useMemo(() => {
    if (!diagnosticTest) {
      return [];
    }
    if (levelFilter === "ALL") {
      return diagnosticTest.questions;
    }
    return diagnosticTest.questions.filter((q) => q.cefrLevel === levelFilter);
  }, [levelFilter]);

  const answeredDiagCount = useMemo(() => {
    if (!diagnosticTest) {
      return 0;
    }
    return diagnosticTest.questions.filter((q) => diagAnswers[q.id] !== undefined).length;
  }, [diagAnswers]);

  const handleSelectDiagAnswer = (questionId: string, choiceId: ChoiceId) => {
    setDiagAnswers((prev) => ({
      ...prev,
      [questionId]: choiceId,
    }));
  };

  const handleCalculateDiagnostic = () => {
    if (!diagnosticTest) {
      return;
    }

    const breakdown = {
      A1: { correct: 0, total: 10 },
      A2: { correct: 0, total: 10 },
      B1: { correct: 0, total: 10 },
    };

    const perModuleStats = new Map<
      FoundationModuleId,
      { answered: number; correct: number; total: number; wrongCount: number }
    >();

    for (const mod of modules) {
      perModuleStats.set(mod.id, { answered: 0, correct: 0, total: 0, wrongCount: 0 });
    }

    let totalAnswered = 0;
    let totalCorrect = 0;

    for (const q of diagnosticTest.questions) {
      const modStat = perModuleStats.get(q.remediationModuleId);
      if (modStat) {
        modStat.total += 1;
      }

      const chosen = diagAnswers[q.id];
      if (chosen !== undefined) {
        totalAnswered += 1;
        if (modStat) {
          modStat.answered += 1;
        }
        if (chosen === q.correctOptionId) {
          totalCorrect += 1;
          breakdown[q.cefrLevel].correct += 1;
          if (modStat) {
            modStat.correct += 1;
          }
        } else if (modStat) {
          modStat.wrongCount += 1;
        }
      }
    }

    const denominator =
      totalAnswered === diagnosticTest.questions.length
        ? diagnosticTest.questions.length
        : Math.max(1, totalAnswered);
    const scorePercent = Math.round((totalCorrect / denominator) * 100);

    const recommendedModuleIds: FoundationModuleId[] = [];
    for (const mod of modules) {
      const stat = perModuleStats.get(mod.id);
      if (!stat) {
        continue;
      }
      const hasExplicitError = stat.wrongCount > 0;
      const failedFullCheck =
        totalAnswered === diagnosticTest.questions.length &&
        stat.total > 0 &&
        (stat.correct / stat.total) * 100 < diagnosticTest.passingThresholdPercent;

      if (hasExplicitError || failedFullCheck) {
        recommendedModuleIds.push(mod.id);
      }
    }

    const attempt: DiagnosticAttempt = {
      completedAtIso: new Date().toISOString(),
      answers: diagAnswers,
      scorePercent,
      levelBreakdown: {
        A1: { correct: breakdown.A1.correct, total: breakdown.A1.total },
        A2: { correct: breakdown.A2.correct, total: breakdown.A2.total },
        B1: { correct: breakdown.B1.correct, total: breakdown.B1.total },
      },
      recommendedModuleIds,
    };

    saveDiagnosticAttempt(attempt);
    window.setTimeout(() => {
      resultsCardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 50);
  };

  const handleResetDiagnostic = () => {
    setDiagAnswers({});
  };

  const handleOpenCapsule = (modId: FoundationModuleId) => {
    setSelectedModuleId(modId);
    setActiveTab("capsules");
    window.location.hash = `#/foundations/${modId}`;
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      setActiveTab((prev) => (prev === "diagnostic" ? "capsules" : "diagnostic"));
    }
  };

  const activeModule = modules.find((m) => m.id === selectedModuleId) ?? modules[0];
  const activeFriendly = activeModule
    ? getFriendlyFoundationMeta(activeModule.id, activeModule.title, activeModule.subtitleEs)
    : null;
  const savedAttempt = progress.diagnosticAttempt;
  const recommendedSet = useMemo(
    () => new Set(savedAttempt?.recommendedModuleIds ?? []),
    [savedAttempt?.recommendedModuleIds],
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="space-y-5">
        <a
          href="#/dashboard"
          className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Volver al plan</span>
        </a>

        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">
            Repaso de bases · A1 a B1
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Base de inglés A1–B1
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Haz un diagnóstico breve de 30 preguntas para ver qué temas ya dominas y repasa solo lo
            que necesites reforzar.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de Base A1 a B1"
          onKeyDown={handleTabKeyDown}
          className="flex overflow-x-auto border-b border-line/70"
        >
          <button
            id={diagTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === "diagnostic"}
            tabIndex={activeTab === "diagnostic" ? 0 : -1}
            onClick={() => setActiveTab("diagnostic")}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === "diagnostic"
                ? "font-semibold text-brand"
                : "text-ink-muted hover:text-ink",
            )}
          >
            <span>Diagnóstico (30 preguntas)</span>
          </button>

          <button
            id={capsulesTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === "capsules"}
            tabIndex={activeTab === "capsules" ? 0 : -1}
            onClick={() => setActiveTab("capsules")}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === "capsules"
                ? "font-semibold text-brand"
                : "text-ink-muted hover:text-ink",
            )}
          >
            <span>Temas de repaso (6)</span>
            {recommendedSet.size > 0 ? (
              <Badge variant="warning" className="tabular-nums">
                {recommendedSet.size} sugeridos
              </Badge>
            ) : null}
          </button>
        </div>
      </header>

      {/* PANEL 1: DIAGNÓSTICO */}
      <div role="tabpanel" aria-labelledby={diagTabId} hidden={activeTab !== "diagnostic"}>
        {diagnosticTest ? (
          <div className="space-y-6">
            {savedAttempt ? (
              <div ref={resultsCardRef} className="ocean-feature-band rounded-3xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-ink">Resultado de tu diagnóstico</h2>
                  <Badge
                    variant={
                      savedAttempt.scorePercent >= diagnosticTest.passingThresholdPercent
                        ? "success"
                        : "warning"
                    }
                    className="tabular-nums"
                  >
                    Puntaje: {savedAttempt.scorePercent}% (meta:{" "}
                    {diagnosticTest.passingThresholdPercent}%)
                  </Badge>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  {(["A1", "A2", "B1"] as const).map((lvl) => {
                    const info = savedAttempt.levelBreakdown[lvl];
                    const pct = Math.round((info.correct / info.total) * 100);
                    return (
                      <div key={lvl} className="rounded-2xl bg-card/85 p-3.5">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="font-semibold text-ink">Nivel {lvl}</span>
                          <span className="text-ink-muted tabular-nums">
                            {info.correct}/{info.total} ({pct}%)
                          </span>
                        </div>
                        <progress
                          value={info.correct}
                          max={info.total}
                          aria-label={`Precisión diagnóstica nivel ${lvl}`}
                          className="mt-2 h-1.5 w-full"
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5">
                  <h3 className="text-xs font-semibold text-ink-muted">
                    Temas sugeridos para repasar:
                  </h3>
                  {savedAttempt.recommendedModuleIds.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {savedAttempt.recommendedModuleIds.map((modId) => {
                        const mod = moduleTitleById.get(modId);
                        if (!mod) {
                          return null;
                        }
                        const friendly = getFriendlyFoundationMeta(
                          mod.id,
                          mod.title,
                          mod.subtitleEs,
                        );
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => handleOpenCapsule(mod.id)}
                            className="inline-flex items-center gap-2 rounded-full bg-warn-bg px-4 py-2 text-xs font-semibold text-warn-fg transition-colors hover:bg-card hover:text-brand"
                          >
                            <span>
                              {mod.cefrLevel} · {friendly.titleEs}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-ok-fg">
                      ¡Excelente base! Puedes continuar directamente con el plan de 15 días.
                    </p>
                  )}
                </div>
              </div>
            ) : null}

            {/* Barra de filtros y guardado */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-xl text-xs leading-relaxed text-ink-muted">
                Responde sin traductor. Al elegir cada opción verás enseguida por qué funciona o qué
                corregir.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <fieldset
                  aria-label="Filtrar preguntas diagnósticas por nivel"
                  className="inline-flex rounded-full bg-muted/80 p-1"
                >
                  {(
                    [
                      { id: "ALL", label: "Todas" },
                      { id: "A1", label: "A1" },
                      { id: "A2", label: "A2" },
                      { id: "B1", label: "B1" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={levelFilter === f.id}
                      onClick={() => setLevelFilter(f.id)}
                      className={cn(
                        "min-h-8 rounded-full px-3 py-1 text-xs font-medium transition-all",
                        levelFilter === f.id
                          ? "bg-card font-semibold text-brand shadow-xs"
                          : "text-ink-muted hover:text-ink",
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </fieldset>

                <button
                  type="button"
                  disabled={answeredDiagCount === 0}
                  onClick={handleCalculateDiagnostic}
                  className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold tabular-nums disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Guardar diagnóstico ({answeredDiagCount}/30)</span>
                </button>
              </div>
            </div>

            {/* Preguntas diagnósticas */}
            <div className="space-y-4">
              {filteredDiagQuestions.map((question) => {
                const globalIndex = diagnosticTest.questions.findIndex(
                  (item) => item.id === question.id,
                );
                const selectedChoice = diagAnswers[question.id];
                const isAnswered = selectedChoice !== undefined;
                const isCorrect = selectedChoice === question.correctOptionId;
                const linkedModule = moduleTitleById.get(question.remediationModuleId);
                const linkedFriendly = linkedModule
                  ? getFriendlyFoundationMeta(
                      linkedModule.id,
                      linkedModule.title,
                      linkedModule.subtitleEs,
                    )
                  : null;

                return (
                  <article key={question.id} className="ocean-card rounded-2xl p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <span className="font-mono font-bold text-brand tabular-nums">
                        #{globalIndex + 1}
                      </span>
                      <span>· Nivel {question.cefrLevel}</span>
                      {linkedFriendly ? <span>· {linkedFriendly.titleEs}</span> : null}
                    </div>

                    <p
                      lang="en"
                      className="mt-3 rounded-2xl bg-muted/50 px-4 py-3.5 text-sm font-medium leading-relaxed text-ink"
                    >
                      {question.prompt}
                    </p>

                    <fieldset className="mt-3.5 grid gap-2 sm:grid-cols-2">
                      <legend className="visually-hidden">
                        Opciones de diagnóstico pregunta {globalIndex + 1}
                      </legend>
                      {question.options.map((opt) => {
                        const isChosen = selectedChoice === opt.id;
                        const isRight = opt.id === question.correctOptionId;

                        let optClass =
                          "border-line/80 bg-card text-ink hover:border-brand/45 hover:bg-brand-soft/25";
                        if (isAnswered) {
                          if (isRight) {
                            optClass = "border-ok-border/50 bg-ok-bg text-ok-fg font-semibold";
                          } else if (isChosen && !isRight) {
                            optClass = "border-err-border/50 bg-err-bg text-err-fg";
                          }
                        }

                        return (
                          <label
                            key={opt.id}
                            className={cn(
                              "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
                              optClass,
                            )}
                          >
                            <input
                              type="radio"
                              name={`diag-${question.id}`}
                              value={opt.id}
                              checked={isChosen}
                              onChange={() => handleSelectDiagAnswer(question.id, opt.id)}
                              className="visually-hidden"
                            />
                            <span
                              className={cn(
                                "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold transition-colors",
                                isAnswered && isRight
                                  ? "bg-ok-fg text-on-brand"
                                  : isAnswered && isChosen && !isRight
                                    ? "bg-err-fg text-on-brand"
                                    : isChosen
                                      ? "bg-brand text-on-brand"
                                      : "bg-muted/85 text-ink-muted",
                              )}
                            >
                              {opt.id}
                            </span>
                            <span lang="en">{opt.text}</span>
                          </label>
                        );
                      })}
                    </fieldset>

                    {isAnswered ? (
                      <div className="mt-4 space-y-2.5 rounded-2xl bg-muted/45 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {isCorrect ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ok-fg">
                              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Respuesta correcta ({question.correctOptionId})</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-err-fg">
                              <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>
                                Elegiste {selectedChoice} · Correcta: {question.correctOptionId}
                              </span>
                            </span>
                          )}

                          {!isCorrect && linkedModule ? (
                            <button
                              type="button"
                              onClick={() => handleOpenCapsule(linkedModule.id)}
                              className="inline-flex items-center gap-1 rounded-full bg-warn-bg px-3 py-1 text-xs font-semibold text-warn-fg hover:bg-card"
                            >
                              <span>Repasar tema {linkedModule.cefrLevel}</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>

                        <div className="space-y-1.5 text-xs leading-relaxed">
                          {question.options.map((opt) => {
                            const isRight = opt.id === question.correctOptionId;
                            const isUser = opt.id === selectedChoice;
                            return (
                              <div
                                key={opt.id}
                                className={cn(
                                  "rounded-xl px-3 py-2",
                                  isRight
                                    ? "bg-ok-bg text-ok-fg"
                                    : isUser
                                      ? "bg-err-bg text-err-fg"
                                      : "bg-card/80 text-ink-muted",
                                )}
                              >
                                <span className="font-mono font-semibold text-ink">[{opt.id}]</span>{" "}
                                <span lang="en" className="font-semibold text-ink">
                                  {opt.text}
                                </span>
                                <p className="mt-0.5">{opt.explanationEs}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-ink-muted tabular-nums">
                {answeredDiagCount} de 30 respondidas
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleResetDiagnostic}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-muted px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-brand-soft hover:text-brand"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Limpiar</span>
                </button>
                <button
                  type="button"
                  disabled={answeredDiagCount === 0}
                  onClick={handleCalculateDiagnostic}
                  className="ocean-primary-btn inline-flex min-h-10 items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold tabular-nums disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>Finalizar y guardar ({answeredDiagCount}/30)</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* PANEL 2: TEMAS DE REPASO */}
      <div role="tabpanel" aria-labelledby={capsulesTabId} hidden={activeTab !== "capsules"}>
        <div className="grid gap-6 lg:grid-cols-[276px_minmax(0,1fr)] lg:items-start">
          <aside
            aria-label="Lista de temas de repaso"
            className="ocean-card overflow-hidden rounded-2xl divide-y divide-line/55 lg:sticky lg:top-24"
          >
            {modules.map((mod) => {
              const modStatus = getFoundationStatus(mod.id);
              const isSelected = activeModule?.id === mod.id;
              const isRecommended = recommendedSet.has(mod.id);
              const friendly = getFriendlyFoundationMeta(mod.id, mod.title, mod.subtitleEs);

              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => handleOpenCapsule(mod.id)}
                  aria-current={isSelected ? "true" : undefined}
                  className={cn(
                    "flex w-full flex-col gap-2 px-4 py-3.5 text-left transition-colors",
                    isSelected
                      ? "bg-brand-soft/65 shadow-[inset_3px_0_0_0_var(--brand-accent)]"
                      : "hover:bg-muted/45",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "text-[11px] font-semibold",
                          isSelected ? "text-brand" : "text-ink-muted",
                        )}
                      >
                        {mod.cefrLevel}
                      </span>
                      {isRecommended ? <Badge variant="warning">Sugerido</Badge> : null}
                    </div>
                    <StatusBadge status={modStatus} />
                  </div>
                  <h2
                    className={cn(
                      "text-xs leading-snug sm:text-sm",
                      isSelected ? "font-semibold text-ink" : "font-medium text-ink",
                    )}
                  >
                    {friendly.titleEs}
                  </h2>
                  <p className="text-[11px] text-ink-muted tabular-nums">
                    {mod.estimatedMinutes} min
                  </p>
                </button>
              );
            })}
          </aside>

          {activeModule && activeFriendly ? (
            <article className="ocean-card space-y-6 rounded-3xl p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line/65 pb-5">
                <div className="max-w-xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="font-semibold text-brand">Nivel {activeModule.cefrLevel}</span>
                    <span className="tabular-nums">· {activeModule.estimatedMinutes} min</span>
                    {recommendedSet.has(activeModule.id) ? (
                      <Badge variant="warning">Sugerido por tu diagnóstico</Badge>
                    ) : null}
                  </div>
                  <h2 className="mt-2 text-xl font-semibold text-ink">{activeFriendly.titleEs}</h2>
                  <p className="mt-1 text-sm text-ink-muted">{activeFriendly.summaryEs}</p>
                </div>

                <StatusSegmentedControl
                  value={getFoundationStatus(activeModule.id)}
                  onChange={(next) => setFoundationStatus(activeModule.id, next)}
                  groupLabel={`Estado de dominio para ${activeFriendly.titleEs}`}
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl bg-muted/50 p-5">
                  <p className="text-xs font-semibold text-brand">Regla esencial</p>
                  <p className="mt-2 text-sm leading-relaxed text-ink">
                    {activeModule.coreRuleSummaryEs}
                  </p>
                </div>

                <div className="rounded-2xl bg-brand-soft/45 p-5">
                  <p className="text-xs font-semibold text-brand">Cómo te ayuda en el examen</p>
                  <p className="mt-2 text-sm leading-relaxed text-ink">
                    {activeModule.itepBridgeTipEs}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-ink">Errores comunes vs. forma correcta</h3>
                <section
                  aria-labelledby={tableCaptionId}
                  className="foundation-table-wrapper rounded-2xl border border-line/70"
                >
                  <table className="text-left text-xs sm:text-sm">
                    <caption id={tableCaptionId} className="visually-hidden">
                      Comparación de errores comunes en {activeFriendly.titleEs}
                    </caption>
                    <thead className="bg-muted/55 text-xs text-ink-muted">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Tema
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Evitar
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Forma correcta
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Por qué importa
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/60 bg-card">
                      {activeModule.contrastTable.map((row) => (
                        <tr key={`${activeModule.id}-${row.conceptEs}`}>
                          <th scope="row" className="px-4 py-3 align-top font-semibold text-ink">
                            {row.conceptEs}
                          </th>
                          <td lang="en" className="px-4 py-3 align-top font-medium text-err-fg">
                            {row.incorrectExample}
                          </td>
                          <td lang="en" className="px-4 py-3 align-top font-semibold text-ok-fg">
                            {row.correctExample}
                          </td>
                          <td className="px-4 py-3 align-top leading-relaxed text-ink-muted">
                            {row.whyItMattersEs}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>

              {/* Práctica rápida */}
              <div className="space-y-4 border-t border-line/65 pt-6">
                <div>
                  <h3 className="text-base font-bold text-ink">
                    Práctica rápida ({activeModule.microCheckQuestions.length} preguntas)
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Comprueba lo aprendido con ejemplos reales.
                  </p>
                </div>

                {(() => {
                  const modAnswers = capsuleQuizAnswers[activeModule.id] ?? {};
                  const isModQuizChecked = Boolean(capsuleQuizChecked[activeModule.id]);
                  const modCorrectCount = activeModule.microCheckQuestions.filter(
                    (q) => modAnswers[q.id] === q.correctOptionId,
                  ).length;

                  return (
                    <>
                      <div className="space-y-4">
                        {activeModule.microCheckQuestions.map((mq, qIdx) => {
                          const selected = modAnswers[mq.id];
                          const showFeedback = isModQuizChecked || selected !== undefined;
                          const isRightChoice = selected === mq.correctOptionId;

                          return (
                            <div key={mq.id} className="rounded-2xl bg-muted/40 p-4 sm:p-5">
                              <p lang="en" className="text-sm font-medium leading-relaxed text-ink">
                                <span className="mr-2 font-mono text-xs font-bold text-brand">
                                  #{qIdx + 1}
                                </span>
                                {mq.prompt}
                              </p>

                              <fieldset className="mt-3 grid gap-2 sm:grid-cols-2">
                                <legend className="visually-hidden">
                                  Práctica pregunta {qIdx + 1}
                                </legend>
                                {mq.options.map((opt) => {
                                  const isChosen = selected === opt.id;
                                  const isRight = opt.id === mq.correctOptionId;

                                  let optStyle =
                                    "border-line/80 bg-card text-ink hover:border-brand/45 hover:bg-brand-soft/25";
                                  if (showFeedback && selected !== undefined) {
                                    if (isRight) {
                                      optStyle =
                                        "border-ok-border/50 bg-ok-bg text-ok-fg font-semibold";
                                    } else if (isChosen && !isRight) {
                                      optStyle = "border-err-border/50 bg-err-bg text-err-fg";
                                    }
                                  }

                                  return (
                                    <label
                                      key={opt.id}
                                      className={cn(
                                        "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
                                        optStyle,
                                      )}
                                    >
                                      <input
                                        type="radio"
                                        name={`capsule-${activeModule.id}-${mq.id}`}
                                        value={opt.id}
                                        checked={isChosen}
                                        onChange={() =>
                                          setCapsuleQuizAnswers((prev) => ({
                                            ...prev,
                                            [activeModule.id]: {
                                              ...(prev[activeModule.id] ?? {}),
                                              [mq.id]: opt.id,
                                            },
                                          }))
                                        }
                                        className="visually-hidden"
                                      />
                                      <span
                                        className={cn(
                                          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold transition-colors",
                                          showFeedback && selected !== undefined && isRight
                                            ? "bg-ok-fg text-on-brand"
                                            : showFeedback && isChosen && !isRight
                                              ? "bg-err-fg text-on-brand"
                                              : isChosen
                                                ? "bg-brand text-on-brand"
                                                : "bg-muted/85 text-ink-muted",
                                        )}
                                      >
                                        {opt.id}
                                      </span>
                                      <span lang="en">{opt.text}</span>
                                    </label>
                                  );
                                })}
                              </fieldset>

                              {showFeedback && selected !== undefined ? (
                                <div className="mt-3 space-y-1.5 rounded-xl bg-card/85 p-3.5 text-xs leading-relaxed">
                                  <p
                                    className={cn(
                                      "inline-flex items-center gap-1.5 font-semibold",
                                      isRightChoice ? "text-ok-fg" : "text-err-fg",
                                    )}
                                  >
                                    {isRightChoice ? (
                                      <>
                                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                        <span>Correcto ({mq.correctOptionId})</span>
                                      </>
                                    ) : (
                                      <>
                                        <XCircle className="h-4 w-4" aria-hidden="true" />
                                        <span>
                                          Elegiste {selected} · Correcta: {mq.correctOptionId}
                                        </span>
                                      </>
                                    )}
                                  </p>
                                  {mq.options.map((opt) => (
                                    <div
                                      key={opt.id}
                                      className={cn(
                                        "rounded-lg px-2.5 py-1.5",
                                        opt.id === mq.correctOptionId
                                          ? "bg-ok-bg text-ok-fg"
                                          : opt.id === selected
                                            ? "bg-err-bg text-err-fg"
                                            : "text-ink-muted",
                                      )}
                                    >
                                      <strong className="font-mono">[{opt.id}] </strong>
                                      <span>{opt.explanationEs}</span>
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <span className="text-xs font-semibold tabular-nums text-ink">
                          Resultado: {modCorrectCount} / {activeModule.microCheckQuestions.length}{" "}
                          aciertos
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setCapsuleQuizChecked((prev) => ({
                                ...prev,
                                [activeModule.id]: true,
                              }))
                            }
                            className="inline-flex min-h-10 items-center rounded-full bg-muted px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-brand-soft hover:text-brand"
                          >
                            Revisar respuestas
                          </button>
                          <button
                            type="button"
                            onClick={() => setFoundationStatus(activeModule.id, "mastered")}
                            className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold"
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            <span>Marcar como dominado</span>
                          </button>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>

              {(() => {
                const modIdx = modules.findIndex((m) => m.id === activeModule.id);
                const prevMod = modIdx > 0 ? modules[modIdx - 1] : undefined;
                const nextMod =
                  modIdx >= 0 && modIdx < modules.length - 1 ? modules[modIdx + 1] : undefined;
                return (
                  <nav
                    aria-label="Navegar entre temas de repaso"
                    className="flex flex-wrap items-center justify-between gap-3 border-t border-line/65 pt-5"
                  >
                    <div>
                      {prevMod ? (
                        <button
                          type="button"
                          onClick={() => {
                            handleOpenCapsule(prevMod.id);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-muted/70 px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-brand-soft hover:text-brand"
                        >
                          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Tema anterior ({prevMod.cefrLevel})</span>
                        </button>
                      ) : null}
                    </div>
                    <div>
                      {nextMod ? (
                        <button
                          type="button"
                          onClick={() => {
                            handleOpenCapsule(nextMod.id);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand-soft px-4 py-2 text-xs font-semibold text-brand transition-colors hover:bg-brand hover:text-on-brand"
                        >
                          <span>Siguiente tema ({nextMod.cefrLevel})</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </nav>
                );
              })()}
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
}
