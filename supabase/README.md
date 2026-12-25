# Supabase Security & Deployment Runbook — Road to B2

Esta carpeta versiona la arquitectura de seguridad del backend de Supabase para eliminar el punto ciego de auditoría y retirar la Edge Function privilegiada heredada (`register-user`).

## 1. Aplicar la migración SQL y políticas RLS

Con la CLI de Supabase vinculada a tu proyecto (`supabase link --project-ref <ref>`), o ejecutando el archivo directamente en el **SQL Editor** de Supabase Dashboard:

```bash
supabase db push
```

La migración [`migrations/20261224000001_security_hardening_rls.sql`](migrations/20261224000001_security_hardening_rls.sql) es idempotente y aplica:

- **`ENABLE` + `FORCE ROW LEVEL SECURITY`** sobre `public.user_profiles` y `public.user_study_progress`.
- Revocación total de permisos al rol `anon` y `PUBLIC`; acceso `SELECT/INSERT/UPDATE/DELETE` restringido únicamente a `authenticated` cuando `auth.uid() = user_id` (`USING` y `WITH CHECK`).
- Restricciones `CHECK` en PostgreSQL contra _Storage Bomb_ (`progress_payload <= 2 MB`, `encrypted_gemini_key <= 8 KB`), validación de rangos y bloqueo explícito de cualquier campo `settings.geminiApiKey` en texto plano dentro de `user_study_progress`.
- Trigger `set_updated_at()` para sincronización multi-dispositivo basada en marcas de tiempo del servidor.
- Trigger `handle_new_user()` (`SECURITY DEFINER`, `SET search_path = pg_catalog, public`) que aprovisiona automáticamente `user_profiles` y `user_study_progress` al registrarse con `supabase.auth.signUp()`.

## 2. Retirar la Edge Function heredada `register-user`

El cliente ahora utiliza `supabase.auth.signUp()` nativo con flujo **PKCE** y verificación de correo. Elimina la función heredada que utilizaba `service_role` para auto-confirmar cuentas:

```bash
supabase functions delete register-user
```

## 3. Configuración obligatoria en Supabase Dashboard -> Authentication

1. **URL Configuration:**
   - **Site URL:** tu dominio productivo de Vercel (ej. `https://road-to-b2.vercel.app`).
   - **Redirect URLs:** agrega únicamente tu dominio de Vercel (y `http://127.0.0.1:4173` / `http://localhost:5173` solo en entornos de prueba). Retira `https://brian-dza.github.io/road-to-b2/`.
2. **Email Provider:**
   - Activa **Confirm email** (`enable_confirmations = true`) para impedir _account squatting / pre-hijacking_.
   - Activa **Secure email change** y **Secure password change**.
   - Requisito de contraseña mínimo: **8 caracteres** (mayúsculas, minúsculas y dígitos).
3. **Attack Protection (Cloudflare Turnstile):**
   - Activa **Enable Captcha protection**, selecciona **Cloudflare Turnstile** y pega tu **Secret Key**.
   - Configura la **Site Key** pública correspondiente en Vercel bajo `VITE_TURNSTILE_SITE_KEY`.
4. **Limpieza de políticas RLS previas:**
   - Verifica en _Database -> Policies_ que no queden políticas antiguas con nombres distintos que otorguen acceso más amplio que `auth.uid() = user_id`.
