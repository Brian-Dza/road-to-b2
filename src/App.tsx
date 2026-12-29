import { AlertTriangle, BookOpenCheck, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/layout/app-header.tsx";
import { QuickJumpDialog } from "@/components/layout/quick-jump-dialog.tsx";
import { SettingsDialog } from "@/components/layout/settings-dialog.tsx";
import { ErrorBoundary } from "@/components/ui/error-boundary.tsx";
import { AuthProvider, useAuth } from "@/context/auth-context.tsx";
import { ProgressProvider, useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
import { getFriendlyDayMeta, getFriendlyFoundationMeta } from "@/lib/friendly-labels.ts";
import {
  type AppRoute,
  type AuthScreenMode,
  isProtectedAppRoute,
  useHashRoute,
} from "@/lib/router.ts";
import { AuthPage } from "@/pages/AuthPage.tsx";
import { DashboardPage } from "@/pages/DashboardPage.tsx";
import { DayStudyPage } from "@/pages/DayStudyPage.tsx";
import { FoundationsPage } from "@/pages/FoundationsPage.tsx";
import { LandingPage } from "@/pages/LandingPage.tsx";
import { MockExamPage } from "@/pages/MockExamPage.tsx";
import { VocabularyPage } from "@/pages/VocabularyPage.tsx";

function computeDocumentTitle(route: AppRoute): string {
  switch (route.kind) {
    case "landing":
      return "Road to B2 · Plan de 15 días para el examen iTEP";
    case "auth":
      return route.mode === "signup" ? "Crear cuenta | Road to B2" : "Iniciar sesión | Road to B2";
    case "dashboard":
      return "Tu plan de 15 días | Road to B2";
    case "foundations": {
      if (route.moduleId) {
        const mod = curriculumRegistry.foundationModules.find((m) => m.id === route.moduleId);
        if (mod) {
          const friendly = getFriendlyFoundationMeta(mod.id, mod.title, mod.subtitleEs);
          return `${mod.cefrLevel}: ${friendly.titleEs} | Base A1–B1 · Road to B2`;
        }
      }
      return "Base de inglés A1–B1 | Road to B2";
    }
    case "day": {
      const day = curriculumRegistry.roadmapDays.find((d) => d.dayNumber === route.dayNumber);
      if (day) {
        const friendly = getFriendlyDayMeta(day.dayNumber, day.title, day.subtitleEs);
        return `Día ${day.dayNumber}: ${friendly.titleEs} | Road to B2`;
      }
      return `Día ${route.dayNumber} | Road to B2`;
    }
    case "mocks":
      return "Simulacros de 80 minutos | Road to B2";
    case "mock":
      return route.mockExamId === "mock-mid-day08"
        ? "Simulacro Intermedio #1 (80 min) | Road to B2"
        : "Simulacro Final #2 (80 min) | Road to B2";
    case "vocabulary":
      return route.dayFilter
        ? `Vocabulario · Día ${route.dayFilter} | Road to B2`
        : "Vocabulario | Road to B2";
  }
}

function computeRouteTransitionKey(route: AppRoute): string {
  switch (route.kind) {
    case "day":
      return `day-${route.dayNumber}`;
    case "mock":
      return `mock-${route.mockExamId}`;
    case "foundations":
      return "foundations";
    case "vocabulary":
      return `vocabulary-${route.dayFilter ?? "all"}`;
    default:
      return route.kind;
  }
}

function AuthenticatedWorkspace({ route }: { readonly route: AppRoute }) {
  const { recoveredFromCorruption } = useProgress();
  const settingsDialogRef = useRef<HTMLDialogElement | null>(null);
  const quickJumpDialogRef = useRef<HTMLDialogElement | null>(null);
  const [quickJumpOpenSignal, setQuickJumpOpenSignal] = useState<number>(0);

  const handleOpenSettings = useCallback(() => {
    const dialogEl = settingsDialogRef.current;
    if (dialogEl && !dialogEl.open) {
      dialogEl.showModal();
    }
  }, []);

  const handleOpenQuickJump = useCallback(() => {
    const dialogEl = quickJumpDialogRef.current;
    if (dialogEl && !dialogEl.open) {
      dialogEl.showModal();
      setQuickJumpOpenSignal((prev) => prev + 1);
    }
  }, []);

  useEffect(() => {
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        const openDialog = document.querySelector("dialog[open]");
        if (openDialog && openDialog !== quickJumpDialogRef.current) {
          return;
        }
        event.preventDefault();
        if (openDialog === quickJumpDialogRef.current) {
          quickJumpDialogRef.current?.close("shortcut");
        } else {
          handleOpenQuickJump();
        }
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => {
      window.removeEventListener("keydown", handleShortcut);
    };
  }, [handleOpenQuickJump]);

  const routeTransitionKey = computeRouteTransitionKey(route);

  return (
    <div className="min-h-dvh bg-canvas pb-20 text-ink md:pb-0">
      <AppHeader
        route={route}
        onOpenSettings={handleOpenSettings}
        onOpenQuickJump={handleOpenQuickJump}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-8 focus:outline-none sm:px-6 lg:px-8 lg:py-10"
      >
        {recoveredFromCorruption ? (
          <div
            role="status"
            className="mb-6 flex items-center gap-2.5 rounded-2xl bg-warn-bg px-4 py-3 text-xs font-medium text-warn-fg"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Detectamos un inconveniente con los datos guardados localmente y restauramos un estado
              limpio.
            </span>
          </div>
        ) : null}

        <div key={routeTransitionKey} className="view-enter">
          {route.kind === "dashboard" ? <DashboardPage /> : null}

          {route.kind === "foundations" ? (
            <FoundationsPage initialModuleId={route.moduleId} />
          ) : null}

          {route.kind === "day" ? (
            <DayStudyPage
              key={route.dayNumber}
              dayNumber={route.dayNumber}
              onOpenSettings={handleOpenSettings}
            />
          ) : null}

          {route.kind === "mocks" ? <MockExamPage onOpenSettings={handleOpenSettings} /> : null}

          {route.kind === "mock" ? (
            <MockExamPage activeMockExamId={route.mockExamId} onOpenSettings={handleOpenSettings} />
          ) : null}

          {route.kind === "vocabulary" ? (
            <VocabularyPage
              initialDayFilter={route.dayFilter}
              onOpenSettings={handleOpenSettings}
            />
          ) : null}
        </div>
      </main>

      <footer className="mt-16 border-t border-line/60 py-6 pb-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-ink-muted sm:px-6 lg:px-8">
          <span>Road to B2 · Plan de 15 días para el examen iTEP</span>
          <span>Tu avance se guarda automáticamente</span>
        </div>
      </footer>

      <SettingsDialog dialogRef={settingsDialogRef} />
      <QuickJumpDialog
        dialogRef={quickJumpDialogRef}
        openSignal={quickJumpOpenSignal}
        onOpenSettings={handleOpenSettings}
      />
    </div>
  );
}

function AppRouterGate() {
  const { route, navigate } = useHashRoute();
  const {
    status,
    profile,
    initialProgress,
    hasUnsyncedLocalChangesOnBoot,
    recoveredFromCorruption,
    freezeCloudWritesOnBoot,
    setCloudSyncState,
    registerBeforeSignOutFlusher,
    handleUnauthorizedSession,
  } = useAuth();

  const intendedProtectedRouteRef = useRef<AppRoute | null>(null);

  useEffect(() => {
    document.title = computeDocumentTitle(route);
  }, [route]);

  useEffect(() => {
    if (status === "unauthenticated" && isProtectedAppRoute(route)) {
      intendedProtectedRouteRef.current = route;
      navigate({ kind: "auth", mode: "signin" });
      return;
    }

    if (status === "authenticated" && (route.kind === "landing" || route.kind === "auth")) {
      const pendingTarget = intendedProtectedRouteRef.current ?? { kind: "dashboard" };
      intendedProtectedRouteRef.current = null;
      navigate(pendingTarget);
    }
  }, [navigate, route, status]);

  const handleSwitchAuthMode = useCallback(
    (nextMode: AuthScreenMode) => {
      navigate({ kind: "auth", mode: nextMode });
    },
    [navigate],
  );

  const handleAuthenticatedSuccess = useCallback(() => {
    const target = intendedProtectedRouteRef.current ?? { kind: "dashboard" };
    intendedProtectedRouteRef.current = null;
    navigate(target);
  }, [navigate]);

  if (status === "loading") {
    return (
      <div className="ocean-hero-backdrop flex min-h-dvh flex-col items-center justify-center gap-3 bg-canvas px-4 text-ink">
        <div className="ocean-card inline-flex items-center gap-3 rounded-2xl px-5 py-4">
          <span className="ocean-brand-tile inline-flex h-8 w-8 items-center justify-center rounded-lg">
            <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <RefreshCw className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
          <span className="text-xs font-semibold">Cargando tu espacio de estudio...</span>
        </div>
      </div>
    );
  }

  if (status === "unauthenticated" || !profile) {
    if (route.kind === "auth") {
      return (
        <AuthPage
          mode={route.mode}
          onSwitchMode={handleSwitchAuthMode}
          onAuthenticated={handleAuthenticatedSuccess}
        />
      );
    }
    if (isProtectedAppRoute(route)) {
      return (
        <AuthPage
          mode="signin"
          onSwitchMode={handleSwitchAuthMode}
          onAuthenticated={handleAuthenticatedSuccess}
        />
      );
    }
    return <LandingPage />;
  }

  const effectiveWorkspaceRoute: AppRoute = isProtectedAppRoute(route)
    ? route
    : { kind: "dashboard" };

  return (
    <ProgressProvider
      key={profile.userId}
      userId={profile.userId}
      initialProgress={initialProgress}
      hasUnsyncedLocalChangesOnBoot={hasUnsyncedLocalChangesOnBoot}
      recoveredFromCorruption={recoveredFromCorruption}
      freezeCloudWritesOnBoot={freezeCloudWritesOnBoot}
      onCloudSyncStateChange={setCloudSyncState}
      onRegisterBeforeSignOutFlusher={registerBeforeSignOutFlusher}
      onUnauthorizedSession={handleUnauthorizedSession}
    >
      <AuthenticatedWorkspace route={effectiveWorkspaceRoute} />
    </ProgressProvider>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppRouterGate />
      </AuthProvider>
    </ErrorBoundary>
  );
}
