# Road to B2 — iTEP Academic-Plus 15-Day Bootcamp

Aplicación web de entrenamiento intensivo diseñada para llevar a un estudiante desde nivel **MCER B1** hasta **B2 sólido (puntaje iTEP >= 3.5, meta segura 3.8–4.4 / 6.0)** en un horizonte cerrado de **15 días**, con **cuentas independientes sincronizadas en la nube**.

- **Hosting productivo recomendado (Vercel):** origen dedicado aislado con cabeceras HTTP de seguridad estrictas en [`vercel.json`](vercel.json) (`Content-Security-Policy` sin comodines ni `unsafe-inline`, `HSTS preload`, `X-Frame-Options: DENY`, `COOP`, `CORP`, `Permissions-Policy`).
- **Base de datos y Auth (Supabase):** migraciones SQL, políticas estrictas de Row Level Security (`FORCE ROW LEVEL SECURITY`) y triggers versionados en [`supabase/`](supabase/README.md).

## Módulos Integrados

1. **Landing Page + Autenticación Multi-Dispositivo (Supabase Auth PKCE + PostgreSQL RLS):** Registro e inicio de sesión nativos con soporte de confirmación de correo electrónico, protección anti-bot opcional con **Cloudflare Turnstile**, aislamiento estricto por `auth.uid()`, ajustes personales de perfil y bóveda **AES-GCM-256 (`PBKDF2-SHA256` 600,000 iteraciones + AAD vinculado al usuario + `CryptoKey` no exportable en memoria)** para la Gemini API Key personal.
2. **Roadmap Principal B2 (15 Días / 3 Sprints):** Práctica diaria calibrada de 120 a 160 minutos cubriendo las 5 secciones oficiales de **iTEP Academic-Plus** (`Grammar`, `Listening` con toma única `1/1`, `Reading` con inserción `[A][B][C][D]`, `Writing` sin corrector ortográfico + evaluación híbrida con IA, y `Speaking` con `MediaRecorder` y temporizadores encadenados).
3. **Centro de Simulacros Oficiales (80 min):** Dos exámenes continuos completos sin pistas en los Días 8 y 14 con reporte estimado en escala oficial `0.0–6.0`.
4. **Cimientos Estructurales (`A1` a `B1`):** Test Diagnóstico calibrado de 30 preguntas y 6 cápsulas de remediación puntual para hispanohablantes.
5. **Vocabulario Inteligente · Byme Lenguage (`A1` a `C2` + SRS):** Banco académico híbrido con 60 tarjetas curadas con fonética IPA y audio neural `.mp3` repetible, tarjetas personalizadas (manuales o autocompletadas con Gemini `gemini-2.5-flash`) y Repetición Espaciada activa (SM-2).

## Despliegue en Producción (Vercel + Supabase)

1. **Conectar repositorio en Vercel:** Importa `Brian-Dza/road-to-b2` en Vercel (detecta automáticamente `vercel.json`, `pnpm install --frozen-lockfile` y `pnpm build`).
2. **Variables de entorno en Vercel:**
   - `VITE_SUPABASE_URL`: URL de tu proyecto Supabase.
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: clave publishable (`sb_publishable_...`) de Supabase.
   - `VITE_TURNSTILE_SITE_KEY` _(opcional, recomendada en producción)_: Site Key de Cloudflare Turnstile.
   - Si cambias de proyecto Supabase, actualiza también el origen exacto en `connect-src` dentro de `vercel.json`.
3. **Endurecer Supabase:** Aplica la migración SQL de `supabase/migrations/` y sigue el checklist en [`supabase/README.md`](supabase/README.md) (activar confirmación de correo, Cloudflare Turnstile y retirar cualquier Edge Function heredada `register-user`).
4. **Desactivar GitHub Pages heredado:** En GitHub (`Settings -> Pages`), desactiva el despliegue en `brian-dza.github.io/road-to-b2/` para evitar compartir origen web con otros repositorios.

## Desarrollo y Auditoría Local

```bash
cp .env.example .env
pnpm install --frozen-lockfile
pnpm dev

# Verificaciones de calidad, esquemas Zod, audios MP3 y seguridad
pnpm typecheck
pnpm lint
pnpm knip
pnpm validate:content
pnpm audit --audit-level=high

# Suite E2E completa en navegador Chromium real
pnpm test:e2e
```
