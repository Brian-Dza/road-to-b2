import {
  CheckCircle2,
  Clock,
  Download,
  FastForward,
  FileText,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
import { formatSecondsMmSs } from "@/lib/text-parsers.ts";
import { cn, resolvePublicAssetUrl } from "@/lib/utils.ts";
import type { SpeakingSection, SpeakingTaskItem } from "@/schemas/curriculum.schema.ts";

export interface SpeakingRunnerProps {
  readonly section: SpeakingSection;
  readonly mode?: "study" | "mock" | "mock_review";
  readonly onTaskRecorded?: (taskId: string) => void;
  readonly onCriteriaChange?: (taskId: string, checkedIndexes: readonly number[]) => void;
}

type SpeakingPhase = "idle" | "preparing" | "recording" | "review";
type MicHardwareStatus = "ready" | "permission_prompt" | "active" | "fallback_timer";

function selectSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return "";
}

interface SpeakingTaskCardProps {
  readonly task: SpeakingTaskItem;
  readonly mode: "study" | "mock" | "mock_review";
  readonly onTaskRecorded?: (taskId: string) => void;
  readonly onCriteriaChange?: (taskId: string, checkedIndexes: readonly number[]) => void;
}

function SpeakingTaskCard({ task, mode, onTaskRecorded, onCriteriaChange }: SpeakingTaskCardProps) {
  const notesInputId = useId();
  const { progress, saveSpeakingSelfScore } = useProgress();
  const savedScore = progress.speakingSelfScores[task.id];

  const [phase, setPhase] = useState<SpeakingPhase>(() =>
    mode === "mock_review" ? "review" : "idle",
  );
  const [countdownSeconds, setCountdownSeconds] = useState<number>(task.prepSeconds);
  const [micStatus, setMicStatus] = useState<MicHardwareStatus>("ready");
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState<string>(() => savedScore?.notes ?? "");
  const [checkedIndexes, setCheckedIndexes] = useState<number[]>(
    () => savedScore?.checkedCriteriaIndexes ?? [],
  );

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordedUrlRef = useRef<string | null>(null);
  const attemptSeqRef = useRef<number>(0);
  const onTaskRecordedRef = useRef(onTaskRecorded);

  useEffect(() => {
    onTaskRecordedRef.current = onTaskRecorded;
  }, [onTaskRecorded]);

  const releaseMediaTracks = useCallback(() => {
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  }, []);

  const stopActiveRecorder = useCallback(() => {
    attemptSeqRef.current += 1;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        releaseMediaTracks();
      }
    } else {
      releaseMediaTracks();
    }
  }, [releaseMediaTracks]);

  useEffect(() => {
    return () => {
      stopActiveRecorder();
      releaseMediaTracks();
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = null;
      }
    };
  }, [releaseMediaTracks, stopActiveRecorder]);

  const startRecordingPhase = useCallback(async () => {
    attemptSeqRef.current += 1;
    const currentAttempt = attemptSeqRef.current;
    setPhase("recording");
    setCountdownSeconds(task.recordSeconds);

    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
      setRecordedAudioUrl(null);
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function" ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicStatus("fallback_timer");
      onTaskRecordedRef.current?.(task.id);
      return;
    }

    setMicStatus("permission_prompt");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (attemptSeqRef.current !== currentAttempt) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        return;
      }
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = selectSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const effectiveMime = recorder.mimeType || mimeType || "audio/webm";
        if (audioChunksRef.current.length > 0) {
          const blob = new Blob(audioChunksRef.current, { type: effectiveMime });
          const nextUrl = URL.createObjectURL(blob);
          recordedUrlRef.current = nextUrl;
          setRecordedAudioUrl(nextUrl);
        }
        releaseMediaTracks();
        onTaskRecordedRef.current?.(task.id);
      };

      recorder.onerror = () => {
        releaseMediaTracks();
        setMicStatus("fallback_timer");
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setMicStatus("active");
    } catch {
      releaseMediaTracks();
      setMicStatus("fallback_timer");
      onTaskRecordedRef.current?.(task.id);
    }
  }, [releaseMediaTracks, task.id, task.recordSeconds]);

  const finishRecordingToReview = useCallback(() => {
    stopActiveRecorder();
    setPhase("review");
    setCountdownSeconds(0);
    if (micStatus === "fallback_timer") {
      onTaskRecordedRef.current?.(task.id);
    }
  }, [micStatus, stopActiveRecorder, task.id]);

  useEffect(() => {
    if (phase !== "preparing" && phase !== "recording") {
      return;
    }

    const timerId = window.setInterval(() => {
      setCountdownSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerId);
          if (phase === "preparing") {
            window.setTimeout(() => {
              void startRecordingPhase();
            }, 0);
          } else {
            window.setTimeout(() => {
              finishRecordingToReview();
            }, 0);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [finishRecordingToReview, phase, startRecordingPhase]);

  const handleStartPreparation = () => {
    setPhase("preparing");
    setCountdownSeconds(task.prepSeconds);
  };

  const handleCancelFlow = () => {
    stopActiveRecorder();
    releaseMediaTracks();
    setPhase("idle");
    setCountdownSeconds(task.prepSeconds);
  };

  const persistSelfScore = (nextChecked: number[], nextNotes: string) => {
    saveSpeakingSelfScore({
      taskId: task.id,
      checkedCriteriaIndexes: nextChecked,
      notes: nextNotes,
      completedAtIso: new Date().toISOString(),
    });
    onCriteriaChange?.(task.id, nextChecked);
  };

  const handleToggleCriterion = (idx: number, isChecked: boolean) => {
    const next = isChecked
      ? Array.from(new Set([...checkedIndexes, idx])).sort((a, b) => a - b)
      : checkedIndexes.filter((item) => item !== idx);
    setCheckedIndexes(next);
    persistSelfScore(next, notes);
  };

  const handleNotesChange = (value: string) => {
    setNotes(value);
    persistSelfScore(checkedIndexes, value);
  };

  const audioPromptDuration = task.audioPrompt
    ? curriculumRegistry.audioManifest[task.audioPrompt.trackId]?.durationSeconds
    : undefined;

  return (
    <section className="ocean-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            {task.part === "part1_personal"
              ? "Part 1 · Respuesta personal"
              : "Part 2 · Postura ante un tema"}
          </Badge>
          {checkedIndexes.length > 0 ? (
            <Badge variant="success" className="tabular-nums">
              Rúbrica: {checkedIndexes.length} / {task.selfRubricChecklistEs.length}
            </Badge>
          ) : null}
        </div>
        <span className="text-xs font-semibold text-ink-muted tabular-nums">
          Prep {task.prepSeconds}s · Voz {task.recordSeconds}s
        </span>
      </div>

      <h3 lang="en" className="mt-3.5 text-base font-bold text-ink">
        {task.title}
      </h3>

      {/* Prompt auditivo en Part 2 */}
      {task.audioPrompt ? (
        <div className="mt-3 rounded-2xl bg-brand-soft/45 p-4 text-ink">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-brand">
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Audio del tema</span>
            </span>
            {audioPromptDuration ? (
              <span className="font-mono tabular-nums">
                {formatSecondsMmSs(Math.round(audioPromptDuration))}
              </span>
            ) : null}
          </div>
          {/* biome-ignore lint/a11y/useMediaCaption: Full verbatim prompt text is displayed immediately below */}
          <audio
            controls
            src={resolvePublicAssetUrl(task.audioPrompt.audioUrl)}
            preload="metadata"
            aria-label={`Audio del enunciado: ${task.title}`}
            className="mt-2.5 w-full"
          />
        </div>
      ) : null}

      <div lang="en" className="mt-3 rounded-xl bg-muted/45 p-4 text-sm leading-relaxed text-ink">
        {task.prompt}
      </div>

      {/* Guía estructural rápida */}
      {mode !== "mock" ? (
        <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-muted/40 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-brand">
              Estructura sugerida
            </h4>
            <ol
              lang="en"
              className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-ink"
            >
              {task.structureTemplate.map((step) => (
                <li key={`${task.id}-tpl-${step}`}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl bg-muted/40 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-brand">
              Frases útiles B2
            </h4>
            <ul
              lang="en"
              className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink"
            >
              {task.keyPhrasesB2.map((phrase) => (
                <li key={`${task.id}-kp-${phrase}`}>{phrase}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* Máquina de estados interactiva: idle -> preparing -> recording -> review */}
      <div className="mt-4 space-y-4 rounded-2xl bg-muted/40 p-4 sm:p-5">
        <div
          aria-hidden="true"
          className="flex flex-wrap items-center gap-2 border-b border-line/60 pb-3 text-[11px] font-medium"
        >
          {(
            [
              { id: "preparing", label: "1. Preparar" },
              { id: "recording", label: "2. Grabar" },
              { id: "review", label: "3. Revisar" },
            ] as const
          ).map((step, idx) => {
            const isCurrent = phase === step.id;
            const isDone = (phase === "recording" && idx === 0) || (phase === "review" && idx < 2);
            return (
              <span key={step.id} className="inline-flex items-center gap-2">
                {idx > 0 ? <span className="text-line-strong">·</span> : null}
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 transition-colors",
                    isCurrent
                      ? "bg-brand font-semibold text-on-brand"
                      : isDone
                        ? "bg-ok-bg text-ok-fg"
                        : "text-ink-muted",
                  )}
                >
                  {step.label}
                </span>
              </span>
            );
          })}
        </div>

        {phase === "idle" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs leading-relaxed text-ink-muted">
              Tendrás <strong className="text-ink">{task.prepSeconds} segundos</strong> para
              preparar tus ideas y luego <strong className="text-ink">{task.recordSeconds}s</strong>{" "}
              para grabar tu respuesta.
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleStartPreparation}
                className="ocean-primary-btn inline-flex min-h-10 items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold"
              >
                <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Iniciar preparación ({task.prepSeconds}s)</span>
              </button>
              {savedScore ? (
                <button
                  type="button"
                  onClick={() => setPhase("review")}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-card px-4 py-2 text-xs font-semibold text-ink shadow-xs transition-colors hover:bg-brand-soft hover:text-brand"
                >
                  <span>Ver rúbrica guardada</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {phase === "preparing" ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warn-bg px-4 py-2.5 text-warn-fg">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Paso 1 de 2 · Preparación (anota 3 ideas clave)</span>
              </div>
              <span className="font-mono text-xl font-bold tabular-nums">
                {formatSecondsMmSs(countdownSeconds)}
              </span>
            </div>

            <div>
              <label htmlFor={notesInputId} className="block text-xs font-semibold text-ink">
                Notas breves de apoyo
              </label>
              <textarea
                id={notesInputId}
                rows={2}
                maxLength={4_000}
                value={notes}
                onChange={(e) => handleNotesChange(e.target.value)}
                placeholder="1. Idea principal · 2. Contraste o razón · 3. Ejemplo concreto..."
                className="mt-1.5 w-full rounded-xl border border-line bg-card p-3 text-xs text-ink focus:border-brand"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={handleCancelFlow}
                className="inline-flex min-h-10 items-center rounded-full bg-card px-4 py-1.5 text-xs font-semibold text-ink shadow-xs transition-colors hover:bg-muted"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void startRecordingPhase()}
                className="ocean-primary-btn inline-flex min-h-10 items-center gap-1.5 rounded-full px-5 py-1.5 text-xs font-semibold"
              >
                <FastForward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Grabar ahora ({task.recordSeconds}s)</span>
              </button>
            </div>
          </div>
        ) : null}

        {phase === "recording" ? (
          <div className="space-y-3">
            <div
              className={cn(
                "flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3",
                micStatus === "active"
                  ? "bg-err-bg text-err-fg"
                  : micStatus === "permission_prompt"
                    ? "bg-info-bg text-info-fg"
                    : "bg-warn-bg text-warn-fg",
              )}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                {micStatus === "active" ? (
                  <>
                    <Mic className="h-4 w-4 shrink-0 animate-pulse" aria-hidden="true" />
                    <span>Paso 2 de 2 · Grabando tu respuesta…</span>
                  </>
                ) : micStatus === "permission_prompt" ? (
                  <>
                    <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Paso 2 de 2 · Solicitando permiso de micrófono…</span>
                  </>
                ) : (
                  <>
                    <MicOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Paso 2 de 2 · Tiempo en curso (práctica sin micrófono)</span>
                  </>
                )}
              </div>
              <span className="font-mono text-xl font-bold tabular-nums">
                {formatSecondsMmSs(countdownSeconds)}
              </span>
            </div>

            {notes.trim().length > 0 ? (
              <div className="rounded-xl bg-card p-3 text-xs text-ink shadow-xs">
                <span className="font-semibold text-ink-muted">Tus notas: </span>
                <span>{notes}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={finishRecordingToReview}
                className="ocean-primary-btn inline-flex min-h-10 items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold"
              >
                <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Detener y revisar</span>
              </button>
            </div>
          </div>
        ) : null}

        {phase === "review" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-ok-fg">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Escucha tu grabación y revisa los criterios B2</span>
              </div>

              {mode !== "mock_review" ? (
                <button
                  type="button"
                  onClick={handleStartPreparation}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-card px-3.5 py-1.5 text-xs font-semibold text-ink shadow-xs transition-colors hover:bg-brand-soft hover:text-brand"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Volver a grabar</span>
                </button>
              ) : null}
            </div>

            {recordedAudioUrl ? (
              <div className="space-y-2 rounded-2xl bg-card p-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">Tu grabación:</span>
                  <a
                    href={recordedAudioUrl}
                    download={`${task.id}-speaking.webm`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand underline underline-offset-2"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Descargar audio</span>
                  </a>
                </div>
                {/* biome-ignore lint/a11y/useMediaCaption: User-recorded live speaking practice audio */}
                <audio
                  controls
                  src={recordedAudioUrl}
                  aria-label={`Reproducción de tu respuesta grabada en ${task.title}`}
                  className="w-full"
                />
              </div>
            ) : micStatus === "fallback_timer" ? (
              <p className="rounded-xl bg-warn-bg px-3.5 py-2.5 text-xs text-warn-fg">
                Práctica completada sin micrófono. Evalúa tu respuesta con la lista de abajo.
              </p>
            ) : null}

            {/* Rúbrica de autoevaluación persistente en speakingSelfScores */}
            <div className="rounded-2xl bg-card p-4 shadow-xs">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-ink">
                Autoevaluación Speaking B2
              </h4>
              <div className="mt-2.5 space-y-2">
                {task.selfRubricChecklistEs.map((criterion, idx) => {
                  const checkId = `${notesInputId}-crit-${idx}`;
                  const isChecked = checkedIndexes.includes(idx);
                  return (
                    <div key={checkId} className="flex items-start gap-2.5">
                      <input
                        id={checkId}
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => handleToggleCriterion(idx, e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong"
                      />
                      <label
                        htmlFor={checkId}
                        className="cursor-pointer text-xs leading-relaxed text-ink"
                      >
                        {criterion}
                      </label>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3.5">
                <label
                  htmlFor={`${notesInputId}-review`}
                  className="block text-xs font-semibold text-ink"
                >
                  Notas para tu siguiente intento
                </label>
                <textarea
                  id={`${notesInputId}-review`}
                  rows={2}
                  maxLength={4_000}
                  value={notes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  placeholder="Anota qué mejorarás en tu próxima práctica..."
                  className="mt-1.5 w-full rounded-xl border border-line bg-canvas/55 p-2.5 text-xs text-ink focus:border-brand focus:bg-card"
                />
              </div>
            </div>

            {mode !== "mock" ? (
              <details className="rounded-2xl bg-card p-4 shadow-xs">
                <summary className="cursor-pointer text-xs font-semibold text-ink">
                  <span className="inline-flex items-center gap-2">
                    <FileText className="h-4 w-4 text-brand" aria-hidden="true" />
                    <span>Ver respuesta modelo B2</span>
                  </span>
                </summary>
                <div
                  lang="en"
                  className="mt-3 rounded-xl bg-muted/45 p-4 text-sm leading-relaxed text-ink"
                >
                  {task.modelTranscriptB2}
                </div>
              </details>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function SpeakingRunner({
  section,
  mode = "study",
  onTaskRecorded,
  onCriteriaChange,
}: SpeakingRunnerProps) {
  return (
    <div className="space-y-6">
      {section.tasks.map((task) => (
        <SpeakingTaskCard
          key={task.id}
          task={task}
          mode={mode}
          onTaskRecorded={onTaskRecorded}
          onCriteriaChange={onCriteriaChange}
        />
      ))}
    </div>
  );
}
