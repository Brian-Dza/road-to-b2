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

function getTabLabel(tab: DayStudyTab): string {
  if (tab === "vocabulary") {
    return "Vocabulario";
  }
  return ITEP_SKILLS_META.find((m) => m.skill === tab)?.label ?? tab;
}

export function DayStudyPage({ dayNumber, onOpenSettings }: DayStudyPageProps) {
  const baseTabId = useId();
  const daySwitcherId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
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
  const completedSkillsCount = ITEP_SKILLS_META.filter(
    (meta) => getSectionStatus(day.dayNumber, meta.skill) === "mastered",
  ).length;

  const activeTabIndex = DAY_TAB_ORDER.indexOf(activeTab);
  const prevTab = activeTabIndex > 0 ? DAY_TAB_ORDER[activeTabIndex - 1] : undefined;
  const nextTab =
    activeTabIndex >= 0 && activeTabIndex < DAY_TAB_ORDER.length - 1
      ? DAY_TAB_ORDER[activeTabIndex + 1]
      : undefined;

  const jumpToTab = (target: DayStudyTab, scrollUp = false) => {
    setActiveTab(target);
    if (scrollUp) {
      window.requestAnimationFrame(() => {
        panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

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
    const nextTabTarget = DAY_TAB_ORDER[nextIndex];
    if (nextTabTarget) {
      setActiveTab(nextTabTarget);
      tabButtonRefs.current[nextTabTarget]?.focus();
    }
  };

  const activeSkillStatus =
    activeTab !== "vocabulary" ? getSectionStatus(day.dayNumber, activeTab) : null;

  return (
    <div className="space-y-6">
      {/* Navegación superior limpia y agrupada */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="#/dashboard"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-xs font-medium text-ink-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Volver al plan</span>
        </a>

        <div className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-full bg-muted/65 p-1">
          {day.dayNumber > 1 ? (
            <a
              href={`#/day/${day.dayNumber - 1}`}
              aria-label={`Ir al Día ${day.dayNumber - 1}`}
              className="inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-card hover:text-ink hover:shadow-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Día {day.dayNumber - 1}</span>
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
              className="min-h-8 max-w-56 cursor-pointer rounded-full bg-card px-3.5 py-1 text-xs font-semibold tabular-nums text-ink shadow-xs transition-colors focus:outline-none sm:max-w-72"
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
              className="inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-card hover:text-ink hover:shadow-xs"
            >
              <span className="hidden sm:inline">Día {day.dayNumber + 1}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>

      {/* Cabecera abierta del día */}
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

            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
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
              <p className="text-sm font-semibold text-ink">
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
      </header>

      {/* Barra fija esmerilada de las 5 áreas + Vocabulario */}
      <div className="ocean-subnav-glass sticky top-[61px] z-20 -mx-4 border-b border-line/60 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Secciones de práctica del día"
            onKeyDown={handleTabKeyDown}
            className="subtle-scrollbar flex snap-x snap-proximity items-center overflow-x-auto"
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
                  onClick={() => jumpToTab(meta.skill)}
                  className={cn(
                    "inline-flex min-h-12 shrink-0 snap-start items-center gap-2 px-4 py-2.5 text-sm transition-colors",
                    isSelected
                      ? "font-semibold text-brand"
                      : "font-medium text-ink-muted hover:text-ink",
                  )}
                >
                  <StatusIcon
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      secStatus === "mastered"
                        ? "text-ok-fg"
                        : secStatus === "in_review"
                          ? "text-warn-fg"
                          : "text-ink-muted/55",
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
              onClick={() => jumpToTab("vocabulary")}
              className={cn(
                "inline-flex min-h-12 shrink-0 snap-start items-center gap-2 px-4 py-2.5 text-sm transition-colors",
                activeTab === "vocabulary"
                  ? "font-semibold text-brand"
                  : "font-medium text-ink-muted hover:text-ink",
              )}
            >
              <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Vocabulario</span>
              <span className="text-xs font-normal tabular-nums text-ink-muted">
                {dayVocabSummary.mastered}/{dayVocabSummary.total}
              </span>
            </button>
          </div>

          <span className="hidden shrink-0 text-xs font-medium text-ink-muted tabular-nums lg:inline-flex">
            {completedSkillsCount} / 5 listas
          </span>
        </div>
      </div>

      {/* Panel de la pestaña activa */}
      <div
        ref={panelRef}
        id="day-study-panel"
        role="tabpanel"
        aria-labelledby={`${baseTabId}-tab-${activeTab}`}
        className="space-y-6 pt-2"
      >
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
                <h2 className="text-base font-semibold text-ink">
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

        {/* Navegación fluida al final de cada sección */}
        <nav
          aria-label="Continuar entre secciones"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-line/65 pt-5"
        >
          <div>
            {prevTab ? (
              <button
                type="button"
                onClick={() => jumpToTab(prevTab, true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-muted/70 px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-brand-soft hover:text-brand"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Anterior: {getTabLabel(prevTab)}</span>
              </button>
            ) : null}
          </div>

          {activeTab !== "vocabulary" && activeSkillStatus !== null ? (
            <button
              type="button"
              onClick={() =>
                setSectionStatus(
                  day.dayNumber,
                  activeTab,
                  activeSkillStatus === "mastered" ? "in_review" : "mastered",
                )
              }
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors",
                activeSkillStatus === "mastered"
                  ? "bg-ok-bg text-ok-fg hover:brightness-95"
                  : "bg-brand-soft text-brand hover:bg-brand hover:text-on-brand",
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {activeSkillStatus === "mastered"
                  ? `${getTabLabel(activeTab)} dominada`
                  : `Marcar ${getTabLabel(activeTab)} como dominada`}
              </span>
            </button>
          ) : null}

          <div>
            {nextTab ? (
              <button
                type="button"
                onClick={() => jumpToTab(nextTab, true)}
                className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold"
              >
                <span>Siguiente: {getTabLabel(nextTab)}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            ) : day.dayNumber < 15 ? (
              <a
                href={`#/day/${day.dayNumber + 1}`}
                className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold"
              >
                <span>Continuar al Día {day.dayNumber + 1}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </nav>
      </div>

      {/* Cierre del día */}
      <section className="ocean-card mt-4 rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <h2 className="text-base font-semibold text-ink">Al terminar el Día {day.dayNumber}</h2>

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
