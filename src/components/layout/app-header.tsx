import {
  BookMarked,
  BookOpenCheck,
  Calendar,
  CloudOff,
  Layers,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  Timer,
} from "lucide-react";
import { useAuth } from "@/context/auth-context.tsx";
import type { AppRoute } from "@/lib/router.ts";
import { cn } from "@/lib/utils.ts";

export interface AppHeaderProps {
  readonly route: AppRoute;
  readonly onOpenSettings: () => void;
  readonly onOpenQuickJump: () => void;
}

function computeInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "U";
  }
  const first = parts[0]?.[0] ?? "U";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : (parts[0]?.[1] ?? "");
  return `${first}${second}`.toUpperCase();
}

export function AppHeader({ route, onOpenSettings, onOpenQuickJump }: AppHeaderProps) {
  const { profile, cloudSyncState, signOut } = useAuth();

  const isDashboardActive = route.kind === "dashboard" || route.kind === "day";
  const isFoundationsActive = route.kind === "foundations";
  const isMocksActive = route.kind === "mocks" || route.kind === "mock";
  const isVocabularyActive = route.kind === "vocabulary";

  const displayName = profile?.displayName ?? "Estudiante";
  const firstName = displayName.trim().split(/\s+/)[0] ?? displayName;
  const initials = computeInitials(displayName);

  const navItems = [
    {
      id: "plan",
      href: "#/dashboard",
      label: "Plan",
      active: isDashboardActive,
      ariaCurrent: route.kind === "dashboard" ? ("page" as const) : undefined,
      Icon: Calendar,
    },
    {
      id: "foundations",
      href: "#/foundations",
      label: "Base A1–B1",
      active: isFoundationsActive,
      ariaCurrent: isFoundationsActive ? ("page" as const) : undefined,
      Icon: Layers,
    },
    {
      id: "mocks",
      href: "#/mocks",
      label: "Simulacros",
      active: isMocksActive,
      ariaCurrent: route.kind === "mocks" ? ("page" as const) : undefined,
      Icon: Timer,
    },
    {
      id: "vocabulary",
      href: "#/vocabulary",
      label: "Vocabulario",
      active: isVocabularyActive,
      ariaCurrent: isVocabularyActive ? ("page" as const) : undefined,
      Icon: BookMarked,
    },
  ];

  return (
    <>
      <header className="ocean-header-glass sticky top-0 z-30 border-b border-line/60">
        <a
          href="#main-content"
          className="visually-hidden focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-on-brand focus:shadow-lg"
        >
          Saltar al contenido principal
        </a>

        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <a
            href="#/dashboard"
            className="inline-flex min-h-10 shrink-0 items-center gap-2.5 rounded-xl text-ink transition-colors hover:text-brand"
          >
            <span className="ocean-brand-tile inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
              <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight">Road to B2</span>
          </a>

          <nav
            aria-label="Principal"
            className="hidden items-center gap-0.5 rounded-full bg-muted/65 p-1 md:flex"
          >
            {navItems.map(({ id, href, label, active, ariaCurrent, Icon }) => (
              <a
                key={id}
                href={href}
                aria-current={ariaCurrent}
                className={cn(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3.5 py-1 text-xs transition-all",
                  active
                    ? "bg-card font-semibold text-ink shadow-xs"
                    : "font-medium text-ink-muted hover:text-ink",
                )}
              >
                <Icon
                  className={cn("h-3.5 w-3.5 shrink-0", active ? "text-brand" : "text-ink-muted")}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            {cloudSyncState === "offline" ? (
              <span
                title="Sin conexión · Guardado en este equipo"
                className="inline-flex items-center gap-1 rounded-full bg-warn-bg px-2.5 py-1 text-[11px] font-medium text-warn-fg"
              >
                <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Local</span>
              </span>
            ) : cloudSyncState === "syncing" ? (
              <span
                title="Guardando tus cambios..."
                className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-ink-muted"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                <span className="hidden sm:inline">Guardando</span>
              </span>
            ) : null}

            <button
              type="button"
              onClick={onOpenQuickJump}
              aria-label="Ir rápido"
              title="Ir rápido (Ctrl+K)"
              className="inline-flex min-h-9 items-center gap-2 rounded-full bg-muted/65 px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-brand-soft/75 hover:text-brand lg:px-3"
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Ir rápido</span>
              <kbd className="hidden rounded bg-card/85 px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted lg:inline">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Ajustes y respaldo"
              title="Ajustes de cuenta"
              className="inline-flex min-h-9 items-center gap-2 rounded-full bg-muted/65 py-1 pr-2.5 pl-1 text-xs font-medium text-ink transition-colors hover:bg-brand-soft/75 hover:text-brand"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-card text-[11px] font-semibold text-brand shadow-xs"
              >
                {initials}
              </span>
              <span className="hidden max-w-24 truncate sm:inline">{firstName}</span>
              <Settings className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                void signOut();
              }}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-err-bg hover:text-err-fg"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Navegación móvil"
        className="ocean-header-glass fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-line/60 px-2 py-1.5 md:hidden"
      >
        {navItems.map(({ id, href, label, active, ariaCurrent, Icon }) => (
          <a
            key={id}
            href={href}
            aria-current={ariaCurrent}
            className={cn(
              "flex min-h-12 min-w-16 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1 text-[11px] transition-colors",
              active ? "font-semibold text-brand" : "font-medium text-ink-muted hover:text-ink",
            )}
          >
            <Icon
              className={cn("h-4 w-4 shrink-0", active ? "text-brand" : "text-ink-muted")}
              aria-hidden="true"
            />
            <span className="leading-none">{label === "Base A1–B1" ? "Base" : label}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
