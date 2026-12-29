import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { day08 } from "../../src/data/days/day-08.ts";
import { countWords } from "../../src/lib/ai-evaluator.ts";
import { UserProgressSchema } from "../../src/schemas/progress.schema.ts";
import { attachSupabaseMock, InMemorySupabaseBackend } from "./supabase-mock.ts";

const WALKTHROUGH_SCREENSHOT_DIR =
  process.env.WALKTHROUGH_SCREENSHOT_DIR ?? join(process.cwd(), "test-results", "screenshots");
mkdirSync(WALKTHROUGH_SCREENSHOT_DIR, { recursive: true });

interface BrowserGuardian {
  readonly assertClean: () => void;
}

function attachStrictBrowserGuardian(
  page: Page,
  allowedConsolePatterns: readonly RegExp[] = [],
): BrowserGuardian {
  const failures: string[] = [];

  page.on("pageerror", (error) => {
    failures.push(`[pageerror] ${error.name}: ${error.message}`);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (!allowedConsolePatterns.some((pattern) => pattern.test(text))) {
        failures.push(`[console.error] ${text}`);
      }
    }
  });

  page.on("response", (response) => {
    const url = response.url();
    const isLocalOrigin =
      url.startsWith("http://127.0.0.1:4173") || url.startsWith("http://localhost:4173");
    if (isLocalOrigin && response.status() >= 400) {
      failures.push(`[HTTP ${response.status()}] ${url}`);
    }
  });

  return {
    assertClean: () => {
      expect(failures, `Se detectaron errores en navegador o red:\n${failures.join("\n")}`).toEqual(
        [],
      );
    },
  };
}

async function signUpFreshTestAccount(
  page: Page,
  displayName = "Estudiante E2E",
  sharedBackend?: InMemorySupabaseBackend,
): Promise<{
  readonly email: string;
  readonly password: string;
  readonly backend: InMemorySupabaseBackend;
}> {
  const backend = sharedBackend ?? new InMemorySupabaseBackend();
  await attachSupabaseMock(page, backend);

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `e2e-${uniqueSuffix}@roadtob2.test`;
  const password = "TestPasswordB2!2026";

  await page.goto("/#/signup");
  await page.locator("#signup-name").fill(displayName);
  await page.locator("#signup-email").fill(email);
  await page.locator("#signup-password").fill(password);
  await page.getByRole("button", { name: "Crear cuenta y empezar" }).click();
  await expect(
    page.getByRole("heading", { name: new RegExp(`Hola,\\s*${displayName}`) }),
  ).toBeVisible({
    timeout: 20_000,
  });

  return { email, password, backend };
}

test.describe("Road to B2 — Verificación E2E Integral en Chromium Real", () => {
  test("Escenario 1: Cimientos A1–B1, Test Diagnóstico con explicaciones en español y dominio de cápsula", async ({
    page,
  }) => {
    const guardian = attachStrictBrowserGuardian(page);

    await signUpFreshTestAccount(page, "Estudiante Escenario 1");

    await page.getByRole("link", { name: "Base A1–B1" }).click();
    await expect(page).toHaveURL(/#\/foundations$/);
    await expect(page.getByRole("heading", { name: "Base de inglés A1–B1" })).toBeVisible();

    // Responder #1 con acierto (diag-q01 -> C: "stays")
    await page.locator('label:has(input[name="diag-diag-q01"][value="C"])').click();
    await expect(page.getByText("Respuesta correcta (C)").first()).toBeVisible();
    await expect(
      page.getByText(
        /el núcleo del sujeto 'The main university library' es tercera persona singular/,
      ),
    ).toBeVisible();

    // Responder #2 con fallo deliberado (diag-q02 -> A: "does" en vez de B: "do")
    await page.locator('label:has(input[name="diag-diag-q02"][value="A"])').click();
    await expect(page.getByText("Elegiste A · Correcta: B")).toBeVisible();
    await expect(
      page.getByText(/'does' solo concuerda con sujetos en tercera persona singular/),
    ).toBeVisible();
    await expect(
      page.getByText(
        /las preguntas en Present Simple con verbo léxico en base \('submit'\) y sujeto plural/,
      ),
    ).toBeVisible();

    // Responder #3 con acierto (diag-q03 -> D: "agree")
    await page.locator('label:has(input[name="diag-diag-q03"][value="D"])').click();
    await expect(page.getByText("Respuesta correcta (D)").first()).toBeVisible();

    // Guardar diagnóstico
    await page.getByRole("button", { name: /Guardar diagnóstico \(3\/30\)/ }).click();

    await expect(page.getByRole("heading", { name: "Resultado de tu diagnóstico" })).toBeVisible();
    await expect(page.getByText(/Puntaje:\s*67%/)).toBeVisible();

    const recommendedCapsuleButton = page
      .getByRole("button", { name: /A1 · Orden de las frases y presente básico/ })
      .first();
    await expect(recommendedCapsuleButton).toBeVisible();

    // Captura 2: Base A1–B1 mostrando diagnóstico guardado y explicaciones en español
    await page.evaluate(() => window.scrollTo({ top: 320, behavior: "instant" }));
    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-foundations.png"),
    });

    // Abrir la cápsula recomendada a1-core-structures
    await recommendedCapsuleButton.click();
    await expect(page).toHaveURL(/#\/foundations\/a1-core-structures$/);
    await expect(
      page.getByRole("heading", { name: "Orden de las frases y presente básico" }).last(),
    ).toBeVisible();
    await expect(page.getByText("Regla esencial")).toBeVisible();
    await expect(page.getByText("Cómo te ayuda en el examen")).toBeVisible();
    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-foundations-detail.png"),
    });

    // Responder micro-quiz de la cápsula
    await page
      .locator('label:has(input[name="capsule-a1-core-structures-fm-a1-core-q01"][value="B"])')
      .click();
    await expect(page.getByText("Correcto (B)")).toBeVisible();

    await page
      .locator('label:has(input[name="capsule-a1-core-structures-fm-a1-core-q02"][value="A"])')
      .click();
    await expect(page.getByText("Correcto (A)")).toBeVisible();

    await page.getByRole("button", { name: "Revisar respuestas" }).click();
    await expect(page.getByText(/Resultado:\s*2\s*\/\s*5\s*aciertos/)).toBeVisible();

    // Marcar cápsula como Dominado y verificar actualización visual
    await page.getByRole("button", { name: "Marcar como dominado" }).click();

    const capsuleStatusGroup = page.getByRole("group", {
      name: "Estado de dominio para Orden de las frases y presente básico",
    });
    await expect(capsuleStatusGroup.getByRole("button", { name: "Dominado" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const capsuleSelectorCard = page
      .getByRole("tabpanel")
      .locator("button", { hasText: "Orden de las frases y presente básico" })
      .first();
    await expect(capsuleSelectorCard).toContainText("Dominado");

    guardian.assertClean();
  });

  test("Escenario 2: Roadmap Días 1–15, estados globales y los 5 Runners iTEP (Grammar, Listening MP3 1/1, Reading, Writing IA, Speaking MediaRecorder)", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const guardian = attachStrictBrowserGuardian(page);

    await signUpFreshTestAccount(page, "Estudiante Escenario 2");

    // 1. Verificar las 3 Etapas y las 15 filas de días completas
    await expect(page.getByRole("heading", { name: /Etapa 1 · Días 1 al 5/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Etapa 2 · Días 6 al 10/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Etapa 3 · Días 11 al 15/ })).toBeVisible();

    for (let dayNum = 1; dayNum <= 15; dayNum += 1) {
      const card = page.locator(`article[aria-labelledby="dashboard-day-title-${dayNum}"]`);
      await expect(card).toBeVisible();
      await expect(card).toContainText(`Día ${dayNum}`);
      await expect(card).toContainText(/1[2-8]\d min/);
    }

    // Cambiar estados en Dashboard: Pendiente -> En repaso -> Dominado y comprobar métricas
    const day1Select = page.getByLabel("Estado de dominio del Día 1", { exact: true });
    await expect(day1Select).toHaveValue("pending");

    await day1Select.selectOption("in_review");
    await expect(page.getByText("1 en repaso", { exact: true })).toBeVisible();

    await day1Select.selectOption("mastered");
    await expect(page.getByText("1 / 15", { exact: true })).toBeVisible();
    await expect(page.getByText("0 en repaso", { exact: true })).toBeVisible();

    await page.getByLabel("Estado de dominio del Día 2", { exact: true }).selectOption("in_review");
    await page.getByLabel("Estado de dominio del Día 3", { exact: true }).selectOption("mastered");
    await expect(page.getByText("2 / 15", { exact: true })).toBeVisible();
    await expect(page.getByText("1 en repaso", { exact: true })).toBeVisible();

    // Captura 1: Dashboard de 15 días con progreso activo
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-dashboard.png"),
    });

    // Probar paleta rápida (Ir rápido) y cerrar con Escape
    await page.getByRole("button", { name: "Ir rápido" }).click();
    const quickJumpDialog = page.locator("dialog[open]");
    await expect(quickJumpDialog).toBeVisible();
    await quickJumpDialog.getByPlaceholder(/Ir a un día/).fill("simulacro");
    await expect(quickJumpDialog.getByText("Simulacro Intermedio #1 (Día 8)")).toBeVisible();
    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-quick-jump.png"),
    });
    await page.keyboard.press("Escape");
    await expect(quickJumpDialog).toHaveCount(0);

    // 2. Entrar al Día 1 y validar las 5 habilidades oficiales iTEP
    await page.getByRole("link", { name: "Estudiar Día 1", exact: true }).click();
    await expect(page).toHaveURL(/#\/day\/1$/);
    await expect(
      page.getByRole("heading", {
        name: /Día 1: Frases complejas y lectura con intención/,
      }),
    ).toBeVisible();

    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-day01-grammar.png"),
    });

    // --- HABILIDAD 1: GRAMMAR (Part 1 + Part 2 con segmentos subrayados) ---
    await page.locator('label:has(input[name="grammar-d01-gram-p1-q01"][value="C"])').click();
    const gramQ1Article = page.locator("article", {
      has: page.locator('input[name="grammar-d01-gram-p1-q01"]'),
    });
    await gramQ1Article.getByRole("button", { name: "Comprobar respuesta" }).click();
    await expect(gramQ1Article).toContainText("Respuesta correcta (C)");
    await expect(gramQ1Article).toContainText("Clave iTEP:");

    // Part 2: clic directo sobre el segmento subrayado [A] Analyzing under ultraviolet light
    const gramQ6Article = page.locator("article", {
      has: page.locator('input[name="grammar-d01-gram-p2-q06"]'),
    });
    await gramQ6Article
      .getByRole("button", { name: /\[A\]\s*Analyzing under ultraviolet light/ })
      .click();
    await gramQ6Article.getByRole("button", { name: "Comprobar respuesta" }).click();
    await expect(gramQ6Article).toContainText("Respuesta correcta (A)");
    await expect(gramQ6Article).toContainText("Corrección:");
    await expect(gramQ6Article).toContainText("Analyzed under ultraviolet light");

    // --- HABILIDAD 2: LISTENING (HTTP 200, duración válida, bloqueo 1/1 y desbloqueo de transcripción) ---
    const directMp3Res = await page.request.get("/audio/day01-listening-p1.mp3");
    expect(directMp3Res.status()).toBe(200);
    expect(directMp3Res.headers()["content-type"]).toContain("audio/mpeg");
    expect((await directMp3Res.body()).byteLength).toBeGreaterThan(10_000);

    await page.getByRole("button", { name: "Siguiente: Listening" }).click();

    const firstTrackSection = page
      .locator("section", { hasText: "Reserve Desk Edition Discrepancy" })
      .first();
    const trackAudio = firstTrackSection.locator('audio[src="/audio/day01-listening-p1.mp3"]');
    await expect(trackAudio).toHaveCount(1);

    // Esperar a que cargue metadata real del MP3 (> 30s)
    await expect
      .poll(async () => {
        return trackAudio.evaluate((el) => {
          const audio = el as HTMLAudioElement;
          return Number.isFinite(audio.duration) ? audio.duration : 0;
        });
      })
      .toBeGreaterThan(30);

    // Antes de enviar respuestas, el <details> de transcripción NO está desbloqueado
    await expect(page.locator("details#transcript-day01-listening-p1")).toHaveCount(0);
    await expect(
      firstTrackSection.getByText(/La transcripción permanece oculta mientras respondes/),
    ).toBeVisible();

    // Reproducir pista en Modo Examen y completar la única toma
    await firstTrackSection
      .getByRole("button", { name: "Reproducir audio (1 sola escucha)" })
      .click();
    await expect(
      firstTrackSection.getByRole("button", {
        name: /Reproduciendo audio \(una sola escucha\)/,
      }),
    ).toBeVisible();

    // Adelantar internamente el elemento de audio al tramo final tras arrancar reproducción real
    await trackAudio.evaluate((el) => {
      const audio = el as HTMLAudioElement;
      if (Number.isFinite(audio.duration) && audio.duration > 1) {
        audio.currentTime = Math.max(0, audio.duration - 0.15);
      }
    });

    // Verificar bloqueo estricto 1/1 ANTES de enviar respuestas
    const lockedPlayButton = firstTrackSection.getByRole("button", {
      name: "1/1 reproducción consumida — condición real iTEP",
    });
    await expect(lockedPlayButton).toBeVisible({ timeout: 10_000 });
    await expect(lockedPlayButton).toBeDisabled();
    await expect(page.locator("details#transcript-day01-listening-p1")).toHaveCount(0);

    // Seleccionar respuesta y enviar bloque para desbloquear transcripción y explicaciones
    await firstTrackSection
      .locator('label:has(input[name="listening-d01-list-p1-q01"][value="B"])')
      .click();
    await firstTrackSection
      .getByRole("button", { name: "Enviar respuestas y ver transcripción" })
      .click();

    const unlockedTranscript = page.locator("details#transcript-day01-listening-p1");
    await expect(unlockedTranscript).toBeVisible();
    await expect(unlockedTranscript).toHaveAttribute("open", "");
    await expect(unlockedTranscript).toContainText("Student:");
    await expect(unlockedTranscript).toContainText("Librarian:");
    await expect(firstTrackSection).toContainText("Respuesta correcta (B)");
    await expect(firstTrackSection).toContainText("Clave del audio:");

    // --- HABILIDAD 3: READING (Pasaje académico con [A][B][C][D], sentenceToInsert y selección) ---
    await page.getByRole("tab", { name: /Reading/ }).click();

    const academicPassageSection = page.locator("#reading-passage-d01-read-p2");
    await expect(academicPassageSection).toBeVisible();
    await expect(
      academicPassageSection.getByRole("heading", {
        name: "Mycorrhizal Networks and Resource Allocation in Temperate Forests",
      }),
    ).toBeVisible();

    for (const marker of ["A", "B", "C", "D"] as const) {
      await expect(
        academicPassageSection.getByRole("button", {
          name: `Seleccionar posición de inserción [${marker}]`,
        }),
      ).toBeVisible();
    }

    await expect(academicPassageSection).toContainText(
      "Oración a insertar en [A], [B], [C] o [D]:",
    );
    await expect(academicPassageSection).toContainText(
      "In other words, detecting labeled carbon outside a donor tree does not prove that a neighboring seedling actually absorbs and utilizes it.",
    );

    // Seleccionar posición [D] directamente desde el marcador del pasaje + responder q01
    await academicPassageSection
      .getByRole("button", { name: "Seleccionar posición de inserción [D]" })
      .click();
    await expect(
      academicPassageSection.locator('input[name="reading-d01-read-p2-q05"][value="D"]'),
    ).toBeChecked();

    await academicPassageSection
      .locator('label:has(input[name="reading-d01-read-p2-q01"][value="B"])')
      .click();
    await page.getByRole("button", { name: "Comprobar Reading completo" }).click();
    await expect(academicPassageSection).toContainText("Respuesta correcta (D)");

    // Captura 3: Vista de estudio diario en Reading académico con marcadores [A]-[D] y análisis
    const insertQuestionCard = academicPassageSection.locator("article", {
      has: page.locator('input[name="reading-d01-read-p2-q05"]'),
    });
    await insertQuestionCard.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-day01-listening-reading.png"),
    });

    // --- HABILIDAD 4: WRITING (spellcheck="false", lang="en", timer en vivo, conteo exacto y portapapeles IA) ---
    await page.getByRole("tab", { name: /Writing/ }).click();

    const writingPart1Card = page
      .locator("section", { hasText: "Rescheduling an Honors Colloquium Presentation" })
      .first();
    const part1Textarea = writingPart1Card.getByLabel("Tu respuesta — Part 1 (inglés)");

    await expect(part1Textarea).toHaveAttribute("spellcheck", "false");
    await expect(part1Textarea).toHaveAttribute("lang", "en");
    await expect(part1Textarea).toHaveAttribute("autocorrect", "off");

    const sampleNote =
      "Dear Dr. Reynolds, I am writing regarding my colloquium presentation on Tuesday, November 12. Because my marine ecology professor scheduled a mandatory coastal sampling lab that afternoon, I cannot attend. Maya Lin, who presents on Thursday, November 14, has agreed to switch dates with me. Please let me know whether any form is required to update the program.";
    const expectedWords = countWords(sampleNote);
    expect(expectedWords).toBe(58);

    await part1Textarea.fill(sampleNote);

    // Comprobar conteo exacto y rango óptimo B2 (50–75 palabras)
    await expect(writingPart1Card.getByText(`${expectedWords} palabras`)).toBeVisible();
    await expect(writingPart1Card.getByText("En zona óptima B2 (50–75 palabras)")).toBeVisible();

    // Comprobar que el cronómetro de Writing descuenta tiempo en vivo (< 05:00)
    await expect
      .poll(
        async () => {
          const text = await writingPart1Card.textContent();
          const match = text?.match(/04:5\d/);
          return match ? match[0] : null;
        },
        { timeout: 5_000 },
      )
      .not.toBeNull();

    // Copiar prompt estructurado con rúbrica B2 al portapapeles y verificar contenido
    await writingPart1Card.getByRole("button", { name: "Copiar para evaluar con IA" }).click();
    await expect(
      writingPart1Card.getByRole("button", { name: "¡Copiado con rúbrica B2!" }),
    ).toBeVisible();

    const clipboardContent = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardContent).toContain("=== ENUNCIADO EXACTO DEL EXAMEN (PROMPT) ===");
    expect(clipboardContent).toContain("Dr. Reynolds, the Colloquium Coordinator");
    expect(clipboardContent).toContain("=== RESPUESTA DEL ESTUDIANTE (RAW EXAM TEXT) ===");
    expect(clipboardContent).toContain(sampleNote);
    expect(clipboardContent).toContain(`Conteo real del estudiante: ${expectedWords} palabras`);
    expect(clipboardContent).toContain("=== RÚBRICA OFICIAL iTEP ACADEMIC-PLUS");

    // Desplegar respuesta modelo B2 y capturar pantalla limpia de Writing + IA
    await writingPart1Card.locator("summary", { hasText: /Ver respuesta modelo B2/ }).click();
    await writingPart1Card.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-writing-ai.png"),
    });

    // --- HABILIDAD 5: SPEAKING (Prep countdown -> MediaRecorder activo -> auto-escucha <audio controls> + rúbrica) ---
    const speakMp3Res = await page.request.get("/audio/day01-speaking-p2.mp3");
    expect(speakMp3Res.status()).toBe(200);

    await page.getByRole("tab", { name: /Speaking/ }).click();

    const speakingPart1Card = page
      .locator("section", { hasText: "Mastering an Unfamiliar Academic or Technical Skill" })
      .first();

    await speakingPart1Card.getByRole("button", { name: "Iniciar preparación (30s)" }).click();
    await expect(speakingPart1Card.getByText(/Paso 1 de 2 · Preparación/)).toBeVisible();

    // Comprobar que la cuenta regresiva de preparación descuenta desde 00:30
    await expect
      .poll(
        async () => {
          const text = await speakingPart1Card.textContent();
          return Boolean(text?.includes("00:29") || text?.includes("00:28"));
        },
        { timeout: 4_000 },
      )
      .toBe(true);

    // Pasar a grabación activa con MediaRecorder (stream simulado de Chromium)
    await speakingPart1Card.getByRole("button", { name: "Grabar ahora (45s)" }).click();
    await expect(speakingPart1Card.getByText("Paso 2 de 2 · Grabando tu respuesta…")).toBeVisible();

    // Permitir que MediaRecorder acumule chunks reales antes de detener
    await page.waitForTimeout(650);
    await speakingPart1Card.getByRole("button", { name: "Detener y revisar" }).click();

    await expect(
      speakingPart1Card.getByText("Escucha tu grabación y revisa los criterios B2"),
    ).toBeVisible();

    const recordedPlaybackAudio = speakingPart1Card.locator(
      'audio[controls][aria-label*="Mastering an Unfamiliar Academic or Technical Skill"]',
    );
    await expect(recordedPlaybackAudio).toBeVisible();
    await expect(recordedPlaybackAudio).toHaveAttribute("src", /^blob:/);

    // Marcar criterios de la rúbrica oficial B2
    const rubricCheckboxes = speakingPart1Card.locator('input[type="checkbox"]');
    await rubricCheckboxes.nth(0).check();
    await rubricCheckboxes.nth(1).check();
    await expect(speakingPart1Card.getByText("Rúbrica: 2 / 4")).toBeVisible();

    // 3. Navegar a Día 8, Día 14 y Día 15 verificando carga sin errores
    const daySwitcher = page.getByLabel("Cambiar de día del plan");
    await daySwitcher.selectOption("8");
    await expect(page).toHaveURL(/#\/day\/8$/);
    await expect(
      page.getByRole("heading", { name: /Día 8: Primer simulacro completo/ }),
    ).toBeVisible();

    await daySwitcher.selectOption("14");
    await expect(page).toHaveURL(/#\/day\/14$/);
    await expect(page.getByRole("heading", { name: /Día 14:/ })).toBeVisible();

    await daySwitcher.selectOption("15");
    await expect(page).toHaveURL(/#\/day\/15$/);
    await expect(
      page.getByRole("heading", {
        name: /Día 15: Repaso ligero para el día del examen/,
      }),
    ).toBeVisible();

    guardian.assertClean();
  });

  test("Escenario 3: Simulacro Cronometrado Oficial (80 min) — 5 secciones sin pistas, reporte 0.0–6.0 e historial", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const guardian = attachStrictBrowserGuardian(page);

    await signUpFreshTestAccount(page, "Estudiante Escenario 3");
    await page.goto("/#/mocks");
    await expect(page.getByRole("heading", { name: "Simulacros de 80 minutos" })).toBeVisible();

    const midMockCard = page
      .locator("article", { hasText: "Simulacro Intermedio #1 (Día 8)" })
      .first();
    await midMockCard.getByRole("link", { name: "Iniciar Simulacro (80 min)" }).click();
    await expect(page).toHaveURL(/#\/mock\/mock-mid-day08$/);

    await page.getByRole("button", { name: "Comenzar simulacro (80:00)" }).click();

    // 1. Sección Grammar (10:00) — reloj corriendo y cero explicaciones reveladas
    await expect(page.getByText("Sección 1 de 5 · Grammar")).toBeVisible();
    await expect(page.getByText("Tiempo continuo")).toBeVisible();

    await expect
      .poll(
        async () => {
          const headerText = await page.locator("section.sticky").textContent();
          return Boolean(headerText?.includes("09:59") || headerText?.includes("09:58"));
        },
        { timeout: 4_000 },
      )
      .toBe(true);

    for (const q of day08.sections.grammar.questions.slice(0, 20)) {
      await page
        .locator(`label:has(input[name="grammar-${q.id}"][value="${q.correctOptionId}"])`)
        .click();
    }
    await expect(page.getByText("Clave iTEP:")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Comprobar/i })).toHaveCount(0);

    await page.getByRole("button", { name: "Avanzar a Listening" }).click();

    // 2. Sección Listening (20:00) — sin botón de envío ni transcripción revelada
    await expect(page.getByText("Sección 2 de 5 · Listening")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Enviar respuestas y ver transcripción/i }),
    ).toHaveCount(0);

    for (const item of day08.sections.listening.items) {
      for (const q of item.questions) {
        await page
          .locator(`label:has(input[name="listening-${q.id}"][value="${q.correctOptionId}"])`)
          .click();
      }
    }

    await page.getByRole("button", { name: "Avanzar a Reading" }).click();

    // 3. Sección Reading (20:00) — sin explicaciones durante el examen
    await expect(page.getByText("Sección 3 de 5 · Reading")).toBeVisible();
    for (const passage of day08.sections.reading.passages) {
      for (const q of passage.questions) {
        await page
          .locator(`label:has(input[name="reading-${q.id}"][value="${q.correctOptionId}"])`)
          .click();
      }
    }
    await expect(page.getByRole("button", { name: /Comprobar/i })).toHaveCount(0);

    await page.getByRole("button", { name: "Avanzar a Writing" }).click();

    // 4. Sección Writing (25:00) — sin corrector ni paneles de ayuda IA/modelo
    await expect(page.getByText("Sección 4 de 5 · Writing")).toBeVisible();
    await expect(page.getByRole("button", { name: /Copiar para evaluar con IA/i })).toHaveCount(0);

    const wTask1 = day08.sections.writing.tasks[0];
    const wTask2 = day08.sections.writing.tasks[1];
    if (wTask1) {
      await page.getByLabel("Tu respuesta — Part 1 (inglés)").fill(wTask1.modelAnswerB2);
    }
    if (wTask2) {
      await page.getByLabel("Tu respuesta — Part 2 (inglés)").fill(wTask2.modelAnswerB2);
    }

    await page.getByRole("button", { name: "Avanzar a Speaking" }).click();

    // 5. Sección Speaking (05:00) — grabación simulada + cierre del examen
    await expect(page.getByText("Sección 5 de 5 · Speaking")).toBeVisible();
    await expect(page.locator("summary", { hasText: /Ver respuesta modelo B2/i })).toHaveCount(0);

    const firstSpeakSection = page.locator("main section").nth(1);
    await firstSpeakSection.getByRole("button", { name: /Iniciar preparación/ }).click();
    await firstSpeakSection.getByRole("button", { name: /Grabar ahora/ }).click();
    await expect(firstSpeakSection.getByText("Paso 2 de 2 · Grabando tu respuesta…")).toBeVisible();
    await page.waitForTimeout(450);
    await firstSpeakSection.getByRole("button", { name: "Detener y revisar" }).click();
    await firstSpeakSection.locator('input[type="checkbox"]').nth(0).check();
    await firstSpeakSection.locator('input[type="checkbox"]').nth(1).check();
    await firstSpeakSection.locator('input[type="checkbox"]').nth(2).check();

    await page.getByRole("button", { name: "Finalizar y calificar" }).click();

    // Verificar reporte oficial 0.0–6.0 y desbloqueo de auditoría post-examen
    await expect(page.getByText(/Reporte Estimado iTEP/)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Puntaje estimado:\s*[3-6]\.\d\s*\/\s*6\.0/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Revisión de respuestas, explicaciones y transcripciones",
      }),
    ).toBeVisible();

    // Activar Modo Oscuro para tomar Captura 5 (Reporte 0.0–6.0 en Modo Oscuro)
    await page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const settingsDialog = page.locator("dialog[open]");
    await expect(settingsDialog).toBeVisible();
    await settingsDialog.getByRole("button", { name: "Oscuro", exact: true }).click();
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "dark");
    await settingsDialog.getByRole("button", { name: "Cerrar ajustes" }).click();
    await expect(settingsDialog).toHaveCount(0);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-mock-dark.png"),
    });

    // Comprobar persistencia en el Historial de Simulacros
    await page.getByRole("link", { name: "Volver a Simulacros" }).click();
    await expect(page).toHaveURL(/#\/mocks$/);
    await expect(page.getByRole("heading", { name: "Historial de simulacros (1)" })).toBeVisible();
    await expect(page.getByText(/\/\s*6\.0\s*·\s*B2/).first()).toBeVisible();

    guardian.assertClean();
  });

  test("Escenario 4: Persistencia intacta tras page.reload(), Modo Oscuro (<dialog>) y ciclo Exportar -> Reiniciar -> Importar JSON", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const guardian = attachStrictBrowserGuardian(page);

    // 1. Generar progreso real en los 5 dominios persistentes (días, cimientos, diagnóstico, writing, simulacro)
    await signUpFreshTestAccount(page, "Estudiante Escenario 4");
    await page.getByLabel("Estado de dominio del Día 1", { exact: true }).selectOption("mastered");
    await page.getByLabel("Estado de dominio del Día 2", { exact: true }).selectOption("in_review");

    // Diagnóstico + cápsula dominada
    await page.getByRole("link", { name: "Base A1–B1" }).click();
    await page.locator('label:has(input[name="diag-diag-q01"][value="C"])').click();
    await page.locator('label:has(input[name="diag-diag-q02"][value="A"])').click();
    await page.getByRole("button", { name: /Guardar diagnóstico \(2\/30\)/ }).click();
    await expect(page.getByText(/Puntaje:\s*50%/)).toBeVisible();

    await page
      .getByRole("button", { name: /A1 · Orden de las frases y presente básico/ })
      .first()
      .click();
    await page.getByRole("button", { name: "Marcar como dominado" }).click();

    // Borrador de Writing en Día 1
    await page.goto("/#/day/1");
    await page.getByRole("tab", { name: /Writing/ }).click();
    const persistedDraftText =
      "Dear Dr. Reynolds, I am writing to confirm whether Maya Lin and I may exchange our colloquium presentation slots next week due to a mandatory marine lab.";
    await page.getByLabel("Tu respuesta — Part 1 (inglés)").fill(persistedDraftText);

    // Simulacro registrado en historial
    await page.goto("/#/mock/mock-mid-day08");
    await page.getByRole("button", { name: "Comenzar simulacro (80:00)" }).click();
    const firstMockGram = day08.sections.grammar.questions[0];
    if (firstMockGram) {
      await page
        .locator(
          `label:has(input[name="grammar-${firstMockGram.id}"][value="${firstMockGram.correctOptionId}"])`,
        )
        .click();
    }
    await page.getByRole("button", { name: "Avanzar a Listening" }).click();
    await page.getByRole("button", { name: "Avanzar a Reading" }).click();
    await page.getByRole("button", { name: "Avanzar a Writing" }).click();
    await page.getByRole("button", { name: "Avanzar a Speaking" }).click();
    await page.getByRole("button", { name: "Finalizar y calificar" }).click();
    await expect(page.getByText(/Reporte Estimado iTEP/)).toBeVisible();

    // 2. Volver al Dashboard, ejecutar page.reload() y verificar persistencia 100% intacta
    await page.goto("/#/dashboard");
    await expect(page.getByText("1 / 15", { exact: true })).toBeVisible();
    await expect(page.getByText("1 en repaso", { exact: true })).toBeVisible();
    await expect(page.getByText("1 / 6", { exact: true })).toBeVisible();
    await expect(page.getByText(/Diagnóstico:\s*50%/)).toBeVisible();
    await expect(page.getByText("1 realizado", { exact: true })).toBeVisible();

    await page.reload();

    await expect(page.getByText("1 / 15", { exact: true })).toBeVisible();
    await expect(page.getByText("1 en repaso", { exact: true })).toBeVisible();
    await expect(page.getByText("1 / 6", { exact: true })).toBeVisible();
    await expect(page.getByText(/Diagnóstico:\s*50%/)).toBeVisible();
    await expect(page.getByText("1 realizado", { exact: true })).toBeVisible();

    // Verificar borrador de Writing tras reload
    await page.goto("/#/day/1");
    await page.getByRole("tab", { name: /Writing/ }).click();
    await expect(page.getByLabel("Tu respuesta — Part 1 (inglés)")).toHaveValue(persistedDraftText);

    // 3. Abrir <dialog> nativo de Ajustes, activar Modo Oscuro y verificar <meta name="color-scheme" content="dark">
    await page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible();

    await dialog.getByRole("button", { name: "Oscuro", exact: true }).click();
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "dark");

    const bodyBgDark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bodyBgDark).toBe("rgb(7, 21, 34)");

    // Configurar una Gemini API Key sintética tras recarga (confirmando contraseña en memoria)
    await dialog
      .getByLabel("Confirma tu contraseña para guardar una nueva clave en esta sesión")
      .fill("TestPasswordB2!2026");
    await dialog
      .getByLabel("Clave de Google AI Studio (opcional)")
      .fill("test-gemini-placeholder-key-0001");
    await dialog.getByRole("button", { name: "Guardar clave" }).click();
    await expect(dialog.getByText("Activa y protegida")).toBeVisible();

    // 4. Descargar respaldo .json (Exportar respaldo) y validar esquema con Zod (sin API key en claro)
    const downloadPromise = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Exportar respaldo" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("road-to-b2-backup.json");

    const backupFilePath = testInfo.outputPath("road-to-b2-backup.json");
    await download.saveAs(backupFilePath);

    const exportedRaw = readFileSync(backupFilePath, "utf8");
    expect(exportedRaw).not.toContain("test-gemini-placeholder-key-0001");
    const parsedBackup = UserProgressSchema.parse(JSON.parse(exportedRaw));
    expect(parsedBackup.settings.geminiApiKey).toBeUndefined();
    expect(parsedBackup.dayStatuses["1"]).toBe("mastered");
    expect(parsedBackup.dayStatuses["2"]).toBe("in_review");
    expect(parsedBackup.foundationStatuses["a1-core-structures"]).toBe("mastered");
    expect(parsedBackup.diagnosticAttempt?.scorePercent).toBe(50);
    expect(parsedBackup.writingDrafts["d01-writ-p1"]?.text).toBe(persistedDraftText);
    expect(parsedBackup.mockAttempts).toHaveLength(1);

    // 5. Ejecutar Reiniciar progreso y comprobar que todo vuelve a cero
    await dialog.getByRole("button", { name: "Reiniciar progreso" }).click();
    await dialog.getByRole("button", { name: "Confirmar reinicio" }).click();
    await expect(dialog.getByText("Tu progreso se reinició a su estado inicial.")).toBeVisible();

    await dialog.getByRole("button", { name: "Cerrar ajustes" }).click();
    await page.goto("/#/dashboard");

    await expect(page.getByText("0 / 15", { exact: true })).toBeVisible();
    await expect(page.getByText("0 en repaso", { exact: true })).toBeVisible();
    await expect(page.getByText("0 / 6", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Hacer diagnóstico A1–B1" })).toBeVisible();

    // 6. Re-importar el archivo .json descargado y comprobar restauración completa
    await page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const reopenedDialog = page.locator("dialog[open]");
    await expect(reopenedDialog).toBeVisible();

    const fileChooserPromise = page.waitForEvent("filechooser");
    await reopenedDialog.getByRole("button", { name: "Importar respaldo" }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(backupFilePath);

    await expect(
      reopenedDialog.getByText(
        "Respaldo restaurado correctamente. Todo tu progreso ha sido sincronizado.",
      ),
    ).toBeVisible();
    await reopenedDialog.getByRole("button", { name: "Cerrar ajustes" }).click();

    await expect(page.getByText("1 / 15", { exact: true })).toBeVisible();
    await expect(page.getByText("1 en repaso", { exact: true })).toBeVisible();
    await expect(page.getByText("1 / 6", { exact: true })).toBeVisible();
    await expect(page.getByText(/Diagnóstico:\s*50%/)).toBeVisible();
    await expect(page.getByText("1 realizado", { exact: true })).toBeVisible();

    await page.goto("/#/day/1");
    await page.getByRole("tab", { name: /Writing/ }).click();
    await expect(page.getByLabel("Tu respuesta — Part 1 (inglés)")).toHaveValue(persistedDraftText);

    guardian.assertClean();
  });

  test("Escenario 5: Vocabulario Inteligente · Byme Lenguage — Audio neural repetible, sesión SRS, palabra propia C1, respaldo JSON y 6.ª pestaña opcional diaria", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const guardian = attachStrictBrowserGuardian(page);

    // 1. Navegar desde la tarjeta de Vocabulario del Dashboard hacia #/vocabulary
    await signUpFreshTestAccount(page, "Estudiante Escenario 5");
    await expect(page.getByRole("heading", { name: "Vocabulario" })).toBeVisible();
    await expect(page.getByText("0 / 60", { exact: true })).toBeVisible();
    await expect(page.getByText("60 por repasar", { exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Practicar vocabulario" }).click();
    await expect(page).toHaveURL(/#\/vocabulary$/);
    await expect(page.getByRole("heading", { name: "Vocabulario" })).toBeVisible();

    // 2. Verificar pista neural .mp3 de vocabulario y reproducción repetible ilimitada (sin candado 1/1)
    const vocabMp3Res = await page.request.get("/audio/vocab-d01-corroborate.mp3");
    expect(vocabMp3Res.status()).toBe(200);
    expect(vocabMp3Res.headers()["content-type"]).toContain("audio/mpeg");
    expect((await vocabMp3Res.body()).byteLength).toBeGreaterThan(10_000);

    const flashcardArticle = page.locator(
      'article[aria-labelledby="flashcard-term-vocab-d01-corroborate"]',
    );
    await expect(flashcardArticle).toBeVisible();

    const vocabAudio = flashcardArticle.locator('audio[src="/audio/vocab-d01-corroborate.mp3"]');
    await expect(vocabAudio).toHaveCount(1);
    await expect
      .poll(async () => {
        return vocabAudio.evaluate((el) => {
          const audio = el as HTMLAudioElement;
          return Number.isFinite(audio.duration) ? audio.duration : 0;
        });
      })
      .toBeGreaterThan(3);

    // Toma #1 completa
    const playPronunciationBtn = flashcardArticle.getByRole("button", {
      name: "Escuchar pronunciación y ejemplo de corroborate",
    });
    await playPronunciationBtn.click();
    await expect(
      flashcardArticle.getByRole("button", { name: "Detener pronunciación de corroborate" }),
    ).toBeVisible();

    await vocabAudio.evaluate((el) => {
      const audio = el as HTMLAudioElement;
      if (Number.isFinite(audio.duration) && audio.duration > 0.5) {
        audio.currentTime = Math.max(0, audio.duration - 0.1);
      }
    });

    // Tras finalizar la toma #1, el botón sigue habilitado y permite una toma #2
    await expect(playPronunciationBtn).toBeVisible({ timeout: 8_000 });
    await expect(playPronunciationBtn).toBeEnabled();
    await playPronunciationBtn.click();
    const stopPronunciationBtn = flashcardArticle.getByRole("button", {
      name: "Detener pronunciación de corroborate",
    });
    await expect(stopPronunciationBtn).toBeVisible();
    await stopPronunciationBtn.click();
    await expect(playPronunciationBtn).toBeEnabled();

    // 3. Revelar flashcard, capturar vista de Byme Lenguage y calificar con Fácil (SRS SM-2)
    await flashcardArticle.getByRole("button", { name: "Mostrar significado y ejemplo" }).click();
    await expect(
      flashcardArticle.getByText(
        /Corroborar o respaldar una afirmación o hipótesis mediante evidencia empírica independiente/,
      ),
    ).toBeVisible();

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-vocabulary-byme.png"),
    });

    await flashcardArticle.getByRole("button", { name: /Fácil/ }).click();
    await expect(page.getByText("1 / 60")).toBeVisible();

    // 4. Crear una palabra propia MCER C1 vinculada al Día 1 mediante el <dialog> nativo
    await page.getByRole("button", { name: "Agregar palabra" }).click();
    const vocabDialog = page.locator("dialog[open]");
    await expect(vocabDialog).toBeVisible();

    await vocabDialog.getByLabel(/Palabra o expresión en inglés/).fill("epistemological");
    await vocabDialog.getByRole("button", { name: "Copiar prompt" }).click();
    await expect(vocabDialog.getByRole("button", { name: "¡Prompt copiado!" })).toBeVisible();

    await vocabDialog.getByLabel("Nivel", { exact: true }).selectOption("C1");
    await vocabDialog.getByLabel("Tipo de palabra").selectOption("adjective");
    await vocabDialog.getByLabel("Pronunciación IPA (opcional)").fill("/ɪˌpɪs.tə.məˈlɒdʒ.ɪ.kəl/");
    await vocabDialog
      .getByLabel(/Significado en español/)
      .fill(
        "Epistemológico; relativo a los fundamentos, límites y validez del conocimiento científico.",
      );
    await vocabDialog
      .getByLabel(/Ejemplo en inglés/)
      .fill(
        "The seminar examined the epistemological assumptions underlying quantitative social research.",
      );
    await vocabDialog
      .getByLabel("Combinaciones frecuentes (opcional)")
      .fill("epistemological framework, epistemological shift");
    await vocabDialog.getByLabel("D1", { exact: true }).check();

    await vocabDialog.getByRole("button", { name: "Guardar tarjeta" }).click();
    await expect(vocabDialog).toHaveCount(0);

    await expect(page.getByText("60 base · 1 propias")).toBeVisible();
    await expect(page.getByText("1 / 61")).toBeVisible();

    // 5. Verificar en el Explorador (<search>) filtrando por Mis palabras y tras page.reload()
    await page.getByRole("tab", { name: /Explorar banco/ }).click();
    await page.getByLabel("Origen").selectOption("custom");
    await expect(page.getByText("Mostrando 1 de 61 tarjetas.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "epistemological" })).toBeVisible();
    await expect(
      page.locator('article[aria-labelledby^="explorer-vocab-"]').getByText("C1", { exact: true }),
    ).toBeVisible();

    await page.reload();
    await expect(page.getByText("60 base · 1 propias")).toBeVisible();
    await expect(page.getByText("1 / 61")).toBeVisible();

    // 6. Verificar ciclo Exportar respaldo -> Reiniciar progreso -> Importar respaldo con estado SRS + customItems
    await page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const settingsDialog = page.locator("dialog[open]");
    await expect(settingsDialog).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await settingsDialog.getByRole("button", { name: "Exportar respaldo" }).click();
    const download = await downloadPromise;
    const vocabBackupPath = testInfo.outputPath("road-to-b2-vocab-backup.json");
    await download.saveAs(vocabBackupPath);

    const parsedVocabBackup = UserProgressSchema.parse(
      JSON.parse(readFileSync(vocabBackupPath, "utf8")),
    );
    expect(parsedVocabBackup.vocabulary.customItems).toHaveLength(1);
    expect(parsedVocabBackup.vocabulary.customItems[0]?.term).toBe("epistemological");
    expect(parsedVocabBackup.vocabulary.srsRecords["vocab-d01-corroborate"]?.status).toBe(
      "mastered",
    );

    await settingsDialog.getByRole("button", { name: "Reiniciar progreso" }).click();
    await settingsDialog.getByRole("button", { name: "Confirmar reinicio" }).click();
    await settingsDialog.getByRole("button", { name: "Cerrar ajustes" }).click();

    await expect(page.getByText("60 base · 0 propias")).toBeVisible();
    await expect(page.getByText("0 / 60")).toBeVisible();

    await page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const restoreDialog = page.locator("dialog[open]");
    const chooserPromise = page.waitForEvent("filechooser");
    await restoreDialog.getByRole("button", { name: "Importar respaldo" }).click();
    const chooser = await chooserPromise;
    await chooser.setFiles(vocabBackupPath);
    await restoreDialog.getByRole("button", { name: "Cerrar ajustes" }).click();

    await expect(page.getByText("60 base · 1 propias")).toBeVisible();
    await expect(page.getByText("1 / 61")).toBeVisible();

    // 7. Verificar la 6.ª pestaña opcional en Día 1 y confirmar que NO altera las 75 habilidades oficiales
    await page.goto("/#/day/1");
    const dayVocabTab = page.getByRole("tab", { name: /Vocabulario/ });
    await expect(dayVocabTab).toBeVisible();
    await expect(dayVocabTab).toContainText("1/5");

    await dayVocabTab.click();
    await expect(page.getByRole("heading", { name: "Vocabulario del Día 1" })).toBeVisible();
    await page.getByRole("button", { name: "Ver lista (5)" }).click();
    await expect(page.getByRole("heading", { name: "corroborate" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "epistemological" })).toBeVisible();

    await page.goto("/#/dashboard");
    await expect(page.getByText("0 / 75", { exact: true })).toBeVisible();
    await expect(page.getByText("1 / 61", { exact: true })).toBeVisible();

    guardian.assertClean();
  });

  test("Escenario 6: Landing Page, Login/Registro multi-usuario en Supabase, Perfil Personal, Bóveda AES-GCM v2 y Aislamiento entre Cuentas", async ({
    page,
    browser,
  }) => {
    test.setTimeout(90_000);
    const guardian = attachStrictBrowserGuardian(page);
    const sharedBackend = new InMemorySupabaseBackend();
    await attachSupabaseMock(page, sharedBackend);

    // 1. Landing Page pública y protección de rutas sin sesión
    await page.goto("/#/");
    await expect(
      page.getByRole("heading", {
        name: /Pasa de B1 a B2 en el examen iTEP en 15 días/i,
      }),
    ).toBeVisible();

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-landing.png"),
    });

    await page.goto("/#/dashboard");
    await expect(page).toHaveURL(/#\/login$/);
    await expect(page.getByRole("heading", { name: "Bienvenido de vuelta" })).toBeVisible();

    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-auth.png"),
    });

    // 2. Registrar Usuario A con metas personalizadas
    await page.getByRole("tab", { name: "Crear cuenta" }).click();
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const userAEmail = `e2e-ana-${suffix}@roadtob2.test`;
    const userAPassword = "AnaSecureKey!2026";

    await page.locator("#signup-name").fill("Ana Sofía Morales");
    await page.locator("#signup-email").fill(userAEmail);
    await page.locator("#signup-password").fill(userAPassword);
    await page.getByLabel("Puntaje meta").selectOption("4.2");
    await page.getByRole("button", { name: "Crear cuenta y empezar" }).click();

    await expect(page.getByRole("heading", { name: /Hola,\s*Ana Sofía Morales/ })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.locator("#main-content").getByText(/4\.2 \/ 6\.0/)).toBeVisible();

    // 3. Modificar progreso, perfil personal y guardar Gemini API Key cifrada con AES-GCM v2 (600k + AAD)
    await page.getByLabel("Estado de dominio del Día 1", { exact: true }).selectOption("mastered");
    await expect(page.getByText("1 / 15", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const settingsDialog = page.locator("dialog[open]");
    await expect(settingsDialog).toBeVisible();

    await page.screenshot({
      path: join(WALKTHROUGH_SCREENSHOT_DIR, "screenshot-settings.png"),
    });

    await settingsDialog.getByLabel(/Nombre visible/).fill("Ana Sofía B2");
    await settingsDialog.getByLabel(/Tu motivación u objetivo/).fill("Beca Posgrado Internacional");
    await settingsDialog.getByLabel(/Fecha estimada del examen/).fill("2026-12-15");
    await settingsDialog.getByRole("button", { name: "Guardar perfil" }).click();
    await expect(
      settingsDialog.getByText("Perfil personal actualizado y sincronizado en tu cuenta."),
    ).toBeVisible();

    const sampleGeminiKey = "AIzaSyTestEncryptedKeyForAna00012345";
    await settingsDialog.getByLabel("Clave de Google AI Studio (opcional)").fill(sampleGeminiKey);
    await settingsDialog.getByRole("button", { name: "Guardar clave" }).click();
    await expect(settingsDialog.getByText("Activa y protegida")).toBeVisible();

    // Verificar que la clave NUNCA existe en texto plano en localStorage NI llave cruda en sessionStorage
    const storageAudit = await page.evaluate(() => ({
      local: JSON.stringify(window.localStorage),
      session: JSON.stringify(window.sessionStorage),
    }));
    expect(storageAudit.local).not.toContain(sampleGeminiKey);
    expect(storageAudit.session).not.toContain(sampleGeminiKey);
    expect(storageAudit.session).not.toContain("vault-session-key");

    // Verificar sobre criptográfico v2 (600,000 iteraciones) almacenado en Supabase
    const anaUser = sharedBackend.usersByEmail.get(userAEmail);
    expect(anaUser).toBeDefined();
    const anaProfileRow = anaUser ? sharedBackend.profiles.get(anaUser.id) : undefined;
    const envelope = anaProfileRow?.encrypted_gemini_key as Record<string, unknown> | undefined;
    expect(envelope?.version).toBe(2);
    expect(envelope?.iterations).toBe(600_000);

    await settingsDialog.getByRole("button", { name: "Cerrar ajustes" }).click();
    await expect(page.getByRole("heading", { name: /Hola,\s*Ana Sofía B2/ })).toBeVisible();
    await expect(page.getByText(/Beca Posgrado Internacional/)).toBeVisible();

    // 4. Cerrar sesión de Ana -> verificar purga total de caché localStorage del usuario saliente
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(
      page.getByRole("heading", {
        name: /Pasa de B1 a B2 en el examen iTEP en 15 días/i,
      }),
    ).toBeVisible();

    const localStorageAfterSignOut = await page.evaluate(() => JSON.stringify(window.localStorage));
    expect(localStorageAfterSignOut).not.toContain("road-to-b2:user-progress:v2:");

    // Registrar Usuario B en el MISMO navegador -> cero contaminación
    const userBEmail = `e2e-carlos-${suffix}@roadtob2.test`;
    await page.getByRole("link", { name: "Crear cuenta gratis" }).click();
    await page.locator("#signup-name").fill("Carlos Méndez");
    await page.locator("#signup-email").fill(userBEmail);
    await page.locator("#signup-password").fill("CarlosKey!2026");
    await page.getByRole("button", { name: "Crear cuenta y empezar" }).click();

    await expect(page.getByRole("heading", { name: /Hola,\s*Carlos Méndez/ })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("0 / 15", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const carlosDialog = page.locator("dialog[open]");
    await expect(carlosDialog.getByText("Sin configurar")).toBeVisible();
    await carlosDialog.getByRole("button", { name: "Cerrar ajustes" }).click();

    // 5. Nuevo contexto aislado (simulando otro dispositivo sin localStorage) iniciando sesión como Ana
    const secondDeviceContext = await browser.newContext();
    await attachSupabaseMock(secondDeviceContext, sharedBackend);
    const secondDevicePage = await secondDeviceContext.newPage();
    const secondGuardian = attachStrictBrowserGuardian(secondDevicePage);

    await secondDevicePage.goto("http://127.0.0.1:4173/#/login");
    await secondDevicePage.locator("#signin-email").fill(userAEmail);
    await secondDevicePage.locator("#signin-password").fill(userAPassword);
    await secondDevicePage.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(
      secondDevicePage.getByRole("heading", { name: /Hola,\s*Ana Sofía B2/ }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(secondDevicePage.getByText(/Beca Posgrado Internacional/)).toBeVisible();
    await expect(secondDevicePage.getByText("1 / 15", { exact: true })).toBeVisible();

    await secondDevicePage.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const anaSecondDeviceDialog = secondDevicePage.locator("dialog[open]");
    await expect(anaSecondDeviceDialog.getByText("Activa y protegida")).toBeVisible();
    await expect(
      anaSecondDeviceDialog.getByLabel("Clave de Google AI Studio (opcional)"),
    ).toHaveValue(sampleGeminiKey);

    secondGuardian.assertClean();
    await secondDeviceContext.close();
    guardian.assertClean();
  });

  test("Escenario 7: Regresión AppSec — CSP estricta, confirmación de correo, bóveda bloqueada tras recarga, atomicidad de cambio de contraseña y rechazo de JSON malicioso", async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(90_000);
    const guardian = attachStrictBrowserGuardian(page, [
      /Failed to load resource: the server responded with a status of 503/,
    ]);
    const backend = new InMemorySupabaseBackend();

    // Inyectar la cabecera CSP real de vercel.json (sin upgrade-insecure-requests para 127.0.0.1 HTTP)
    const vercelConfig = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8")) as {
      headers: { source: string; headers: { key: string; value: string }[] }[];
    };
    const catchAllRule = vercelConfig.headers.find((entry) => entry.source === "/(.*)");
    const rawCsp =
      catchAllRule?.headers.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    expect(rawCsp).toContain("style-src 'self'");
    expect(rawCsp).not.toContain("*.supabase.co");
    expect(rawCsp).not.toContain("unsafe-inline");
    const localhostCsp = rawCsp
      .replace(/;\s*upgrade-insecure-requests\b/i, "")
      .replace(/https:\/\/[a-z0-9-]+\.supabase\.co/i, "https://e2e-mock.supabase.co");

    await page.route("http://127.0.0.1:4173/", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "content-security-policy": localhostCsp,
        },
      });
    });

    // 1. Verificar flujo seguro de registro con confirmación de correo obligatoria (session: null)
    backend.requireEmailConfirmation = true;
    await attachSupabaseMock(page, backend);

    await page.goto("/#/signup");
    await page.locator("#signup-name").fill("Laura Seguridad");
    await page.locator("#signup-email").fill("laura.confirm@roadtob2.test");
    await page.locator("#signup-password").fill("LauraSecure!2026");
    await page.getByRole("button", { name: "Crear cuenta y empezar" }).click();

    await expect(
      page.getByText(/Revisa tu correo electrónico y abre el enlace de verificación/),
    ).toBeVisible();

    // 2. Autenticar cuenta confirmada, guardar clave Gemini y verificar bloqueo seguro tras reload
    backend.requireEmailConfirmation = false;
    await page.getByRole("button", { name: "Ir a Iniciar sesión" }).click();
    await page.locator("#signin-email").fill("laura.confirm@roadtob2.test");
    await page.locator("#signin-password").fill("LauraSecure!2026");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(page.getByRole("heading", { name: /Hola,\s*Laura Seguridad/ })).toBeVisible({
      timeout: 20_000,
    });

    await page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const initialDialog = page.locator("dialog[open]");
    const secretGeminiKey = "AIzaSyLauraAtomicVaultKey2026XYZ";
    await initialDialog.getByLabel("Clave de Google AI Studio (opcional)").fill(secretGeminiKey);
    await initialDialog.getByRole("button", { name: "Guardar clave" }).click();
    await expect(initialDialog.getByText("Activa y protegida")).toBeVisible();
    await initialDialog.getByRole("button", { name: "Cerrar ajustes" }).click();

    // Tras recargar la página, la llave NO estaba en sessionStorage -> bóveda bloqueada y borrado protegido
    await page.reload();
    await expect(page.getByRole("heading", { name: /Hola,\s*Laura Seguridad/ })).toBeVisible();
    await page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const lockedDialog = page.locator("dialog[open]");
    await expect(lockedDialog.getByText("Bloqueada")).toBeVisible();

    // Intentar borrar clave bloqueada SIN contraseña debe rechazarse
    await lockedDialog.getByRole("button", { name: "Borrar clave" }).click();
    await expect(
      lockedDialog.getByText(
        /Ingresa tu contraseña para confirmar que deseas eliminar tu clave de Gemini/,
      ),
    ).toBeVisible();

    // Desbloquear bóveda en memoria con contraseña correcta
    await lockedDialog
      .getByLabel("Contraseña de tu cuenta para activar tu clave de Gemini")
      .fill("LauraSecure!2026");
    await lockedDialog.getByRole("button", { name: "Desbloquear clave" }).click();
    await expect(lockedDialog.getByText("Activa y protegida")).toBeVisible();
    await expect(lockedDialog.getByLabel("Clave de Google AI Studio (opcional)")).toHaveValue(
      secretGeminiKey,
    );

    // 3. Atomicidad de changePassword: si falla escritura de bóveda en nube, NO debe rotarse la contraseña en Auth
    backend.failNextProfileUpdate = true;
    await lockedDialog.getByLabel("Contraseña actual").fill("LauraSecure!2026");
    await lockedDialog.getByLabel(/Nueva contraseña/).fill("LauraRotated!2027");
    await lockedDialog.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(
      lockedDialog.getByText(/Tu contraseña no cambió; verifica tu conexión/),
    ).toBeVisible();
    expect(backend.authPasswordUpdateCalls).toBe(0);

    // Reintentar con conexión estable -> rota contraseña, re-cifra bóveda v2 y revoca otras sesiones
    await lockedDialog.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(
      lockedDialog.getByText(/sesiones en otros dispositivos cerradas por seguridad/),
    ).toBeVisible();
    expect(backend.authPasswordUpdateCalls).toBe(1);
    expect(backend.lastLogoutScope).toBe("others");

    // 4. Rechazo de respaldo JSON con claves fuera de rango (Storage Bomb / esquema inválido)
    const maliciousBackupPath = testInfo.outputPath("malicious-backup.json");
    writeFileSync(
      maliciousBackupPath,
      JSON.stringify({
        schemaVersion: 1,
        dayStatuses: { "99": "mastered" },
        sectionStatuses: {},
        diagnosticAttempt: null,
        foundationStatuses: {},
        playedAudioIds: [],
        writingDrafts: {},
        speakingSelfScores: {},
        mockAttempts: [],
        vocabulary: { customItems: [], srsRecords: {} },
        settings: {},
      }),
      "utf8",
    );
    const chooserPromise = page.waitForEvent("filechooser");
    await lockedDialog.getByRole("button", { name: "Importar respaldo" }).click();
    const chooser = await chooserPromise;
    await chooser.setFiles(maliciousBackupPath);
    await expect(
      lockedDialog.getByText(/El archivo JSON no coincide con el esquema oficial/),
    ).toBeVisible();

    // 5. Dispositivo 2 inicia sesión con la NUEVA contraseña y descifra la clave re-cifrada
    const device2Context = await browser.newContext();
    await attachSupabaseMock(device2Context, backend);
    const device2Page = await device2Context.newPage();
    const device2Guardian = attachStrictBrowserGuardian(device2Page);

    await device2Page.goto("http://127.0.0.1:4173/#/login");
    await device2Page.locator("#signin-email").fill("laura.confirm@roadtob2.test");
    await device2Page.locator("#signin-password").fill("LauraRotated!2027");
    await device2Page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(device2Page.getByRole("heading", { name: /Hola,\s*Laura Seguridad/ })).toBeVisible(
      { timeout: 20_000 },
    );

    await device2Page.getByRole("button", { name: "Ajustes y respaldo" }).click();
    const device2Dialog = device2Page.locator("dialog[open]");
    await expect(device2Dialog.getByLabel("Clave de Google AI Studio (opcional)")).toHaveValue(
      secretGeminiKey,
    );

    device2Guardian.assertClean();
    await device2Context.close();
    guardian.assertClean();
  });
});
