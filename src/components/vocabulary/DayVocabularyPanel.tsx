import { ArrowRight, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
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
import type { RoadmapDay } from "@/schemas/curriculum.schema.ts";
import type { CustomVocabularyItem, VocabularyItem } from "@/schemas/vocabulary.schema.ts";

export interface DayVocabularyPanelProps {
  readonly day: RoadmapDay;
  readonly onOpenSettings: () => void;
}

export function DayVocabularyPanel({ day, onOpenSettings }: DayVocabularyPanelProps) {
  const formDialogRef = useRef<HTMLDialogElement | null>(null);
  const { progress, getVocabularySrsRecord, deleteCustomVocabularyItem } = useProgress();

  const [subView, setSubView] = useState<"flashcards" | "list">("flashcards");
  const [editingItem, setEditingItem] = useState<CustomVocabularyItem | null>(null);

  const dayItems = useMemo<readonly VocabularyItem[]>(() => {
    const customForDay = progress.vocabulary.customItems.filter((item) =>
      item.linkedDayNumbers.includes(day.dayNumber),
    );
    const curatedForDay = curriculumRegistry.coreVocabulary.filter((item) =>
      item.linkedDayNumbers.includes(day.dayNumber),
    );
    return [...customForDay, ...curatedForDay];
  }, [day.dayNumber, progress.vocabulary.customItems]);

  const stats = useMemo(() => {
    let mastered = 0;
    let dueNow = 0;
    for (const item of dayItems) {
      const rec = getVocabularySrsRecord(item.id);
      if (getVocabularyItemStatus(rec) === "mastered") {
        mastered += 1;
      }
      if (isVocabularyRecordDue(rec)) {
        dueNow += 1;
      }
    }
    return { mastered, dueNow, total: dayItems.length };
  }, [dayItems, getVocabularySrsRecord]);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-ink">Vocabulario del Día {day.dayNumber}</h2>
          <p className="text-xs text-ink-muted tabular-nums">
            {stats.mastered} de {stats.total} dominadas · {stats.dueNow} para hoy
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-muted/80 p-1">
            <button
              type="button"
              aria-pressed={subView === "flashcards"}
              onClick={() => setSubView("flashcards")}
              className={cn(
                "min-h-8 rounded-full px-3.5 py-1 text-xs font-medium transition-all",
                subView === "flashcards"
                  ? "bg-card font-semibold text-brand shadow-xs"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              Tarjetas ({dayItems.length})
            </button>
            <button
              type="button"
              aria-pressed={subView === "list"}
              onClick={() => setSubView("list")}
              className={cn(
                "min-h-8 rounded-full px-3.5 py-1 text-xs font-medium transition-all",
                subView === "list"
                  ? "bg-card font-semibold text-brand shadow-xs"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              Ver lista ({dayItems.length})
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="ocean-primary-btn inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Agregar palabra</span>
          </button>

          <a
            href={`#/vocabulary/day/${day.dayNumber}`}
            className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand hover:text-brand-hover"
          >
            <span>Ver todo</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>

      {subView === "flashcards" ? (
        <div className="mx-auto max-w-2xl">
          <VocabularyFlashcardDeck
            items={dayItems}
            deckScopeKey={`day-${day.dayNumber}`}
            emptyMessageEs={`Todavía no hay tarjetas asignadas al Día ${day.dayNumber}. Agrega tu primera palabra personalizada.`}
            onOpenAddModal={handleOpenCreate}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {dayItems.map((item) => {
            const rec = getVocabularySrsRecord(item.id);
            const st = getVocabularyItemStatus(rec);
            return (
              <article
                key={item.id}
                aria-labelledby={`day-vocab-card-${item.id}`}
                className="ocean-card-interactive flex min-w-0 flex-col justify-between rounded-2xl p-5"
              >
                <div className="min-w-0 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                    <span>
                      <strong className="font-semibold text-brand">{item.cefrLevel}</strong> ·{" "}
                      {PART_OF_SPEECH_LABELS_ES[item.partOfSpeech]}
                      {item.source === "custom" ? " · Mi palabra" : ""}
                    </span>
                    <StatusBadge status={st} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3
                        id={`day-vocab-card-${item.id}`}
                        lang="en"
                        className="text-lg font-bold text-ink"
                      >
                        {item.term}
                      </h3>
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

                  <div className="rounded-xl bg-muted/45 p-3.5 text-xs leading-relaxed">
                    <p lang="en" className="font-medium text-ink">
                      “{item.exampleEn}”
                    </p>
                    {item.exampleTranslationEs ? (
                      <p className="mt-1 text-ink-muted">{item.exampleTranslationEs}</p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
                  <span className="text-[11px] tabular-nums text-ink-muted">
                    {formatDueRelativeEs(rec)}
                  </span>

                  {item.source === "custom" ? (
                    <div className="flex items-center gap-1.5">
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
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <VocabularyFormDialog
        dialogRef={formDialogRef}
        editingItem={editingItem}
        defaultDayNumber={day.dayNumber}
        onOpenSettings={onOpenSettings}
      />
    </div>
  );
}
