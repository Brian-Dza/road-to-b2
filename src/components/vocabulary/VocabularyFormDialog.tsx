import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Loader2,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { type FormEvent, type RefObject, useEffect, useId, useRef, useState } from "react";
import { PART_OF_SPEECH_LABELS_ES } from "@/components/vocabulary/VocabularyFlashcardDeck.tsx";
import { useAuth } from "@/context/auth-context.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { cn } from "@/lib/utils.ts";
import {
  buildVocabularyAiPromptForClipboard,
  generateVocabularyCardWithGemini,
} from "@/lib/vocabulary-ai.ts";
import {
  type CustomVocabularyItem,
  CustomVocabularyItemSchema,
  type PartOfSpeech,
  PartOfSpeechSchema,
  type VocabCefrLevel,
  VocabCefrLevelSchema,
} from "@/schemas/vocabulary.schema.ts";

export interface VocabularyFormDialogProps {
  readonly dialogRef: RefObject<HTMLDialogElement | null>;
  readonly editingItem: CustomVocabularyItem | null;
  readonly defaultDayNumber?: number;
  readonly onOpenSettings: () => void;
}

interface FieldErrors {
  term?: string;
  meaningEs?: string;
  exampleEn?: string;
}

const ALL_DAYS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

function buildCustomItemId(term: string): string {
  const slug = term
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  const suffix = Date.now().toString(36);
  return `custom-${slug || "term"}-${suffix}`;
}

export function VocabularyFormDialog({
  dialogRef,
  editingItem,
  defaultDayNumber,
  onOpenSettings,
}: VocabularyFormDialogProps) {
  const titleId = useId();
  const termId = useId();
  const termErrId = useId();
  const ipaId = useId();
  const cefrId = useId();
  const posId = useId();
  const meaningId = useId();
  const meaningErrId = useId();
  const exampleId = useId();
  const exampleErrId = useId();
  const translationId = useId();
  const trapId = useId();
  const collocationsId = useId();

  const termInputRef = useRef<HTMLInputElement | null>(null);
  const meaningTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const exampleTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const { decryptedGeminiApiKey, hasDecryptedGeminiKey } = useAuth();
  const { addCustomVocabularyItem, updateCustomVocabularyItem } = useProgress();

  const [term, setTerm] = useState<string>("");
  const [ipa, setIpa] = useState<string>("");
  const [cefrLevel, setCefrLevel] = useState<VocabCefrLevel>("B2");
  const [partOfSpeech, setPartOfSpeech] = useState<PartOfSpeech>("verb");
  const [meaningEs, setMeaningEs] = useState<string>("");
  const [exampleEn, setExampleEn] = useState<string>("");
  const [exampleTranslationEs, setExampleTranslationEs] = useState<string>("");
  const [b1SynonymOrTrap, setB1SynonymOrTrap] = useState<string>("");
  const [collocationsRaw, setCollocationsRaw] = useState<string>("");
  const [selectedDays, setSelectedDays] = useState<readonly number[]>([]);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [aiStatus, setAiStatus] = useState<{
    readonly kind: "idle" | "loading" | "success" | "error";
    readonly messageEs?: string;
  }>({ kind: "idle" });
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);

  // Sincroniza valores al editar o cambiar el día predeterminado
  useEffect(() => {
    if (editingItem) {
      setTerm(editingItem.term);
      setIpa(editingItem.ipa ?? "");
      setCefrLevel(editingItem.cefrLevel);
      setPartOfSpeech(editingItem.partOfSpeech);
      setMeaningEs(editingItem.meaningEs);
      setExampleEn(editingItem.exampleEn);
      setExampleTranslationEs(editingItem.exampleTranslationEs ?? "");
      setB1SynonymOrTrap(editingItem.b1SynonymOrTrap ?? "");
      setCollocationsRaw(editingItem.collocations.join(", "));
      setSelectedDays(editingItem.linkedDayNumbers);
    } else {
      setTerm("");
      setIpa("");
      setCefrLevel("B2");
      setPartOfSpeech("verb");
      setMeaningEs("");
      setExampleEn("");
      setExampleTranslationEs("");
      setB1SynonymOrTrap("");
      setCollocationsRaw("");
      setSelectedDays(defaultDayNumber ? [defaultDayNumber] : []);
    }
    setFieldErrors({});
    setAiStatus({ kind: "idle" });
    setCopiedPrompt(false);
  }, [defaultDayNumber, editingItem]);

  useEffect(() => {
    const dialogEl = dialogRef.current;
    if (!dialogEl) {
      return;
    }

    const handleClose = () => {
      dialogEl.returnValue = "";
      setFieldErrors({});
      setAiStatus({ kind: "idle" });
      setCopiedPrompt(false);
    };

    dialogEl.addEventListener("close", handleClose);
    return () => {
      dialogEl.removeEventListener("close", handleClose);
    };
  }, [dialogRef]);

  const validateSingleField = (field: keyof FieldErrors, value: string): string | undefined => {
    const trimmed = value.trim();
    if (field === "term" && (trimmed.length < 1 || trimmed.length > 120)) {
      return "Ingresa la palabra, conector o colocación en inglés (1 a 120 caracteres).";
    }
    if (field === "meaningEs" && (trimmed.length < 2 || trimmed.length > 600)) {
      return "Escribe una definición breve en español para tu repaso (2 a 600 caracteres).";
    }
    if (field === "exampleEn" && (trimmed.length < 5 || trimmed.length > 600)) {
      return "Incluye una oración de ejemplo en inglés (5 a 600 caracteres).";
    }
    return undefined;
  };

  const handleBlurField = (field: keyof FieldErrors, value: string) => {
    if (value.length === 0) {
      return;
    }
    const err = validateSingleField(field, value);
    setFieldErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleToggleDay = (dayNumber: number) => {
    setSelectedDays((prev) =>
      prev.includes(dayNumber)
        ? prev.filter((d) => d !== dayNumber)
        : [...prev, dayNumber].sort((a, b) => a - b),
    );
  };

  const handleAiAutocomplete = async () => {
    const cleanTerm = term.trim();
    if (cleanTerm.length < 2) {
      setFieldErrors((prev) => ({
        ...prev,
        term: "Escribe al menos 2 letras de la palabra en inglés antes de usar Gemini.",
      }));
      termInputRef.current?.focus();
      return;
    }

    const apiKey = decryptedGeminiApiKey ?? "";
    if (!hasDecryptedGeminiKey || !apiKey.trim()) {
      setAiStatus({
        kind: "error",
        messageEs:
          "Activa tu clave de Gemini en Ajustes para autocompletar, o usa «Copiar prompt».",
      });
      return;
    }

    setAiStatus({ kind: "loading" });
    try {
      const suggestion = await generateVocabularyCardWithGemini(
        apiKey,
        cleanTerm,
        selectedDays[0] ?? defaultDayNumber,
      );
      setIpa(suggestion.ipa);
      setPartOfSpeech(suggestion.partOfSpeech);
      setCefrLevel(suggestion.cefrLevel);
      setMeaningEs(suggestion.meaningEs);
      setExampleEn(suggestion.exampleEn);
      setExampleTranslationEs(suggestion.exampleTranslationEs);
      setB1SynonymOrTrap(suggestion.b1SynonymOrTrap);
      setCollocationsRaw(suggestion.collocations.join(", "));
      setFieldErrors({});
      setAiStatus({
        kind: "success",
        messageEs: "Tarjeta completada con Gemini. Revísala y guárdala cuando estés listo.",
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "No se pudo consultar Gemini en este momento.";
      setAiStatus({ kind: "error", messageEs: msg });
    }
  };

  const handleCopyAiPrompt = async () => {
    const promptText = buildVocabularyAiPromptForClipboard(
      term,
      selectedDays[0] ?? defaultDayNumber,
    );
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2500);
    } catch {
      setAiStatus({
        kind: "error",
        messageEs: "No se pudo copiar al portapapeles desde este navegador.",
      });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const termErr = validateSingleField("term", term);
    const meaningErr = validateSingleField("meaningEs", meaningEs);
    const exampleErr = validateSingleField("exampleEn", exampleEn);

    const nextErrors: FieldErrors = {
      term: termErr,
      meaningEs: meaningErr,
      exampleEn: exampleErr,
    };
    setFieldErrors(nextErrors);

    if (termErr) {
      termInputRef.current?.focus();
      return;
    }
    if (meaningErr) {
      meaningTextareaRef.current?.focus();
      return;
    }
    if (exampleErr) {
      exampleTextareaRef.current?.focus();
      return;
    }

    const nowIso = new Date().toISOString();
    const parsedCollocations = collocationsRaw
      .split(",")
      .map((entry) => entry.trim().slice(0, 120))
      .filter((entry) => entry.length >= 2)
      .slice(0, 10);

    const candidate: CustomVocabularyItem = CustomVocabularyItemSchema.parse({
      id: editingItem ? editingItem.id : buildCustomItemId(term),
      source: "custom",
      createdAtIso: editingItem ? editingItem.createdAtIso : nowIso,
      updatedAtIso: nowIso,
      term: term.trim(),
      ipa: ipa.trim() ? ipa.trim().slice(0, 120) : undefined,
      partOfSpeech,
      cefrLevel,
      meaningEs: meaningEs.trim(),
      exampleEn: exampleEn.trim(),
      exampleTranslationEs: exampleTranslationEs.trim()
        ? exampleTranslationEs.trim().slice(0, 600)
        : undefined,
      b1SynonymOrTrap: b1SynonymOrTrap.trim() ? b1SynonymOrTrap.trim().slice(0, 400) : undefined,
      collocations: parsedCollocations,
      linkedDayNumbers: [...selectedDays],
    });

    if (editingItem) {
      updateCustomVocabularyItem(candidate);
    } else {
      addCustomVocabularyItem(candidate);
    }

    if (!editingItem) {
      setTerm("");
      setIpa("");
      setMeaningEs("");
      setExampleEn("");
      setExampleTranslationEs("");
      setB1SynonymOrTrap("");
      setCollocationsRaw("");
    }

    dialogRef.current?.close("saved");
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto w-[min(95dvw,42rem)] rounded-3xl border border-line bg-card p-0 text-ink shadow-xl"
    >
      <div className="max-h-[90dvh] overflow-y-auto p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-line/80 pb-4">
          <div>
            <h2 id={titleId} className="text-lg font-bold tracking-tight text-ink">
              {editingItem ? "Editar palabra" : "Agregar palabra a tu banco"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Crea una tarjeta manualmente o complétala con Gemini para practicarla en tus repasos.
            </p>
          </div>

          <form method="dialog">
            <button
              type="submit"
              value="close"
              aria-label="Cerrar formulario de vocabulario"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-line bg-card text-ink-muted transition-colors hover:border-line-strong hover:bg-muted/60 hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        {aiStatus.kind !== "idle" && aiStatus.messageEs ? (
          <div
            role={aiStatus.kind === "error" ? "alert" : "status"}
            className={cn(
              "mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-medium",
              aiStatus.kind === "error"
                ? "border-err-border/45 bg-err-bg text-err-fg"
                : "border-ok-border/45 bg-ok-bg text-ok-fg",
            )}
          >
            <span className="inline-flex items-center gap-2">
              {aiStatus.kind === "error" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{aiStatus.messageEs}</span>
            </span>

            {aiStatus.kind === "error" && !hasDecryptedGeminiKey ? (
              <button
                type="button"
                onClick={() => {
                  dialogRef.current?.close("settings");
                  onOpenSettings();
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1 text-[11px] font-semibold text-ink transition-colors hover:border-brand/40 hover:bg-brand-soft/40"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Abrir ajustes</span>
              </button>
            ) : null}
          </div>
        ) : null}

        <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor={termId} className="block text-xs font-semibold text-ink">
              Palabra o expresión en inglés <span aria-hidden="true">*</span>
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <input
                ref={termInputRef}
                id={termId}
                name="term"
                type="text"
                required
                maxLength={120}
                lang="en"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={term}
                aria-invalid={Boolean(fieldErrors.term)}
                aria-describedby={fieldErrors.term ? termErrId : undefined}
                onChange={(e) => {
                  setTerm(e.target.value);
                  if (fieldErrors.term) {
                    setFieldErrors((prev) => ({ ...prev, term: undefined }));
                  }
                }}
                onBlur={(e) => handleBlurField("term", e.target.value)}
                placeholder="Ej. corroborate, stem from, albeit..."
                className="min-h-11 min-w-52 flex-1 rounded-xl border border-line bg-canvas/55 px-3.5 py-2 text-sm text-ink transition-colors focus:border-brand focus:bg-card"
              />

              <button
                type="button"
                disabled={aiStatus.kind === "loading"}
                onClick={handleAiAutocomplete}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-brand/35 bg-brand-soft/65 px-3.5 py-2 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft disabled:opacity-60"
              >
                {aiStatus.kind === "loading" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {aiStatus.kind === "loading" ? "Completando…" : "Autocompletar con Gemini"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCopyAiPrompt}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-card px-3 py-2 text-xs font-semibold text-ink transition-colors hover:border-brand/40 hover:bg-brand-soft/40"
              >
                <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copiedPrompt ? "¡Prompt copiado!" : "Copiar prompt"}</span>
              </button>
            </div>
            {fieldErrors.term ? (
              <p id={termErrId} className="mt-1 text-xs font-semibold text-err-fg">
                {fieldErrors.term}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor={cefrId} className="block text-xs font-semibold text-ink">
                Nivel
              </label>
              <select
                id={cefrId}
                name="cefrLevel"
                value={cefrLevel}
                onChange={(e) => setCefrLevel(VocabCefrLevelSchema.parse(e.target.value))}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-line bg-canvas/55 px-3 py-2 text-xs font-semibold text-ink transition-colors focus:border-brand focus:bg-card"
              >
                {VocabCefrLevelSchema.options.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    Nivel {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={posId} className="block text-xs font-semibold text-ink">
                Tipo de palabra
              </label>
              <select
                id={posId}
                name="partOfSpeech"
                value={partOfSpeech}
                onChange={(e) => setPartOfSpeech(PartOfSpeechSchema.parse(e.target.value))}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-line bg-canvas/55 px-3 py-2 text-xs font-semibold text-ink transition-colors focus:border-brand focus:bg-card"
              >
                {PartOfSpeechSchema.options.map((pos) => (
                  <option key={pos} value={pos}>
                    {PART_OF_SPEECH_LABELS_ES[pos]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={ipaId} className="block text-xs font-semibold text-ink">
                Pronunciación IPA (opcional)
              </label>
              <input
                id={ipaId}
                name="ipa"
                type="text"
                maxLength={120}
                lang="en"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={ipa}
                onChange={(e) => setIpa(e.target.value)}
                placeholder="/kəˈrɒb.ə.reɪt/"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-line bg-canvas/55 px-3 py-2 font-mono text-xs text-ink transition-colors focus:border-brand focus:bg-card"
              />
            </div>
          </div>

          <div>
            <label htmlFor={meaningId} className="block text-xs font-semibold text-ink">
              Significado en español <span aria-hidden="true">*</span>
            </label>
            <textarea
              ref={meaningTextareaRef}
              id={meaningId}
              name="meaningEs"
              rows={2}
              required
              maxLength={600}
              value={meaningEs}
              aria-invalid={Boolean(fieldErrors.meaningEs)}
              aria-describedby={fieldErrors.meaningEs ? meaningErrId : undefined}
              onChange={(e) => {
                setMeaningEs(e.target.value);
                if (fieldErrors.meaningEs) {
                  setFieldErrors((prev) => ({ ...prev, meaningEs: undefined }));
                }
              }}
              onBlur={(e) => handleBlurField("meaningEs", e.target.value)}
              placeholder="Ej. Confirmar una hipótesis mediante evidencia..."
              className="mt-1.5 w-full rounded-xl border border-line bg-canvas/55 px-3.5 py-2 text-sm text-ink transition-colors focus:border-brand focus:bg-card"
            />
            {fieldErrors.meaningEs ? (
              <p id={meaningErrId} className="mt-1 text-xs font-semibold text-err-fg">
                {fieldErrors.meaningEs}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor={exampleId} className="block text-xs font-semibold text-ink">
              Ejemplo en inglés <span aria-hidden="true">*</span>
            </label>
            <textarea
              ref={exampleTextareaRef}
              id={exampleId}
              name="exampleEn"
              rows={2}
              required
              maxLength={600}
              lang="en"
              value={exampleEn}
              aria-invalid={Boolean(fieldErrors.exampleEn)}
              aria-describedby={fieldErrors.exampleEn ? exampleErrId : undefined}
              onChange={(e) => {
                setExampleEn(e.target.value);
                if (fieldErrors.exampleEn) {
                  setFieldErrors((prev) => ({ ...prev, exampleEn: undefined }));
                }
              }}
              onBlur={(e) => handleBlurField("exampleEn", e.target.value)}
              placeholder="Ej. Independent clinical trials corroborated the initial efficacy results."
              className="mt-1.5 w-full rounded-xl border border-line bg-canvas/55 px-3.5 py-2 text-sm text-ink transition-colors focus:border-brand focus:bg-card"
            />
            {fieldErrors.exampleEn ? (
              <p id={exampleErrId} className="mt-1 text-xs font-semibold text-err-fg">
                {fieldErrors.exampleEn}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={translationId} className="block text-xs font-semibold text-ink">
                Traducción del ejemplo (opcional)
              </label>
              <input
                id={translationId}
                name="exampleTranslationEs"
                type="text"
                maxLength={600}
                value={exampleTranslationEs}
                onChange={(e) => setExampleTranslationEs(e.target.value)}
                placeholder="Traducción breve de apoyo..."
                className="mt-1.5 min-h-11 w-full rounded-xl border border-line bg-canvas/55 px-3 py-2 text-xs text-ink transition-colors focus:border-brand focus:bg-card"
              />
            </div>

            <div>
              <label htmlFor={collocationsId} className="block text-xs font-semibold text-ink">
                Combinaciones frecuentes (opcional)
              </label>
              <input
                id={collocationsId}
                name="collocations"
                type="text"
                maxLength={600}
                lang="en"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={collocationsRaw}
                onChange={(e) => setCollocationsRaw(e.target.value)}
                placeholder="corroborate a claim, empirical corroboration"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-line bg-canvas/55 px-3 py-2 text-xs text-ink transition-colors focus:border-brand focus:bg-card"
              />
            </div>
          </div>

          <div>
            <label htmlFor={trapId} className="block text-xs font-semibold text-ink">
              Nota B2 o alerta de confusión (opcional)
            </label>
            <input
              id={trapId}
              name="b1SynonymOrTrap"
              type="text"
              maxLength={400}
              value={b1SynonymOrTrap}
              onChange={(e) => setB1SynonymOrTrap(e.target.value)}
              placeholder="Ej. Reemplaza 'prove'; evita confundir con 'collaborate'."
              className="mt-1.5 min-h-11 w-full rounded-xl border border-line bg-canvas/55 px-3 py-2 text-xs text-ink transition-colors focus:border-brand focus:bg-card"
            />
          </div>

          <fieldset className="rounded-2xl border border-line bg-canvas/60 p-4">
            <legend className="px-1.5 text-xs font-semibold text-ink">
              Vincular a días del plan (opcional)
            </legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ALL_DAYS.map((dayNum) => {
                const checked = selectedDays.includes(dayNum);
                const chkId = `${titleId}-day-${dayNum}`;
                return (
                  <span key={dayNum} className="inline-flex items-center">
                    <input
                      id={chkId}
                      name="linkedDays"
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleDay(dayNum)}
                      className="h-4 w-4 rounded border-line-strong accent-brand"
                    />
                    <label
                      htmlFor={chkId}
                      className="cursor-pointer py-1 pl-1 pr-2 text-xs font-semibold tabular-nums text-ink"
                    >
                      D{dayNum}
                    </label>
                  </span>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-wrap justify-end gap-2.5 border-t border-line/80 pt-4">
            <button
              type="button"
              onClick={() => dialogRef.current?.close("cancel")}
              className="inline-flex min-h-11 items-center rounded-xl border border-line bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/60"
            >
              Cancelar
            </button>
            <button type="submit" className="ocean-primary-btn min-h-11 px-5 py-2 text-xs">
              {editingItem ? "Guardar cambios" : "Guardar tarjeta"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
