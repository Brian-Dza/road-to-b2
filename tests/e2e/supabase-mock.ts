import { randomUUID } from "node:crypto";
import type { BrowserContext, Page, Route } from "@playwright/test";

interface StoredAuthUser {
  readonly id: string;
  readonly email: string;
  password: string;
  userMetadata: Record<string, unknown>;
}

export class InMemorySupabaseBackend {
  public readonly usersByEmail = new Map<string, StoredAuthUser>();
  public readonly usersById = new Map<string, StoredAuthUser>();
  public readonly tokens = new Map<string, string>();
  public readonly profiles = new Map<string, Record<string, unknown>>();
  public readonly progressRows = new Map<string, Record<string, unknown>>();

  public requireEmailConfirmation = false;
  public failNextProfileUpdate = false;
  public lastLogoutScope: string | null = null;
  public authPasswordUpdateCalls = 0;

  private issueToken(userId: string): string {
    const token = `e2e-jwt-${randomUUID()}`;
    this.tokens.set(token, userId);
    return token;
  }

  private resolveBearerUser(route: Route): StoredAuthUser | null {
    const authHeader = route.request().headers().authorization ?? "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match?.[1]) {
      return null;
    }
    const userId = this.tokens.get(match[1]);
    if (!userId) {
      return null;
    }
    return this.usersById.get(userId) ?? null;
  }

  private buildSessionPayload(user: StoredAuthUser) {
    const accessToken = this.issueToken(user.id);
    const nowIso = new Date().toISOString();
    return {
      access_token: accessToken,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: `e2e-refresh-${randomUUID()}`,
      user: {
        id: user.id,
        aud: "authenticated",
        role: "authenticated",
        email: user.email,
        email_confirmed_at: nowIso,
        user_metadata: user.userMetadata,
        app_metadata: { provider: "email", providers: ["email"] },
        created_at: nowIso,
        updated_at: nowIso,
      },
    };
  }

  public async handleRoute(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method().toUpperCase();
    const path = url.pathname;

    const json = async (status: number, body: unknown) => {
      await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    };

    const parseJsonBody = (): Record<string, unknown> => {
      const raw = request.postData();
      if (!raw) {
        return {};
      }
      const parsed: unknown = JSON.parse(raw);
      return typeof parsed === "object" && parsed !== null
        ? (parsed as Record<string, unknown>)
        : {};
    };

    // 1. Auth: Sign Up
    if (path === "/auth/v1/signup" && method === "POST") {
      const body = parseJsonBody();
      const email = String(body.email ?? "")
        .trim()
        .toLowerCase();
      const password = String(body.password ?? "");
      const meta =
        typeof body.data === "object" && body.data !== null
          ? (body.data as Record<string, unknown>)
          : {};

      if (!email || password.length < 8) {
        await json(400, { error: "invalid_request", msg: "Invalid signup payload" });
        return;
      }

      if (this.usersByEmail.has(email)) {
        if (this.requireEmailConfirmation) {
          await json(200, {
            id: randomUUID(),
            email,
            identities: [],
            user_metadata: meta,
          });
          return;
        }
        await json(422, { msg: "User already registered" });
        return;
      }

      const id = randomUUID();
      const user: StoredAuthUser = {
        id,
        email,
        password,
        userMetadata: meta,
      };
      this.usersByEmail.set(email, user);
      this.usersById.set(id, user);

      const nowIso = new Date().toISOString();
      this.profiles.set(id, {
        user_id: id,
        display_name: typeof meta.display_name === "string" ? meta.display_name : "Estudiante iTEP",
        current_cefr: typeof meta.current_cefr === "string" ? meta.current_cefr : "B1",
        target_itep_score:
          typeof meta.target_itep_score === "number" ? meta.target_itep_score : 3.8,
        exam_date: null,
        daily_goal_minutes: 140,
        theme_preference: "system",
        bio_goal: "",
        vault_salt: typeof meta.vault_salt === "string" ? meta.vault_salt : null,
        encrypted_gemini_key: null,
        created_at: nowIso,
        updated_at: nowIso,
      });
      this.progressRows.set(id, {
        user_id: id,
        schema_version: 1,
        progress_payload: {},
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (this.requireEmailConfirmation) {
        await json(200, {
          user: {
            id,
            aud: "authenticated",
            role: "authenticated",
            email,
            user_metadata: meta,
            created_at: nowIso,
            updated_at: nowIso,
          },
          session: null,
        });
        return;
      }

      await json(200, this.buildSessionPayload(user));
      return;
    }

    // 2. Auth: Sign In (password grant)
    if (path === "/auth/v1/token" && method === "POST") {
      const body = parseJsonBody();
      const email = String(body.email ?? "")
        .trim()
        .toLowerCase();
      const password = String(body.password ?? "");
      const user = this.usersByEmail.get(email);
      if (!user || user.password !== password) {
        await json(400, {
          error: "invalid_grant",
          error_description: "Invalid login credentials",
          msg: "Invalid login credentials",
        });
        return;
      }
      await json(200, this.buildSessionPayload(user));
      return;
    }

    // 3. Auth: Get Current User / Update Password
    if (path === "/auth/v1/user") {
      const user = this.resolveBearerUser(route);
      if (!user) {
        await json(401, { msg: "Invalid JWT" });
        return;
      }
      if (method === "GET") {
        await json(200, this.buildSessionPayload(user).user);
        return;
      }
      if (method === "PUT") {
        const body = parseJsonBody();
        if (typeof body.password === "string" && body.password.length >= 8) {
          this.authPasswordUpdateCalls += 1;
          user.password = body.password;
        }
        await json(200, this.buildSessionPayload(user).user);
        return;
      }
    }

    // 4. Auth: Logout
    if (path === "/auth/v1/logout" && method === "POST") {
      const scope = url.searchParams.get("scope") ?? "global";
      this.lastLogoutScope = scope;
      const authHeader = request.headers().authorization ?? "";
      const match = authHeader.match(/^Bearer\s+(.+)$/i);
      const currentToken = match?.[1];
      if (currentToken) {
        const userId = this.tokens.get(currentToken);
        if (scope === "others" && userId) {
          for (const [tok, uid] of this.tokens.entries()) {
            if (uid === userId && tok !== currentToken) {
              this.tokens.delete(tok);
            }
          }
        } else if (scope === "global" && userId) {
          for (const [tok, uid] of this.tokens.entries()) {
            if (uid === userId) {
              this.tokens.delete(tok);
            }
          }
        } else {
          this.tokens.delete(currentToken);
        }
      }
      await route.fulfill({ status: 204, body: "" });
      return;
    }

    // 5. PostgREST: user_profiles (strict RLS simulation)
    if (path === "/rest/v1/user_profiles") {
      const user = this.resolveBearerUser(route);
      if (!user) {
        await json(401, { code: "PGRST301", message: "JWT expired" });
        return;
      }

      const eqFilter = url.searchParams.get("user_id");
      if (eqFilter && eqFilter !== `eq.${user.id}`) {
        // Strict RLS: another user's row is never visible or mutable
        await json(method === "GET" ? 200 : 403, method === "GET" ? [] : { code: "42501" });
        return;
      }

      const accept = request.headers().accept ?? "";
      const wantsObject = accept.includes("application/vnd.pgrst.object+json");

      if (method === "GET") {
        const row = this.profiles.get(user.id) ?? null;
        if (wantsObject) {
          await json(200, row);
        } else {
          await json(200, row ? [row] : []);
        }
        return;
      }

      if (method === "PATCH" || method === "POST") {
        if (this.failNextProfileUpdate) {
          this.failNextProfileUpdate = false;
          await json(503, { code: "57014", message: "Simulated transient database outage" });
          return;
        }
        const body = parseJsonBody();
        const existing = this.profiles.get(user.id) ?? { user_id: user.id };
        const merged = {
          ...existing,
          ...body,
          user_id: user.id,
          updated_at: new Date().toISOString(),
        };
        this.profiles.set(user.id, merged);
        await json(200, wantsObject ? merged : [merged]);
        return;
      }
    }

    // 6. PostgREST: user_study_progress (strict RLS + size/plaintext-key constraint simulation)
    if (path === "/rest/v1/user_study_progress") {
      const user = this.resolveBearerUser(route);
      if (!user) {
        await json(401, { code: "PGRST301", message: "JWT expired" });
        return;
      }

      const eqFilter = url.searchParams.get("user_id");
      if (eqFilter && eqFilter !== `eq.${user.id}`) {
        await json(method === "GET" ? 200 : 403, method === "GET" ? [] : { code: "42501" });
        return;
      }

      const accept = request.headers().accept ?? "";
      const wantsObject = accept.includes("application/vnd.pgrst.object+json");

      if (method === "GET") {
        const row = this.progressRows.get(user.id) ?? null;
        if (wantsObject) {
          await json(200, row);
        } else {
          await json(200, row ? [row] : []);
        }
        return;
      }

      if (method === "POST" || method === "PATCH") {
        const body = parseJsonBody();
        const payload = body.progress_payload;
        if (typeof payload === "object" && payload !== null) {
          const serializedBytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
          if (serializedBytes > 2 * 1024 * 1024) {
            await json(400, { code: "23514", message: "progress_payload exceeds 2 MB constraint" });
            return;
          }
          const settings = (payload as Record<string, unknown>).settings;
          if (
            typeof settings === "object" &&
            settings !== null &&
            "geminiApiKey" in (settings as Record<string, unknown>)
          ) {
            await json(400, {
              code: "23514",
              message: "plaintext geminiApiKey forbidden in user_study_progress",
            });
            return;
          }
        }
        const existing = this.progressRows.get(user.id) ?? { user_id: user.id };
        const merged = {
          ...existing,
          ...body,
          user_id: user.id,
          updated_at: new Date().toISOString(),
        };
        this.progressRows.set(user.id, merged);
        await json(200, wantsObject ? merged : [merged]);
        return;
      }
    }

    await json(404, { message: `Unhandled mocked Supabase route: ${method} ${path}` });
  }
}

export async function attachSupabaseMock(
  target: Page | BrowserContext,
  backend: InMemorySupabaseBackend,
): Promise<void> {
  await target.route("https://*.supabase.co/**", (route) => backend.handleRoute(route));
}
