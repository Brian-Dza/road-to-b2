import { ArrowLeft, ArrowRight, Award, CheckCircle2, Play, Timer } from "lucide-react";
import { useCallback, useId, useMemo, useRef, useState } from "react";
import { GrammarRunner } from "@/components/runners/GrammarRunner.tsx";
import { ListeningRunner } from "@/components/runners/ListeningRunner.tsx";
import { ReadingRunner } from "@/components/runners/ReadingRunner.tsx";
import { SpeakingRunner } from "@/components/runners/SpeakingRunner.tsx";
import { WritingRunner } from "@/components/runners/WritingRunner.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { ExamTimer } from "@/components/ui/exam-timer.tsx";
import { ITEP_SKILLS_META } from "@/components/ui/status-control.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
import { countWords } from "@/lib/ai-evaluator.ts";
import { computeMockExamAttempt } from "@/lib/mock-scoring.ts";
import { formatSecondsMmSs } from "@/lib/text-parsers.ts";
import { cn } from "@/lib/utils.ts";
import type { ChoiceId, ItepSkill, MockExamId, RoadmapDay } from "@/schemas/curriculum.schema.ts";
import type { MockAttempt } from "@/schemas/progress.schema.ts";

export interface MockExamPageProps {
  readonly activeMockExamId?: MockExamId;
  readonly onOpenSettings: () => void;
}

const OFFICIAL_MOCK_SPECS: readonly {
  readonly id: MockExamId;
  readonly dayNumber: 8 | 14;
  readonly labelEs: string;
  readonly descriptionEs: string;
}[] = [
  {
    id: "mock-mid-day08",
    dayNumber: 8,
    labelEs: "Simulacro Intermedio #1 (Día 8)",
    descriptionEs:
      "Evaluación completa de 80 minutos a mitad del plan para medir tu avance y ver qué áreas conviene reforzar.",
  },
  {
    id: "mock-final-day14",
    dayNumber: 14,
    labelEs: "Simulacro Final #2 (Día 14)",
    descriptionEs:
      "Ensayo general antes del examen real para confirmar que alcanzas un margen sólido de nivel B2.",
  },
];

const OFFICIAL_SECTION_SECONDS: Readonly<Record<ItepSkill, number>> = {
  grammar: 600,
  listening: 1200,
  reading: 1200,
  writing: 1500,
  speaking: 300,
};

function MockExamRunnerSession({
  mockExamId,
  day,
  labelEs,
  onOpenSettings,
}: {
  readonly mockExamId: MockExamId;
  readonly day: RoadmapDay;
  readonly labelEs: string;
  readonly onOpenSettings: () => void;
}) {
  const reviewTabBaseId = useId();
  const { progress, recordMockAttempt, saveWritingDraft } = useProgress();

  const [sessionPhase, setSessionPhase] = useState<"briefing" | "in_progress" | "completed">(
    "briefing",
  );
  const [sectionIndex, setSectionIndex] = useState<number>(0);

  const [grammarAnswers, setGrammarAnswers] = useState<Record<string, ChoiceId>>({});
  const [listeningAnswers, setListeningAnswers] = useState<Record<string, ChoiceId>>({});
  const [readingAnswers, setReadingAnswers] = useState<Record<string, ChoiceId>>({});
  const [writingTexts, setWritingTexts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const t of day.sections.writing.tasks) {
      init[t.id] = progress.writingDrafts[t.id]?.text ?? "";
    }
    return init;
  });
  const [recordedSpeakingIds, setRecordedSpeakingIds] = useState<Set<string>>(() => new Set());
  const [speakingCriteria, setSpeakingCriteria] = useState<Record<string, readonly number[]>>(
    () => {
      const init: Record<string, readonly number[]> = {};
      for (const t of day.sections.speaking.tasks) {
        const saved = progress.speakingSelfScores[t.id];
        if (saved) {
          init[t.id] = saved.checkedCriteriaIndexes;
        }
      }
      return init;
    },
  );

  const sectionElapsedRef = useRef<Record<ItepSkill, number>>({
    grammar: 0,
    listening: 0,
    reading: 0,
    writing: 0,
    speaking: 0,
  });

  const [completedAttempt, setCompletedAttempt] = useState<MockAttempt | null>(null);
  const [reviewSkill, setReviewSkill] = useState<ItepSkill>("grammar");

  const activeSkillMeta = ITEP_SKILLS_META[sectionIndex] ?? ITEP_SKILLS_META[0];
  const nextSkillMeta = ITEP_SKILLS_META[sectionIndex + 1];

  const finalizeMockExam = useCallback(() => {
    for (const task of day.sections.writing.tasks) {
      const txt = writingTexts[task.id] ?? "";
      const existing = progress.writingDrafts[task.id];
      saveWritingDraft({
        taskId: task.id,
        text: txt,
        wordCount: countWords(txt),
        elapsedSeconds: sectionElapsedRef.current.writing,
        updatedAtIso: new Date().toISOString(),
        ...(existing?.lastEvaluation ? { lastEvaluation: existing.lastEvaluation } : {}),
      });
    }

    const totalElapsed = Object.values(sectionElapsedRef.current).reduce(
      (sum, val) => sum + val,
      0,
    );

    const attempt = computeMockExamAttempt({
      mockExamId,
      day,
      grammarAnswers,
      listeningAnswers,
      readingAnswers,
      writingTexts,
      writingDrafts: progress.writingDrafts,
      recordedSpeakingTaskIds: recordedSpeakingIds,
      speakingCheckedCriteria: speakingCriteria,
      totalElapsedSeconds: totalElapsed,
    });

    recordMockAttempt(attempt);
    setCompletedAttempt(attempt);
    setSessionPhase("completed");
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [
    day,
    grammarAnswers,
    listeningAnswers,
    mockExamId,
    progress.writingDrafts,
    readingAnswers,
    recordMockAttempt,
    recordedSpeakingIds,
    saveWritingDraft,
    speakingCriteria,
    writingTexts,
  ]);

  const handleAdvanceSection = useCallback(() => {
    if (sectionIndex < ITEP_SKILLS_META.length - 1) {
      setSectionIndex((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      finalizeMockExam();
    }
  }, [finalizeMockExam, sectionIndex]);

  if (!activeSkillMeta) {
    return null;
  }

  if (sessionPhase === "briefing") {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <a
          href="#/mocks"
          className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Volver a Simulacros</span>
        </a>

        <section className="ocean-feature-band rounded-3xl p-7 sm:p-8">
          <p className="text-xs font-semibold text-brand">
            Examen continuo · 80 minutos · Respuestas al finalizar
          </p>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{labelEs}</h1>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {ITEP_SKILLS_META.map((sk, idx) => (
              <div key={sk.skill} className="rounded-2xl bg-card/85 p-3.5 text-xs">
                <p className="font-medium text-ink-muted">
                  {idx + 1}. {sk.label}
                </p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-ink">
                  {sk.officialMinutes}:00
                </p>
              </div>
            ))}
          </div>

          <ul className="mt-6 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-ink-muted sm:text-sm">
            <li>El tiempo avanza de corrido por cada sección, igual que en el examen real.</li>
            <li>En Listening cada audio se reproduce una sola vez.</li>
            <li>En Writing el corrector ortográfico permanece desactivado.</li>
            <li>Al terminar podrás ver tu puntaje estimado (0.0–6.0) y todas las explicaciones.</li>
          </ul>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setSessionPhase("in_progress")}
              className="ocean-primary-btn inline-flex min-h-12 items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
            >
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Comenzar simulacro (80:00)</span>
            </button>

            <a
              href={`#/day/${day.dayNumber}`}
              className="inline-flex min-h-12 items-center rounded-full px-4 py-3 text-xs font-semibold text-ink-muted transition-colors hover:text-brand"
            >
              Practicar Día {day.dayNumber} a tu ritmo
            </a>
          </div>
        </section>
      </div>
    );
  }

  if (sessionPhase === "in_progress") {
    const currentSkill = activeSkillMeta.skill;
    const currentDuration = OFFICIAL_SECTION_SECONDS[currentSkill];

    return (
      <div className="space-y-6">
        <section className="ocean-header-glass sticky top-[61px] z-20 rounded-2xl border border-line/70 px-4 py-3 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default" className="tabular-nums">
                  Sección {sectionIndex + 1} de 5 · {activeSkillMeta.label}
                </Badge>
                <span className="text-xs font-medium text-ink-muted">{labelEs}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {ITEP_SKILLS_META.map((sk, idx) => (
                  <span
                    key={sk.skill}
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                      idx === sectionIndex
                        ? "bg-brand font-semibold text-on-brand"
                        : idx < sectionIndex
                          ? "bg-ok-bg text-ok-fg"
                          : "bg-muted/80 text-ink-muted",
                    )}
                  >
                    {idx + 1}. {sk.shortCode}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <ExamTimer
                key={`${mockExamId}-${currentSkill}`}
                durationSeconds={currentDuration}
                label={`Sección ${activeSkillMeta.label}`}
                mode="mock"
                onElapsedChange={(elapsed) => {
                  sectionElapsedRef.current[currentSkill] = elapsed;
                }}
                onExpire={handleAdvanceSection}
              />

              <button
                type="button"
                onClick={handleAdvanceSection}
                className="ocean-primary-btn inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold"
              >
                <span>
                  {nextSkillMeta ? `Avanzar a ${nextSkillMeta.label}` : "Finalizar y calificar"}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {currentSkill === "grammar" ? (
          <GrammarRunner
            section={day.sections.grammar}
            mode="mock"
            externalAnswers={grammarAnswers}
            onAnswerSelect={(qId, cId) => setGrammarAnswers((prev) => ({ ...prev, [qId]: cId }))}
          />
        ) : null}

        {currentSkill === "listening" ? (
          <ListeningRunner
            section={day.sections.listening}
            mode="mock"
            externalAnswers={listeningAnswers}
            onAnswerSelect={(qId, cId) => setListeningAnswers((prev) => ({ ...prev, [qId]: cId }))}
          />
        ) : null}

        {currentSkill === "reading" ? (
          <ReadingRunner
            section={day.sections.reading}
            mode="mock"
            externalAnswers={readingAnswers}
            onAnswerSelect={(qId, cId) => setReadingAnswers((prev) => ({ ...prev, [qId]: cId }))}
          />
        ) : null}

        {currentSkill === "writing" ? (
          <WritingRunner
            section={day.sections.writing}
            mode="mock"
            externalTexts={writingTexts}
            onExternalTextChange={(taskId, val) =>
              setWritingTexts((prev) => ({ ...prev, [taskId]: val }))
            }
          />
        ) : null}

        {currentSkill === "speaking" ? (
          <SpeakingRunner
            section={day.sections.speaking}
            mode="mock"
            onTaskRecorded={(taskId) =>
              setRecordedSpeakingIds((prev) => {
                const next = new Set(prev);
                next.add(taskId);
                return next;
              })
            }
            onCriteriaChange={(taskId, idxs) =>
              setSpeakingCriteria((prev) => ({ ...prev, [taskId]: idxs }))
            }
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          href="#/mocks"
          className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Volver a Simulacros</span>
        </a>
        <a
          href={`#/day/${day.dayNumber}`}
          className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-brand hover:text-brand-hover"
        >
          <span>Ir al Día {day.dayNumber}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>

      {completedAttempt ? (
        <section className="ocean-feature-band rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line/65 pb-5">
            <div>
              <p className="text-xs font-semibold text-brand tabular-nums">
                Reporte Estimado iTEP · Tiempo:{" "}
                {formatSecondsMmSs(completedAttempt.totalElapsedSeconds)}
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Puntaje estimado: {completedAttempt.estimatedItepScore.toFixed(1)} / 6.0
              </h1>
              <p className="mt-1.5 text-sm text-ink-muted">
                {completedAttempt.estimatedItepScore >= 3.5
                  ? "¡Superaste la meta de nivel B2 (3.5)! Revisa las explicaciones abajo para afianzar tu puntaje."
                  : `Nivel estimado actual: ${completedAttempt.estimatedCefr}. Revisa tus respuestas abajo para detectar dónde mejorar.`}
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-2xl bg-card px-5 py-3.5 shadow-xs">
              <Award className="h-6 w-6 text-brand" aria-hidden="true" />
              <div>
                <span className="block text-[11px] text-ink-muted">Nivel estimado</span>
                <span className="text-lg font-bold text-ink">
                  {completedAttempt.estimatedCefr}{" "}
                  {completedAttempt.estimatedItepScore >= 3.5 ? "(Meta B2)" : ""}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {ITEP_SKILLS_META.map((sk) => {
              const score = completedAttempt.sectionScores[sk.skill];
              return (
                <div key={sk.skill} className="rounded-2xl bg-card/85 p-3.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-ink">
                    <span>{sk.label}</span>
                    <span className="font-mono tabular-nums">{score.toFixed(1)}</span>
                  </div>
                  <progress
                    value={score}
                    max={6}
                    aria-label={`Puntaje en ${sk.label}`}
                    className="mt-2 h-1.5 w-full"
                  />
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="space-y-5">
        <div>
          <h2 className="text-base font-bold text-ink">
            Revisión de respuestas, explicaciones y transcripciones
          </h2>

          <div
            role="tablist"
            aria-label="Secciones de revisión post-examen"
            className="mt-3 flex overflow-x-auto border-b border-line/70"
          >
            {ITEP_SKILLS_META.map((sk) => {
              const selected = reviewSkill === sk.skill;
              return (
                <button
                  key={sk.skill}
                  id={`${reviewTabBaseId}-${sk.skill}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setReviewSkill(sk.skill)}
                  className={cn(
                    "inline-flex min-h-11 shrink-0 items-center px-4 py-2 text-sm font-medium transition-colors",
                    selected ? "font-semibold text-brand" : "text-ink-muted hover:text-ink",
                  )}
                >
                  {sk.label}
                </button>
              );
            })}
          </div>
        </div>

        <div role="tabpanel" aria-labelledby={`${reviewTabBaseId}-${reviewSkill}`}>
          {reviewSkill === "grammar" ? (
            <GrammarRunner
              section={day.sections.grammar}
              mode="mock_review"
              externalAnswers={grammarAnswers}
            />
          ) : null}
          {reviewSkill === "listening" ? (
            <ListeningRunner
              section={day.sections.listening}
              mode="mock_review"
              externalAnswers={listeningAnswers}
            />
          ) : null}
          {reviewSkill === "reading" ? (
            <ReadingRunner
              section={day.sections.reading}
              mode="mock_review"
              externalAnswers={readingAnswers}
            />
          ) : null}
          {reviewSkill === "writing" ? (
            <WritingRunner
              section={day.sections.writing}
              mode="mock_review"
              externalTexts={writingTexts}
              onOpenSettings={onOpenSettings}
            />
          ) : null}
          {reviewSkill === "speaking" ? (
            <SpeakingRunner section={day.sections.speaking} mode="mock_review" />
          ) : null}
        </div>
      </section>
    </div>
  );
}

const days = curriculumRegistry.roadmapDays;

export function MockExamPage({ activeMockExamId, onOpenSettings }: MockExamPageProps) {
  const { progress } = useProgress();

  const activeSpec = useMemo(
    () => OFFICIAL_MOCK_SPECS.find((item) => item.id === activeMockExamId),
    [activeMockExamId],
  );

  const activeDay = useMemo(
    () => (activeSpec ? days.find((d) => d.dayNumber === activeSpec.dayNumber) : undefined),
    [activeSpec],
  );

  if (activeSpec && activeDay) {
    return (
      <MockExamRunnerSession
        key={activeSpec.id}
        mockExamId={activeSpec.id}
        day={activeDay}
        labelEs={activeSpec.labelEs}
        onOpenSettings={onOpenSettings}
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand">
          Escala 0.0 – 6.0 · Meta B2 desde 3.5
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Simulacros de 80 minutos
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Practica las 5 secciones de corrido con los mismos tiempos del examen real: audio de una
          sola escucha y escritura sin autocorrector.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        {OFFICIAL_MOCK_SPECS.map((spec) => {
          const attemptsForMock = progress.mockAttempts.filter((a) => a.mockExamId === spec.id);
          const bestScore =
            attemptsForMock.length > 0
              ? Math.max(...attemptsForMock.map((a) => a.estimatedItepScore))
              : null;

          return (
            <article
              key={spec.id}
              className="ocean-card-interactive flex flex-col justify-between rounded-3xl p-6 sm:p-7"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-brand">
                    Día {spec.dayNumber} · 80 min
                  </span>
                  {bestScore !== null ? (
                    <Badge
                      variant={bestScore >= 3.5 ? "success" : "warning"}
                      className="tabular-nums"
                    >
                      Mejor puntaje: {bestScore.toFixed(1)} / 6.0
                    </Badge>
                  ) : (
                    <Badge variant="neutral">Pendiente</Badge>
                  )}
                </div>

                <h2 className="mt-3 text-lg font-semibold text-ink">{spec.labelEs}</h2>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">{spec.descriptionEs}</p>

                <p className="mt-4 text-[11px] font-medium text-ink-muted tabular-nums">
                  Grammar 10m · Listening 20m · Reading 20m · Writing 25m · Speaking 5m
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
                <a
                  href={`#/mock/${spec.id}`}
                  className="ocean-primary-btn inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
                >
                  <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Iniciar Simulacro (80 min)</span>
                </a>
                <a
                  href={`#/day/${spec.dayNumber}`}
                  className="inline-flex min-h-11 items-center rounded-full px-3.5 py-2.5 text-xs font-medium text-ink-muted transition-colors hover:text-brand"
                >
                  Ver Día {spec.dayNumber}
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-ink">
          Historial de simulacros ({progress.mockAttempts.length})
        </h2>

        {progress.mockAttempts.length === 0 ? (
          <p className="text-xs text-ink-muted">
            Todavía no has completado ningún simulacro. Aquí aparecerán tus resultados.
          </p>
        ) : (
          <div className="ocean-card overflow-hidden rounded-3xl divide-y divide-line/55">
            {[...progress.mockAttempts].reverse().map((attempt) => {
              const spec = OFFICIAL_MOCK_SPECS.find((s) => s.id === attempt.mockExamId);
              const formattedDate = new Date(attempt.completedAtIso).toLocaleString("es-ES", {
                dateStyle: "medium",
                timeStyle: "short",
              });

              return (
                <div
                  key={`${attempt.mockExamId}-${attempt.completedAtIso}`}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-muted/35"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {spec?.labelEs ?? attempt.mockExamId}
                      </span>
                      <Badge
                        variant={attempt.estimatedItepScore >= 3.5 ? "success" : "warning"}
                        className="tabular-nums"
                      >
                        {attempt.estimatedItepScore.toFixed(1)} / 6.0 · {attempt.estimatedCefr}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                      {formattedDate} · {formatSecondsMmSs(attempt.totalElapsedSeconds)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-ink-muted tabular-nums">
                    <span>G {attempt.sectionScores.grammar.toFixed(1)}</span>
                    <span>L {attempt.sectionScores.listening.toFixed(1)}</span>
                    <span>R {attempt.sectionScores.reading.toFixed(1)}</span>
                    <span>W {attempt.sectionScores.writing.toFixed(1)}</span>
                    <span>S {attempt.sectionScores.speaking.toFixed(1)}</span>
                    {attempt.estimatedItepScore >= 3.5 ? (
                      <CheckCircle2 className="h-4 w-4 text-ok-fg" aria-hidden="true" />
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
