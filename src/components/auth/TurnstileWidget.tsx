import { useEffect, useRef } from "react";

interface TurnstileRenderOptions {
  readonly sitekey: string;
  readonly theme?: "auto" | "light" | "dark";
  readonly callback: (token: string) => void;
  readonly "expired-callback"?: () => void;
  readonly "error-callback"?: () => void;
}

interface TurnstileGlobalApi {
  readonly render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  readonly reset: (widgetId?: string) => void;
  readonly remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileGlobalApi;
  }
}

const TURNSTILE_SCRIPT_ID = "road-to-b2-turnstile-script";
const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let turnstileLoadPromise: Promise<TurnstileGlobalApi> | null = null;

function ensureTurnstileScript(): Promise<TurnstileGlobalApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile requires a browser environment"));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileLoadPromise) {
    return turnstileLoadPromise;
  }

  turnstileLoadPromise = new Promise<TurnstileGlobalApi>((resolve, reject) => {
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID);
    if (existing instanceof HTMLScriptElement) {
      existing.addEventListener("load", () => {
        if (window.turnstile) {
          resolve(window.turnstile);
        } else {
          turnstileLoadPromise = null;
          reject(new Error("Turnstile API unavailable after script load"));
        }
      });
      existing.addEventListener("error", () => {
        turnstileLoadPromise = null;
        reject(new Error("Failed to load Cloudflare Turnstile"));
      });
      return;
    }

    const script = document.createElement("script");
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.turnstile) {
        resolve(window.turnstile);
      } else {
        turnstileLoadPromise = null;
        reject(new Error("Turnstile API unavailable"));
      }
    };
    script.onerror = () => {
      turnstileLoadPromise = null;
      reject(new Error("Failed to load Cloudflare Turnstile"));
    };
    document.head.appendChild(script);
  });

  return turnstileLoadPromise;
}

export interface TurnstileWidgetProps {
  readonly siteKey: string;
  readonly resetSignal: number;
  readonly onTokenChange: (token: string | null) => void;
  readonly onLoadError?: () => void;
}

export function TurnstileWidget({
  siteKey,
  resetSignal,
  onTokenChange,
  onLoadError,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const onLoadErrorRef = useRef(onLoadError);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
    onLoadErrorRef.current = onLoadError;
  }, [onLoadError, onTokenChange]);

  useEffect(() => {
    let cancelled = false;

    void ensureTurnstileScript()
      .then((api) => {
        if (cancelled || !containerRef.current) {
          return;
        }
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: siteKey,
          theme: "auto",
          callback: (token) => {
            onTokenChangeRef.current(token);
          },
          "expired-callback": () => {
            onTokenChangeRef.current(null);
          },
          "error-callback": () => {
            onTokenChangeRef.current(null);
            onLoadErrorRef.current?.();
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          onTokenChangeRef.current(null);
          onLoadErrorRef.current?.();
        }
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore teardown errors if DOM node already detached
        }
      }
      widgetIdRef.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetSignal > 0 && widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        onTokenChangeRef.current(null);
      } catch {
        // Ignore reset race during unmount
      }
    }
  }, [resetSignal]);

  return (
    <div className="flex flex-col items-start gap-1">
      <div ref={containerRef} />
    </div>
  );
}
