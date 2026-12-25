import { ArrowLeft, ArrowRight, BookMarked, CheckCircle2, ChevronRight, Timer } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { GrammarRunner } from "@/components/runners/GrammarRunner.tsx";
import { ListeningRunner } from "@/components/runners/ListeningRunner.tsx";
import { ReadingRunner } from "@/components/runners/ReadingRunner.tsx";
import { SpeakingRunner } from "@/components/runners/SpeakingRunner.tsx";
import { WritingRunner } from "@/components/runners/WritingRunner.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import {
  ITEP_SKILLS_META,
  STUDY_STATUS_META,
  StatusSegmentedControl,
} from "@/components/ui/status-control.tsx";
import { DayVocabularyPanel } from "@/components/vocabulary/DayVocabularyPanel.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
import { getFriendlyDayMeta } from "@/lib/friendly-labels.ts";
import { getVocabularyItemStatus } from "@/lib/srs.ts";
import { cn } from "@/lib/utils.ts";
import type { ItepSkill } from "@/schemas/curriculum.schema.ts";

export interface DayStudyPageProps {
  readonly dayNumber: number;
  readonly onOpenSettings: () => void;
}

type DayStudyTab = ItepSkill | "vocabulary";

const DAY_TAB_ORDER: readonly DayStudyTab[] = [
  "grammar",
  "listening",
  "reading",
  "writing",
  "speaking",
  "vocabulary",
];

export function DayStudyPage({ dayNumber, onOpenSettings }: DayStudyPageProps) {
  const baseTabId = useId();
  const daySwitcherId = useId();
  const tabButtonRefs = useRef<Record<DayStudyTab, HTMLButtonElement | null>>({
    grammar: null,
    listening: null,
    reading: null,
    writing: null,
    speaking: null,
    vocabulary: null,
  });

  const {
    progress,
    getDayStatus,
    setDayStatus,
    getSectionStatus,
    setSectionStatus,
    getVocabularySrsRecord,
  } = useProgress();

  const days = curriculumRegistry.roadmapDays;
  const day = days.find((d) => d.dayNumber === dayNumber) ?? days[0];

  const [activeTab, setActiveTab] = useState<DayStudyTab>("grammar");
  const [checkedDailyItems, setCheckedDailyItems] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const btn = tabButtonRefs.current[activeTab];
    btn?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeTab]);

  const dayVocabSummary = useMemo(() => {
    const targetDayNum = day?.dayNumber ?? 1;
    const curatedForDay = curriculumRegistry.coreVocabulary.filter((item) =>
      item.linkedDayNumbers.includes(targetDayNum),
    );
    const customForDay = progress.vocabulary.customItems.filter((item) =>
      item.linkedDayNumbers.includes(targetDayNum),
    );
    const allForDay = [...curatedForDay, ...customForDay];
    let mastered = 0;
    for (const item of allForDay) {
      if (getVocabularyItemStatus(getVocabularySrsRecord(item.id)) === "mastered") {
        mastered += 1;
      }
    }
    return {
      mastered,
      total: allForDay.length,
    };
  }, [day?.dayNumber, getVocabularySrsRecord, progress.vocabulary.customItems]);

  if (!day) {
    return null;
  }

  const dayStatus = getDayStatus(day.dayNumber);
  const friendlyDay = getFriendlyDayMeta(day.dayNumber, day.title, day.subtitleEs);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = DAY_TAB_ORDER.indexOf(activeTab);
    if (currentIndex === -1) {
      return;
    }

    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % DAY_TAB_ORDER.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + DAY_TAB_ORDER.length) % DAY_TAB_ORDER.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = DAY_TAB_ORDER.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextTab = DAY_TAB_ORDER[nextIndex];
    if (nextTab) {
      setActiveTab(nextTab);
      tabButtonRefs.current[nextTab]?.focus();
    }
  };

  return (
    <div className="space-y-8">
      {/* Navegación ligera superior (sin caja pesada) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="#/dashboard"
          className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Volver al plan</span>
        </a>

        <div className="flex flex-wrap items-center gap-2">
          {day.dayNumber > 1 ? (
            <a
              href={`#/day/${day.dayNumber - 1}`}
              aria-label={`Ir al Día ${day.dayNumber - 1}`}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-muted/75 px-3 py-1 text-xs font-medium text-ink transition-colors hover:bg-brand-soft hover:text-brand"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Día {day.dayNumber - 1}</span>
            </a>
          ) : null}

          <div className="inline-flex items-center">
            <label htmlFor={daySwitcherId} className="visually-hidden">
              Cambiar de día del plan
            </label>
            <select
              id={daySwitcherId}
              value={day.dayNumber}
              onChange={(e) => {
                const nextDay = Number.parseInt(e.target.value, 10);
                if (Number.isInteger(nextDay) && nextDay >= 1 && nextDay <= 15) {
                  window.location.hash = `#/day/${nextDay}`;
                }
              }}
              className="min-h-9 max-w-64 cursor-pointer rounded-full border border-line bg-card px-3.5 py-1 text-xs font-medium tabular-nums text-ink transition-colors hover:border-line-strong focus:border-brand"
            >
              {days.map((d) => {
                const f = getFriendlyDayMeta(d.dayNumber, d.title, d.subtitleEs);
                return (
                  <option key={d.dayNumber} value={d.dayNumber}>
                    Día {d.dayNumber} · {f.titleEs}
                  </option>
                );
              })}
            </select>
          </div>

          {day.dayNumber < 15 ? (
            <a
              href={`#/day/${day.dayNumber + 1}`}
              aria-label={`Ir al Día ${day.dayNumber + 1}`}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-muted/75 px-3 py-1 text-xs font-medium text-ink transition-colors hover:bg-brand-soft hover:text-brand"
            >
              <span>Día {day.dayNumber + 1}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>

      {/* Cabecera abierta y serena del día */}
      <header className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span className="font-semibold text-brand">
                Día {day.dayNumber} de 15 · Etapa {day.sprintNumber}
              </span>
              <span className="tabular-nums">· {day.estimatedMinutes} min</span>
              {day.isMockExamDay ? <Badge variant="warning">Simulacro 80 min</Badge> : null}
            </div>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Día {day.dayNumber}: {friendlyDay.titleEs}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{friendlyDay.summaryEs}</p>

            <details className="group mt-3">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-brand hover:text-brand-hover">
                <ChevronRight
                  className="h-3.5 w-3.5 transition-transform group-open:rotate-90"
                  aria-hidden="true"
                />
                <span>Ver detalle de lo que practicarás hoy</span>
              </summary>
              <p className="mt-2 max-w-[65ch] rounded-2xl bg-muted/55 p-4 text-xs leading-relaxed text-ink-muted">
                {day.b2FocusSummaryEs}
              </p>
            </details>
          </div>

          <StatusSegmentedControl
            value={dayStatus}
            onChange={(next) => setDayStatus(day.dayNumber, next)}
            groupLabel={`Estado de dominio del Día ${day.dayNumber}`}
          />
        </div>

        {day.isMockExamDay && day.mockExamId ? (
          <div className="ocean-feature-band flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
            <div>
              <p className="text-sm font-bold text-ink">
                Simulacro completo disponible (80 minutos)
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Realiza las 5 partes de corrido para conocer tu puntaje estimado sobre 6.0.
              </p>
            </div>
            <a
              href={`#/mock/${day.mockExamId}`}
              className="ocean-primary-btn inline-flex min-h-10 items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold"
            >
              <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Abrir simulacro</span>
            </a>
          </div>
        ) : null}

        {/* Pestañas limpias de las 5 áreas + Vocabulario */}
        <div
          role="tablist"
          aria-label="Secciones de práctica del día"
          onKeyDown={handleTabKeyDown}
          className="flex snap-x snap-proximity overflow-x-auto border-b border-line/70"
        >
          {ITEP_SKILLS_META.map((meta) => {
            const isSelected = activeTab === meta.skill;
            const secStatus = getSectionStatus(day.dayNumber, meta.skill);
            const secStatusMeta = STUDY_STATUS_META[secStatus];
            const StatusIcon = secStatusMeta.Icon;
            const tabId = `${baseTabId}-tab-${meta.skill}`;

            return (
              <button
                key={meta.skill}
                ref={(el) => {
                  tabButtonRefs.current[meta.skill] = el;
                }}
                id={tabId}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(meta.skill)}
                className={cn(
                  "inline-flex min-h-12 shrink-0 snap-start items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors",
                  isSelected ? "font-semibold text-brand" : "text-ink-muted hover:text-ink",
                )}
              >
                <StatusIcon
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    secStatus === "mastered"
                      ? "text-ok-fg"
                      : secStatus === "in_review"
                        ? "text-warn-fg"
                        : "text-ink-muted/60",
                  )}
                  aria-hidden="true"
                />
                <span>{meta.label}</span>
                <span className="visually-hidden">({secStatusMeta.labelEs})</span>
              </button>
            );
          })}

          <button
            ref={(el) => {
              tabButtonRefs.current.vocabulary = el;
            }}
            id={`${baseTabId}-tab-vocabulary`}
            type="button"
            role="tab"
            aria-selected={activeTab === "vocabulary"}
            tabIndex={activeTab === "vocabulary" ? 0 : -1}
            onClick={() => setActiveTab("vocabulary")}
            className={cn(
              "-mb-px inline-flex min-h-12 shrink-0 snap-start items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === "vocabulary"
                ? "border-brand font-semibold text-brand"
                : "border-transparent text-ink-muted hover:text-ink",
            )}
          >
            <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Vocabulario</span>
            <span className="text-xs font-normal tabular-nums text-ink-muted">
              {dayVocabSummary.mastered}/{dayVocabSummary.total}
            </span>
          </button>
        </div>
      </header>

      {/* Panel de la pestaña activa */}
      <div role="tabpanel" aria-labelledby={`${baseTabId}-tab-${activeTab}`} className="space-y-6">
        {activeTab === "vocabulary" ? (
          <DayVocabularyPanel
            key={`${day.dayNumber}-vocabulary`}
            day={day}
            onOpenSettings={onOpenSettings}
          />
        ) : (
          <>
            {/* Barra ligera de estado de la sección activa */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-ink">
                  {activeTab === "grammar"
                    ? "Gramática · Completar y detectar errores"
                    : activeTab === "listening"
                      ? "Comprensión auditiva · Una sola escucha"
                      : activeTab === "reading"
                        ? "Lectura académica · Dos pasajes"
                        : activeTab === "writing"
                          ? "Escritura · Sin autocorrector"
                          : "Expresión oral · Grabación guiada"}
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                  {day.sections[activeTab].estimatedMinutes} min estimados
                </p>
              </div>

              <StatusSegmentedControl
                value={getSectionStatus(day.dayNumber, activeTab)}
                onChange={(next) => setSectionStatus(day.dayNumber, activeTab, next)}
                groupLabel={`Estado de dominio en ${activeTab} del Día ${day.dayNumber}`}
              />
            </div>

            {activeTab === "grammar" ? (
              <GrammarRunner
                key={`${day.dayNumber}-grammar`}
                section={day.sections.grammar}
                mode="study"
              />
            ) : null}

            {activeTab === "listening" ? (
              <ListeningRunner
                key={`${day.dayNumber}-listening`}
                section={day.sections.listening}
                mode="study"
              />
            ) : null}

            {activeTab === "reading" ? (
              <ReadingRunner
                key={`${day.dayNumber}-reading`}
                section={day.sections.reading}
                mode="study"
              />
            ) : null}

            {activeTab === "writing" ? (
              <WritingRunner
                key={`${day.dayNumber}-writing`}
                section={day.sections.writing}
                mode="study"
                onOpenSettings={onOpenSettings}
              />
            ) : null}

            {activeTab === "speaking" ? (
              <SpeakingRunner
                key={`${day.dayNumber}-speaking`}
                section={day.sections.speaking}
                mode="study"
              />
            ) : null}
          </>
        )}
      </div>

      {/* Cierre del día */}
      <section className="ocean-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <h2 className="text-base font-bold text-ink">Al terminar el Día {day.dayNumber}</h2>

          <button
            type="button"
            onClick={() => setDayStatus(day.dayNumber, "mastered")}
            className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Marcar Día {day.dayNumber} como dominado</span>
          </button>
        </div>

        <div className="space-y-2.5 border-t border-line/60 pt-4">
          {day.dailyChecklistEs.map((itemText, idx) => {
            const checkKey = `${day.dayNumber}-chk-${idx}`;
            const isChecked = Boolean(checkedDailyItems[checkKey]);
            return (
              <div key={checkKey} className="flex items-start gap-2.5">
                <input
                  id={checkKey}
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) =>
                    setCheckedDailyItems((prev) => ({
                      ...prev,
                      [checkKey]: e.target.checked,
                    }))
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong"
                />
                <label
                  htmlFor={checkKey}
                  className={cn(
                    "cursor-pointer text-xs leading-relaxed sm:text-sm",
                    isChecked ? "text-ink-muted line-through" : "text-ink",
                  )}
                >
                  {itemText}
                </label>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
