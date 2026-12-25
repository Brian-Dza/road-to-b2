import { BookOpenCheck, CloudOff, LogOut, RefreshCw, Settings } from "lucide-react";
import { useAuth } from "@/context/auth-context.tsx";
import type { AppRoute } from "@/lib/router.ts";
import { cn } from "@/lib/utils.ts";

export interface AppHeaderProps {
  readonly route: AppRoute;
  readonly onOpenSettings: () => void;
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

export function AppHeader({ route, onOpenSettings }: AppHeaderProps) {
  const { profile, cloudSyncState, signOut } = useAuth();

  const isDashboardActive = route.kind === "dashboard" || route.kind === "day";
  const isFoundationsActive = route.kind === "foundations";
  const isMocksActive = route.kind === "mocks" || route.kind === "mock";
  const isVocabularyActive = route.kind === "vocabulary";

  const displayName = profile?.displayName ?? "Estudiante";
  const firstName = displayName.trim().split(/\s+/)[0] ?? displayName;
  const initials = computeInitials(displayName);

  const navLinkClass = (active: boolean) =>
    cn(
      "inline-flex min-h-10 items-center rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
      active
        ? "bg-brand-soft text-brand font-semibold"
        : "text-ink-muted hover:bg-muted/70 hover:text-ink",
    );

  return (
    <header className="ocean-header-glass sticky top-0 z-30 border-b border-line/60">
      <a
        href="#main-content"
        className="visually-hidden focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-on-brand focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>

      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <a
          href="#/dashboard"
          className="inline-flex min-h-10 items-center gap-2.5 rounded-xl text-ink transition-colors hover:text-brand"
        >
          <span className="ocean-brand-tile inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
            <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-bold tracking-tight">Road to B2</span>
        </a>

        <nav aria-label="Principal" className="flex flex-wrap items-center gap-1">
          <a
            href="#/dashboard"
            aria-current={route.kind === "dashboard" ? "page" : undefined}
            className={navLinkClass(isDashboardActive)}
          >
            Plan
          </a>
          <a
            href="#/foundations"
            aria-current={isFoundationsActive ? "page" : undefined}
            className={navLinkClass(isFoundationsActive)}
          >
            Base A1–B1
          </a>
          <a
            href="#/mocks"
            aria-current={route.kind === "mocks" ? "page" : undefined}
            className={navLinkClass(isMocksActive)}
          >
            Simulacros
          </a>
          <a
            href="#/vocabulary"
            aria-current={isVocabularyActive ? "page" : undefined}
            className={navLinkClass(isVocabularyActive)}
          >
            Vocabulario
          </a>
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
            onClick={onOpenSettings}
            aria-label="Ajustes y respaldo"
            title="Ajustes de cuenta"
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-muted/70 py-1 pr-3 pl-1.5 text-xs font-medium text-ink transition-colors hover:bg-brand-soft/80 hover:text-brand"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-card text-[11px] font-bold text-brand shadow-xs"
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
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-err-bg hover:text-err-fg"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
