import { CheckCircle2, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { StatusBadge } from "@/components/ui/status-control.tsx";
import { VocabularyAudioButton } from "@/components/vocabulary/VocabularyAudioButton.tsx";
import {
  PART_OF_SPEECH_LABELS_ES,
  VocabularyFlashcardDeck,
} from "@/components/vocabulary/VocabularyFlashcardDeck.tsx";
import { VocabularyFormDialog } from "@/components/vocabulary/VocabularyFormDialog.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
import { formatDueRelativeEs, getVocabularyItemStatus, isVocabularyRecordDue } from "@/lib/srs.ts";
import { cn } from "@/lib/utils.ts";
import type { StudyStatus } from "@/schemas/curriculum.schema.ts";
import {
  type CustomVocabularyItem,
  type VocabCefrLevel,
  VocabCefrLevelSchema,
  type VocabularyItem,
} from "@/schemas/vocabulary.schema.ts";

type VocabularyHubTab = "srs_session" | "bank_explorer";
type DeckScopePreset = "due_today" | "all" | "custom_only" | "by_cefr" | "by_day";

const HUB_TABS: readonly {
  readonly id: VocabularyHubTab;
  readonly labelEs: string;
}[] = [
  { id: "srs_session", labelEs: "Tarjetas de repaso" },
  { id: "bank_explorer", labelEs: "Explorar banco" },
];

const ALL_DAYS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

export interface VocabularyPageProps {
  readonly initialDayFilter?: number;
  readonly onOpenSettings: () => void;
}

export function VocabularyPage({ initialDayFilter, onOpenSettings }: VocabularyPageProps) {
  const baseTabId = useId();
  const searchInputId = useId();
  const cefrFilterId = useId();
  const statusFilterId = useId();
  const originFilterId = useId();
  const dayFilterId = useId();
  const deckPresetId = useId();
  const deckCefrId = useId();
  const deckDayId = useId();

  const formDialogRef = useRef<HTMLDialogElement | null>(null);
  const tabButtonRefs = useRef<Record<VocabularyHubTab, HTMLButtonElement | null>>({
    srs_session: null,
    bank_explorer: null,
  });

  const {
    progress,
    getVocabularySrsRecord,
    recordVocabularySrsReview,
    deleteCustomVocabularyItem,
  } = useProgress();

  const [activeTab, setActiveTab] = useState<VocabularyHubTab>("srs_session");
  const [editingItem, setEditingItem] = useState<CustomVocabularyItem | null>(null);

  const [deckPreset, setDeckPreset] = useState<DeckScopePreset>(() =>
    initialDayFilter ? "by_day" : "due_today",
  );
  const [deckCefr, setDeckCefr] = useState<VocabCefrLevel>("B2");
  const [deckDay, setDeckDay] = useState<number>(() => initialDayFilter ?? 1);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [cefrFilter, setCefrFilter] = useState<"ALL" | VocabCefrLevel>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | StudyStatus>("ALL");
  const [originFilter, setOriginFilter] = useState<"ALL" | "curated" | "custom">("ALL");
  const [dayFilter, setDayFilter] = useState<number>(initialDayFilter ?? 0);

  useEffect(() => {
    if (initialDayFilter && initialDayFilter >= 1 && initialDayFilter <= 15) {
      setDeckPreset("by_day");
      setDeckDay(initialDayFilter);
      setDayFilter(initialDayFilter);
    }
  }, [initialDayFilter]);

  useEffect(() => {
    tabButtonRefs.current[activeTab]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [activeTab]);

  const allVocabularyItems = useMemo<readonly VocabularyItem[]>(() => {
    return [...progress.vocabulary.customItems, ...curriculumRegistry.coreVocabulary];
  }, [progress.vocabulary.customItems]);

  const metrics = useMemo(() => {
    let dueCount = 0;
    let inReviewCount = 0;
    let masteredCount = 0;
    const nowMs = Date.now();

    for (const item of allVocabularyItems) {
      const rec = getVocabularySrsRecord(item.id);
      const st = getVocabularyItemStatus(rec);
      if (st === "mastered") {
        masteredCount += 1;
      } else if (st === "in_review") {
        inReviewCount += 1;
      }
      if (isVocabularyRecordDue(rec, nowMs)) {
        dueCount += 1;
      }
    }

    return {
      totalCount: allVocabularyItems.length,
      customCount: progress.vocabulary.customItems.length,
      dueCount,
      inReviewCount,
      masteredCount,
    };
  }, [allVocabularyItems, getVocabularySrsRecord, progress.vocabulary.customItems.length]);

  const sessionDeckItems = useMemo<readonly VocabularyItem[]>(() => {
    switch (deckPreset) {
      case "due_today": {
        const due = allVocabularyItems.filter((item) =>
          isVocabularyRecordDue(getVocabularySrsRecord(item.id)),
        );
        return due.length > 0 ? due : allVocabularyItems;
      }
      case "all":
        return allVocabularyItems;
      case "custom_only":
        return allVocabularyItems.filter((item) => item.source === "custom");
      case "by_cefr":
        return allVocabularyItems.filter((item) => item.cefrLevel === deckCefr);
      case "by_day":
        return allVocabularyItems.filter((item) => item.linkedDayNumbers.includes(deckDay));
    }
  }, [allVocabularyItems, deckCefr, deckDay, deckPreset, getVocabularySrsRecord]);

  const filteredExplorerItems = useMemo<readonly VocabularyItem[]>(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return allVocabularyItems.filter((item) => {
      if (cefrFilter !== "ALL" && item.cefrLevel !== cefrFilter) {
        return false;
      }
      if (originFilter !== "ALL" && item.source !== originFilter) {
        return false;
      }
      if (dayFilter > 0 && !item.linkedDayNumbers.includes(dayFilter)) {
        return false;
      }
      if (statusFilter !== "ALL") {
        const st = getVocabularyItemStatus(getVocabularySrsRecord(item.id));
        if (st !== statusFilter) {
          return false;
        }
      }
      if (normalizedQuery.length > 0) {
        const haystack = [item.term, item.meaningEs, item.exampleEn, ...item.collocations]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) {
          return false;
        }
      }
      return true;
    });
  }, [
    allVocabularyItems,
    cefrFilter,
    dayFilter,
    getVocabularySrsRecord,
    originFilter,
    searchQuery,
    statusFilter,
  ]);

  const handleOpenCreate = useCallback(() => {
    setEditingItem(null);
    const dialogEl = formDialogRef.current;
    if (dialogEl && !dialogEl.open) {
      dialogEl.showModal();
    }
  }, []);

  const handleOpenEdit = useCallback((item: CustomVocabularyItem) => {
    setEditingItem(item);
    const dialogEl = formDialogRef.current;
    if (dialogEl && !dialogEl.open) {
      dialogEl.showModal();
    }
  }, []);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = HUB_TABS.findIndex((t) => t.id === activeTab);
    if (currentIndex === -1) {
      return;
    }

    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % HUB_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + HUB_TABS.length) % HUB_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = HUB_TABS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const targetTab = HUB_TABS[nextIndex];
    if (targetTab) {
      setActiveTab(targetTab.id);
      tabButtonRefs.current[targetTab.id]?.focus();
    }
  };

  const deckScopeKey = `${deckPreset}-${deckCefr}-${deckDay}`;
  const selectClass =
    "min-h-10 rounded-full bg-muted/65 px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-muted focus:bg-card focus:outline-none";

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Cabecera abierta sin saturación de cajas */}
      <header className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand">
              Niveles A1 a C2
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Vocabulario
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              Practica palabras útiles con pronunciación en inglés y añade las tuyas propias.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Agregar palabra</span>
          </button>
        </div>

        {/* Resumen limpio en una sola barra */}
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-xs text-ink-muted tabular-nums">
          <span>
            <strong className="text-sm text-ink">{metrics.totalCount}</strong> tarjetas (60 base ·{" "}
            {metrics.customCount} propias)
          </span>
          <span>
            <strong className="text-sm text-brand">{metrics.dueCount}</strong> para hoy
          </span>
          <span>
            <strong className="text-sm text-ink">{metrics.inReviewCount}</strong> en repaso
          </span>
          <span>
            <strong className="text-sm text-ok-fg">
              {metrics.masteredCount} / {metrics.totalCount}
            </strong>{" "}
            dominadas
          </span>
        </div>

        {/* Pestañas limpias */}
        <div
          role="tablist"
          aria-label="Modos de Vocabulario"
          onKeyDown={handleTabKeyDown}
          className="flex overflow-x-auto border-b border-line/70"
        >
          {HUB_TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            const tabDomId = `${baseTabId}-tab-${tab.id}`;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabButtonRefs.current[tab.id] = el;
                }}
                id={tabDomId}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors",
                  isSelected ? "font-semibold text-brand" : "text-ink-muted hover:text-ink",
                )}
              >
                <span>{tab.labelEs}</span>
                {tab.id === "bank_explorer" ? (
                  <span className="text-xs font-normal text-ink-muted tabular-nums">
                    ({allVocabularyItems.length})
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </header>

      {/* Panel activo */}
      <div role="tabpanel" aria-labelledby={`${baseTabId}-tab-${activeTab}`} className="space-y-6">
        {activeTab === "srs_session" ? (
          <div className="mx-auto max-w-2xl space-y-5">
            {/* Barra ligera de alcance sin caja envolvente */}
            <div className="flex flex-wrap items-center gap-2.5">
              <label htmlFor={deckPresetId} className="visually-hidden">
                Qué tarjetas practicar
              </label>
              <select
                id={deckPresetId}
                value={deckPreset}
                onChange={(e) => setDeckPreset(e.target.value as DeckScopePreset)}
                className={cn(selectClass, "flex-1 min-w-48")}
              >
                <option value="due_today">Recomendadas para hoy</option>
                <option value="all">Todas las tarjetas (A1–C2)</option>
                <option value="by_day">Por día del plan (Días 1–15)</option>
                <option value="by_cefr">Por nivel (A1 a C2)</option>
                <option value="custom_only">Mis palabras ({metrics.customCount})</option>
              </select>

              {deckPreset === "by_cefr" ? (
                <>
                  <label htmlFor={deckCefrId} className="visually-hidden">
                    Nivel
                  </label>
                  <select
                    id={deckCefrId}
                    value={deckCefr}
                    onChange={(e) => setDeckCefr(VocabCefrLevelSchema.parse(e.target.value))}
                    className={selectClass}
                  >
                    {VocabCefrLevelSchema.options.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Nivel {lvl}
                      </option>
                    ))}
                  </select>
                </>
              ) : null}

              {deckPreset === "by_day" ? (
                <>
                  <label htmlFor={deckDayId} className="visually-hidden">
                    Día del plan
                  </label>
                  <select
                    id={deckDayId}
                    value={deckDay}
                    onChange={(e) => setDeckDay(Number.parseInt(e.target.value, 10))}
                    className={cn(selectClass, "tabular-nums")}
                  >
                    {ALL_DAYS.map((dayNum) => (
                      <option key={dayNum} value={dayNum}>
                        Día {dayNum}
                      </option>
                    ))}
                  </select>
                </>
              ) : null}

              <span className="text-xs font-medium text-ink-muted tabular-nums">
                {sessionDeckItems.length} {sessionDeckItems.length === 1 ? "tarjeta" : "tarjetas"}
              </span>
            </div>

            <VocabularyFlashcardDeck
              items={sessionDeckItems}
              deckScopeKey={deckScopeKey}
              emptyMessageEs={
                deckPreset === "custom_only"
                  ? "Todavía no has agregado palabras propias. Crea tu primera tarjeta con el botón de abajo."
                  : "No hay tarjetas para este filtro."
              }
              onOpenAddModal={handleOpenCreate}
            />
          </div>
        ) : (
          <div className="space-y-5">
            <search className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                <div className="relative sm:col-span-2 lg:col-span-1">
                  <label htmlFor={searchInputId} className="visually-hidden">
                    Buscar palabra
                  </label>
                  <Search
                    className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id={searchInputId}
                    type="search"
                    value={searchQuery}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar palabra..."
                    className="min-h-10 w-full rounded-full bg-muted/65 py-1.5 pr-3 pl-9 text-xs text-ink placeholder:text-ink-muted transition-colors hover:bg-muted focus:bg-card focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor={cefrFilterId} className="visually-hidden">
                    Nivel
                  </label>
                  <select
                    id={cefrFilterId}
                    value={cefrFilter}
                    onChange={(e) =>
                      setCefrFilter(
                        e.target.value === "ALL"
                          ? "ALL"
                          : VocabCefrLevelSchema.parse(e.target.value),
                      )
                    }
                    className={cn(selectClass, "w-full")}
                  >
                    <option value="ALL">Todos los niveles</option>
                    {VocabCefrLevelSchema.options.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Nivel {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={statusFilterId} className="visually-hidden">
                    Estado
                  </label>
                  <select
                    id={statusFilterId}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as "ALL" | StudyStatus)}
                    className={cn(selectClass, "w-full")}
                  >
                    <option value="ALL">Todos los estados</option>
                    <option value="pending">Pendiente</option>
                    <option value="in_review">En repaso</option>
                    <option value="mastered">Dominado</option>
                  </select>
                </div>

                <div>
                  <label htmlFor={originFilterId} className="visually-hidden">
                    Origen
                  </label>
                  <select
                    id={originFilterId}
                    value={originFilter}
                    onChange={(e) =>
                      setOriginFilter(e.target.value as "ALL" | "curated" | "custom")
                    }
                    className={cn(selectClass, "w-full")}
                  >
                    <option value="ALL">Todo el banco</option>
                    <option value="curated">Banco base (60)</option>
                    <option value="custom">Mis palabras ({metrics.customCount})</option>
                  </select>
                </div>

                <div>
                  <label htmlFor={dayFilterId} className="visually-hidden">
                    Día del plan
                  </label>
                  <select
                    id={dayFilterId}
                    value={dayFilter}
                    onChange={(e) => setDayFilter(Number.parseInt(e.target.value, 10))}
                    className={cn(selectClass, "w-full tabular-nums")}
                  >
                    <option value={0}>Cualquier día</option>
                    {ALL_DAYS.map((dayNum) => (
                      <option key={dayNum} value={dayNum}>
                        Día {dayNum}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <span className="tabular-nums">
                  Mostrando <strong className="text-ink">{filteredExplorerItems.length}</strong> de{" "}
                  {allVocabularyItems.length} tarjetas.
                </span>

                {searchQuery ||
                cefrFilter !== "ALL" ||
                statusFilter !== "ALL" ||
                originFilter !== "ALL" ||
                dayFilter > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setCefrFilter("ALL");
                      setStatusFilter("ALL");
                      setOriginFilter("ALL");
                      setDayFilter(0);
                    }}
                    className="text-xs font-semibold text-brand hover:text-brand-hover"
                  >
                    Limpiar filtros
                  </button>
                ) : null}
              </div>
            </search>

            {filteredExplorerItems.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-muted">
                Ninguna tarjeta coincide con tu búsqueda.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredExplorerItems.map((item) => {
                  const rec = getVocabularySrsRecord(item.id);
                  const status = getVocabularyItemStatus(rec);

                  return (
                    <article
                      key={item.id}
                      aria-labelledby={`explorer-vocab-${item.id}`}
                      className="ocean-card-interactive flex min-w-0 flex-col justify-between rounded-2xl p-5"
                    >
                      <div className="min-w-0 space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                          <span className="truncate">
                            <strong className="font-semibold text-brand">{item.cefrLevel}</strong> ·{" "}
                            {PART_OF_SPEECH_LABELS_ES[item.partOfSpeech]}
                            {item.source === "custom" ? " · Propia" : ""}
                            {item.linkedDayNumbers.length > 0
                              ? ` · Día ${item.linkedDayNumbers.join(", ")}`
                              : ""}
                          </span>
                          <StatusBadge status={status} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <h2
                              id={`explorer-vocab-${item.id}`}
                              lang="en"
                              className="text-lg font-bold text-ink"
                            >
                              {item.term}
                            </h2>
                            {item.ipa ? (
                              <span lang="en" className="font-mono text-xs text-ink-muted">
                                {item.ipa}
                              </span>
                            ) : null}
                          </div>

                          {item.source === "curated" ? (
                            <VocabularyAudioButton
                              audioUrl={item.audio.audioUrl}
                              term={item.term}
                              compact
                            />
                          ) : null}
                        </div>

                        <p className="text-xs leading-relaxed text-ink">{item.meaningEs}</p>

                        <p
                          lang="en"
                          className="rounded-xl bg-muted/45 px-3.5 py-2.5 text-xs leading-relaxed text-ink"
                        >
                          “{item.exampleEn}”
                        </p>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
                        <span className="text-[11px] text-ink-muted tabular-nums">
                          {formatDueRelativeEs(rec)}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {status !== "mastered" ? (
                            <button
                              type="button"
                              onClick={() => recordVocabularySrsReview(item.id, "easy")}
                              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-ok-bg px-3 py-1 text-[11px] font-semibold text-ok-fg"
                            >
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              <span>Dominada</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => recordVocabularySrsReview(item.id, "again")}
                              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-muted px-3 py-1 text-[11px] font-semibold text-ink"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>Repasar hoy</span>
                            </button>
                          )}

                          {item.source === "custom" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(item)}
                                className="inline-flex min-h-8 items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-brand-soft hover:text-brand"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                                <span>Editar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteCustomVocabularyItem(item.id)}
                                className="inline-flex min-h-8 items-center gap-1 rounded-full bg-err-bg px-2.5 py-1 text-[11px] font-semibold text-err-fg"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                <span>Eliminar</span>
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <VocabularyFormDialog
        dialogRef={formDialogRef}
        editingItem={editingItem}
        defaultDayNumber={dayFilter > 0 ? dayFilter : undefined}
        onOpenSettings={onOpenSettings}
      />
    </div>
  );
}
