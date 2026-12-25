import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: "",
  };

  public static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error ? error.message : "Error inesperado en la sesión de estudio.",
    };
  }

  public override componentDidCatch(_error: unknown, _info: ErrorInfo): void {
    // Boundary handles recovery gracefully in UI without leaking internals
  }

  private handleSafeReload = () => {
    this.setState({ hasError: false, errorMessage: "" });
    window.location.hash = "#/dashboard";
  };

  private handleFullReload = () => {
    this.setState({ hasError: false, errorMessage: "" });
    window.location.reload();
  };

  public override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="mx-auto flex min-h-dvh max-w-xl items-center px-4 py-12">
        <div role="alert" className="ocean-card w-full rounded-2xl p-7">
          <div className="flex items-center gap-3 text-err-fg">
            <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h1 className="text-lg font-bold">Ocurrió un inconveniente inesperado</h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Tu avance sigue guardado en tu cuenta. Puedes volver al inicio o recargar la página para
            continuar tu estudio sin problemas.
          </p>
          {import.meta.env.DEV && this.state.errorMessage ? (
            <p className="mt-3 rounded-xl bg-muted px-3 py-2 font-mono text-xs text-ink-muted">
              {this.state.errorMessage}
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={this.handleSafeReload}
              className="ocean-primary-btn inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              Volver al inicio
            </button>
            <button
              type="button"
              onClick={this.handleFullReload}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-card px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-line-strong hover:bg-muted/60"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Recargar página
            </button>
          </div>
        </div>
      </main>
    );
  }
}
