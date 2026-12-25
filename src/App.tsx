import { AlertTriangle, BookOpenCheck, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { AppHeader } from "@/components/layout/app-header.tsx";
import { SettingsDialog } from "@/components/layout/settings-dialog.tsx";
import { ErrorBoundary } from "@/components/ui/error-boundary.tsx";
import { AuthProvider, useAuth } from "@/context/auth-context.tsx";
import { ProgressProvider, useProgress } from "@/context/progress-context.tsx";
import { curriculumRegistry } from "@/data/curriculum-registry.ts";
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
      return "Road to B2 · Bootcamp Intensivo de 15 Días para iTEP Academic-Plus";
    case "auth":
      return route.mode === "signup"
        ? "Crear Cuenta Personal | Road to B2 iTEP"
        : "Iniciar Sesión | Road to B2 iTEP";
    case "dashboard":
      return "Roadmap 15 Días B2 | Road to B2 iTEP";
    case "foundations": {
      if (route.moduleId) {
        const mod = curriculumRegistry.foundationModules.find((m) => m.id === route.moduleId);
        if (mod) {
          return `${mod.cefrLevel}: ${mod.title} | Cimientos Road to B2`;
        }
      }
      return "Cimientos A1–B1 y Diagnóstico | Road to B2 iTEP";
    }
    case "day": {
      const day = curriculumRegistry.roadmapDays.find((d) => d.dayNumber === route.dayNumber);
      return day
        ? `Día ${day.dayNumber}: ${day.title} | Road to B2 iTEP`
        : `Día ${route.dayNumber} | Road to B2 iTEP`;
    }
    case "mocks":
      return "Simulacros Oficiales 80 min | Road to B2 iTEP";
    case "mock":
      return route.mockExamId === "mock-mid-day08"
        ? "Simulacro Intermedio #1 (80 min) | Road to B2 iTEP"
        : "Simulacro Final #2 (80 min) | Road to B2 iTEP";
    case "vocabulary":
      return route.dayFilter
        ? `Día ${route.dayFilter} · Vocabulario Inteligente Byme Lenguage | Road to B2`
        : "Vocabulario Inteligente · Byme Lenguage | Road to B2 iTEP";
  }
}

function AuthenticatedWorkspace({ route }: { readonly route: AppRoute }) {
  const { recoveredFromCorruption } = useProgress();
  const settingsDialogRef = useRef<HTMLDialogElement | null>(null);

  const handleOpenSettings = useCallback(() => {
    const dialogEl = settingsDialogRef.current;
    if (dialogEl && !dialogEl.open) {
      dialogEl.showModal();
    }
  }, []);

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <AppHeader route={route} onOpenSettings={handleOpenSettings} />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 py-7 focus:outline-none sm:px-6 lg:px-8"
      >
        {recoveredFromCorruption ? (
          <div
            role="status"
            className="mb-6 flex items-center gap-2.5 rounded-2xl border border-warn-border/45 bg-warn-bg px-4 py-3 text-xs font-medium text-warn-fg"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Detectamos un inconveniente con los datos guardados localmente y restauramos un estado
              limpio.
            </span>
          </div>
        ) : null}

        {route.kind === "dashboard" ? <DashboardPage /> : null}

        {route.kind === "foundations" ? <FoundationsPage initialModuleId={route.moduleId} /> : null}

        {route.kind === "day" ? (
          <DayStudyPage dayNumber={route.dayNumber} onOpenSettings={handleOpenSettings} />
        ) : null}

        {route.kind === "mocks" ? <MockExamPage onOpenSettings={handleOpenSettings} /> : null}

        {route.kind === "mock" ? (
          <MockExamPage activeMockExamId={route.mockExamId} onOpenSettings={handleOpenSettings} />
        ) : null}

        {route.kind === "vocabulary" ? (
          <VocabularyPage initialDayFilter={route.dayFilter} onOpenSettings={handleOpenSettings} />
        ) : null}
      </main>

      <footer className="mt-14 border-t border-line/80 bg-card/70 py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-ink-muted sm:px-6 lg:px-8">
          <span>Road to B2 · Plan intensivo de 15 días para iTEP Academic-Plus</span>
          <span>Tu progreso se sincroniza automáticamente en tu cuenta</span>
        </div>
      </footer>

      <SettingsDialog dialogRef={settingsDialogRef} />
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
