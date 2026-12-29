import {
  ArrowRight,
  BookMarked,
  Calendar,
  Compass,
  Layers,
  Search,
  Settings,
  Timer,
  X,
} from "lucide-react";
import {
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { STUDY_STATUS_META } from "@/components/ui/status-control.tsx";
import { useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
import { getFriendlyDayMeta, getFriendlyFoundationMeta } from "@/lib/friendly-labels.ts";
import { cn } from "@/lib/utils.ts";
import type { StudyStatus } from "@/schemas/curriculum.schema.ts";

export interface QuickJumpDialogProps {
  readonly dialogRef: RefObject<HTMLDialogElement | null>;
  readonly openSignal: number;
  readonly onOpenSettings: () => void;
}

type JumpGroup = "Vistas" | "Días del plan" | "Base A1–B1" | "Simulacros";

interface JumpItem {
  readonly id: string;
  readonly group: JumpGroup;
  readonly title: string;
  readonly subtitle: string;
  readonly keywords: string;
  readonly status?: StudyStatus;
  readonly badgeText?: string;
  readonly href?: string;
  readonly action?: () => void;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

const GROUP_ORDER: readonly JumpGroup[] = ["Vistas", "Días del plan", "Base A1–B1", "Simulacros"];

function renderGroupIcon(group: JumpGroup, itemId: string) {
  if (itemId === "view-settings") {
    return <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  if (itemId === "view-vocabulary") {
    return <BookMarked className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  switch (group) {
    case "Vistas":
      return <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "Días del plan":
      return <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "Base A1–B1":
      return <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "Simulacros":
      return <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

export function QuickJumpDialog({ dialogRef, openSignal, onOpenSettings }: QuickJumpDialogProps) {
  const titleId = useId();
  const inputId = useId();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const { getDayStatus, getFoundationStatus } = useProgress();
  const [query, setQuery] = useState<string>("");
  const [activeIndex, setActiveIndex] = useState<number>(0);

  useEffect(() => {
    if (openSignal === 0) {
      return;
    }
    setQuery("");
    setActiveIndex(0);
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  }, [openSignal]);

  useEffect(() => {
    const dialogEl = dialogRef.current;
    if (!dialogEl) {
      return;
    }
    const handleClose = () => {
      dialogEl.returnValue = "";
      setQuery("");
      setActiveIndex(0);
    };
    dialogEl.addEventListener("close", handleClose);
    return () => {
      dialogEl.removeEventListener("close", handleClose);
    };
  }, [dialogRef]);

  const allItems = useMemo<readonly JumpItem[]>(() => {
    const views: JumpItem[] = [
      {
        id: "view-dashboard",
        group: "Vistas",
        title: "Plan de 15 días",
        subtitle: "Resumen general y avance diario",
        keywords: "inicio dashboard roadmap plan home progreso",
        href: "#/dashboard",
      },
      {
        id: "view-foundations",
        group: "Vistas",
        title: "Base de inglés A1–B1",
        subtitle: "Diagnóstico breve y 6 temas de repaso",
        keywords: "base cimientos fundamentos diagnostico a1 a2 b1",
        href: "#/foundations",
      },
      {
        id: "view-mocks",
        group: "Vistas",
        title: "Simulacros de 80 minutos",
        subtitle: "Exámenes completos e historial de puntajes",
        keywords: "simulacros examen mock 80 min prueba puntaje",
        href: "#/mocks",
      },
      {
        id: "view-vocabulary",
        group: "Vistas",
        title: "Vocabulario",
        subtitle: "Tarjetas con pronunciación y tus propias palabras",
        keywords: "vocabulario palabras tarjetas flashcards audio srs",
        href: "#/vocabulary",
      },
      {
        id: "view-settings",
        group: "Vistas",
        title: "Ajustes de tu cuenta",
        subtitle: "Perfil, apariencia, Gemini, contraseña y respaldo",
        keywords: "ajustes configuracion perfil tema oscuro claro respaldo json gemini clave",
        action: () => {
          dialogRef.current?.close("settings");
          window.requestAnimationFrame(() => {
            onOpenSettings();
          });
        },
      },
    ];

    const dayItems: JumpItem[] = curriculumRegistry.roadmapDays.map((day) => {
      const friendly = getFriendlyDayMeta(day.dayNumber, day.title, day.subtitleEs);
      return {
        id: `day-${day.dayNumber}`,
        group: "Días del plan",
        title: `Día ${day.dayNumber} · ${friendly.titleEs}`,
        subtitle: friendly.summaryEs,
        keywords: `dia ${day.dayNumber} day ${day.dayNumber} etapa ${day.sprintNumber} ${day.title} ${friendly.titleEs} ${friendly.summaryEs}`,
        status: getDayStatus(day.dayNumber),
        badgeText: `${day.estimatedMinutes} min`,
        href: `#/day/${day.dayNumber}`,
      };
    });

    const foundationItems: JumpItem[] = curriculumRegistry.foundationModules.map((mod) => {
      const friendly = getFriendlyFoundationMeta(mod.id, mod.title, mod.subtitleEs);
      return {
        id: `foundation-${mod.id}`,
        group: "Base A1–B1",
        title: `${mod.cefrLevel} · ${friendly.titleEs}`,
        subtitle: friendly.summaryEs,
        keywords: `base ${mod.cefrLevel} ${mod.title} ${friendly.titleEs} ${friendly.summaryEs}`,
        status: getFoundationStatus(mod.id),
        badgeText: `${mod.estimatedMinutes} min`,
        href: `#/foundations/${mod.id}`,
      };
    });

    const mockItems: JumpItem[] = [
      {
        id: "mock-mid-day08",
        group: "Simulacros",
        title: "Simulacro Intermedio #1 (Día 8)",
        subtitle: "5 secciones continuas · 80 minutos",
        keywords: "simulacro 1 intermedio dia 8 mock",
        badgeText: "80 min",
        href: "#/mock/mock-mid-day08",
      },
      {
        id: "mock-final-day14",
        group: "Simulacros",
        title: "Simulacro Final #2 (Día 14)",
        subtitle: "Ensayo general completo · 80 minutos",
        keywords: "simulacro 2 final dia 14 mock",
        badgeText: "80 min",
        href: "#/mock/mock-final-day14",
      },
    ];

    return [...views, ...dayItems, ...foundationItems, ...mockItems];
  }, [dialogRef, getDayStatus, getFoundationStatus, onOpenSettings]);

  const filteredItems = useMemo(() => {
    const normalized = normalizeText(query);
    if (!normalized) {
      return allItems;
    }
    return allItems.filter((item) => {
      const hay = normalizeText(`${item.title} ${item.subtitle} ${item.keywords}`);
      return hay.includes(normalized);
    });
  }, [allItems, query]);

  const safeActiveIndex =
    filteredItems.length === 0 ? 0 : Math.min(activeIndex, filteredItems.length - 1);

  const groupedSections = useMemo(() => {
    const sections: { readonly group: JumpGroup; readonly items: readonly JumpItem[] }[] = [];
    for (const group of GROUP_ORDER) {
      const matches = filteredItems.filter((item) => item.group === group);
      if (matches.length > 0) {
        sections.push({ group, items: matches });
      }
    }
    return sections;
  }, [filteredItems]);

  const indexById = useMemo(() => {
    const map = new Map<string, number>();
    filteredItems.forEach((item, idx) => {
      map.set(item.id, idx);
    });
    return map;
  }, [filteredItems]);

  const executeItem = (item: JumpItem) => {
    if (item.action) {
      item.action();
      return;
    }
    dialogRef.current?.close("navigate");
    if (item.href) {
      window.location.hash = item.href;
    }
  };

  useEffect(() => {
    const activeItem = filteredItems[safeActiveIndex];
    if (!activeItem) {
      return;
    }
    itemRefs.current.get(activeItem.id)?.scrollIntoView({ block: "nearest" });
  }, [filteredItems, safeActiveIndex]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.currentTarget.close("escape");
      return;
    }
    if (filteredItems.length === 0) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (event.key === "Enter") {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === "BUTTON" && target.getAttribute("type") === "submit") {
        return;
      }
      const chosen = filteredItems[safeActiveIndex];
      if (chosen) {
        event.preventDefault();
        executeItem(chosen);
      }
    }
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) {
      event.currentTarget.close("backdrop");
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onKeyDown={handleKeyDown}
      onClick={handleBackdropClick}
      className="m-auto w-[min(94dvw,38rem)] overflow-hidden rounded-3xl border border-line/80 bg-card p-0 text-ink shadow-2xl"
    >
      <div className="flex max-h-[78dvh] flex-col">
        <div className="flex items-center gap-3 border-b border-line/65 px-5 py-3.5 transition-colors focus-within:border-brand/40">
          <Search className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <h2 id={titleId} className="visually-hidden">
            Ir rápido a cualquier día o sección
          </h2>
          <label htmlFor={inputId} className="visually-hidden">
            Buscar día, tema o sección
          </label>
          <input
            ref={searchInputRef}
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Ir a un día, tema base, simulacro o ajuste..."
            autoComplete="off"
            spellCheck={false}
            className="quick-jump-input min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <form method="dialog">
            <button
              type="submit"
              value="close"
              aria-label="Cerrar búsqueda rápida"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted/70 text-ink-muted transition-colors hover:bg-muted hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <div className="subtle-scrollbar flex-1 overflow-y-auto px-3 py-3">
          {groupedSections.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">
              No encontramos resultados para “{query}”.
            </p>
          ) : (
            <div className="space-y-4">
              {groupedSections.map(({ group, items }) => (
                <section key={group} aria-label={group}>
                  <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    {group}
                  </p>
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      const flatIndex = indexById.get(item.id) ?? 0;
                      const isActive = flatIndex === safeActiveIndex;
                      const statusMeta = item.status ? STUDY_STATUS_META[item.status] : null;
                      const StatusIcon = statusMeta?.Icon;

                      return (
                        <button
                          key={item.id}
                          ref={(el) => {
                            if (el) {
                              itemRefs.current.set(item.id, el);
                            } else {
                              itemRefs.current.delete(item.id);
                            }
                          }}
                          type="button"
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={() => executeItem(item)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors",
                            isActive ? "bg-brand-soft/75 text-ink" : "text-ink hover:bg-muted/60",
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={cn(
                                "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors",
                                isActive
                                  ? "bg-card text-brand shadow-xs"
                                  : "bg-muted/75 text-ink-muted",
                              )}
                            >
                              {renderGroupIcon(item.group, item.id)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                              <p className="truncate text-xs text-ink-muted">{item.subtitle}</p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {item.badgeText ? (
                              <span className="hidden text-[11px] font-medium text-ink-muted tabular-nums sm:inline">
                                {item.badgeText}
                              </span>
                            ) : null}
                            {StatusIcon && statusMeta ? (
                              <span
                                title={statusMeta.labelEs}
                                className={cn(
                                  "inline-flex items-center",
                                  item.status === "mastered"
                                    ? "text-ok-fg"
                                    : item.status === "in_review"
                                      ? "text-warn-fg"
                                      : "text-ink-muted/50",
                                )}
                              >
                                <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                <span className="visually-hidden">{statusMeta.labelEs}</span>
                              </span>
                            ) : null}
                            <ArrowRight
                              className={cn(
                                "h-3.5 w-3.5 transition-opacity",
                                isActive ? "text-brand opacity-100" : "opacity-0",
                              )}
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line/65 bg-muted/35 px-5 py-2.5 text-[11px] text-ink-muted">
          <span>
            <kbd className="rounded bg-card px-1.5 py-0.5 font-mono text-ink shadow-xs">↑↓</kbd>{" "}
            mover ·{" "}
            <kbd className="rounded bg-card px-1.5 py-0.5 font-mono text-ink shadow-xs">Enter</kbd>{" "}
            abrir
          </span>
          <span>
            <kbd className="rounded bg-card px-1.5 py-0.5 font-mono text-ink shadow-xs">Esc</kbd>{" "}
            cerrar
          </span>
        </div>
      </div>
    </dialog>
  );
}
