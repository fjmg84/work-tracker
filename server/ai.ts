import type {
  AiStatus,
  CommitInfo,
  FileDiff,
  Language,
} from "./shared/contract";

interface GeneratePrDescriptionParams {
  commits: CommitInfo[];
  diffs: FileDiff[];
  notes: string;
  language: Language;
}

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

const PROMPTS: Record<Language, string> = {
  es: `Eres un ingeniero de software experto. Genera una descripción detallada y profesional para un Pull Request, basándote en los commits y cambios del código proporcionados.

Estructura de la descripción:
1. **Resumen** - Descripción breve del cambio (1-2 oraciones)
2. **Cambios realizados** - Lista detallada de lo que se hizo
3. **Motivo** - Por qué se hizo este cambio (si se infiere del contexto)
4. **Notas para el reviewer** - Puntos importantes a revisar, posibles riesgos, o decisiones tomadas

Reglas:
- Usa un tono profesional y claro
- Sé específico con los archivos y funciones modificadas
- Incluye detalles técnicos relevantes
- Si hay notas del usuario, úsalas como contexto adicional
- Responde SOLO con la descripción del PR, sin texto adicional`,

  en: `You are an expert software engineer. Generate a detailed and professional Pull Request description based on the provided commits and code changes.

Description structure:
1. **Summary** - Brief description of the change (1-2 sentences)
2. **Changes made** - Detailed list of what was done
3. **Reason** - Why this change was made (if inferrable from context)
4. **Notes for reviewer** - Important points to review, possible risks, or decisions made

Rules:
- Use a professional and clear tone
- Be specific with modified files and functions
- Include relevant technical details
- If there are user notes, use them as additional context
- Respond ONLY with the PR description, no additional text`,
};

const DEFAULT_MODEL = "google/gemini-2.0-flash-001";

interface AiProviderConfig {
  apiKey: string;
  model: string;
}

// La configuración vive en el .env: OPENROUTER_API_KEY y OPENROUTER_MODEL.
export function loadAiConfig(): AiProviderConfig | null {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;
  return { apiKey, model: process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL };
}

export function getAiStatus(): AiStatus {
  return {
    configured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    model: process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL,
  };
}

export async function generatePrDescription({
  commits,
  diffs,
  notes,
  language,
}: GeneratePrDescriptionParams): Promise<string> {
  const config = loadAiConfig();
  if (!config || !config.apiKey) {
    throw new Error(
      "No hay configuración de IA. Define OPENROUTER_API_KEY en el .env y reinicia el servidor.",
    );
  }

  const commitsText = commits
    .map((c) => `- ${c.sha.substring(0, 7)} ${c.message}`)
    .join("\n");

  const diffsText = diffs
    .map(
      (d) => `--- ${d.filename} (+${d.additions} -${d.deletions})\n${d.patch}`,
    )
    .join("\n\n");

  const userMessage = [
    notes ? `Notas del desarrollador: ${notes}\n` : "",
    "Commits:",
    commitsText,
    "\nDiffs:",
    diffsText,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
      "HTTP-Referer": "https://work-tracker.app",
      "X-Title": "Work Tracker",
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: "system", content: PROMPTS[language] },
        { role: "user", content: userMessage },
      ],
      temperature: 0.3,
      max_tokens: 2048,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Error de OpenRouter (${response.status}): ${errorText}`);
  }

  const data: any = await response.json();
  return data.choices?.[0]?.message?.content ?? "";
}

export async function testAiConnection(): Promise<{
  success: boolean;
  error?: string;
}> {
  const config = loadAiConfig();
  if (!config || !config.apiKey) {
    return { success: false, error: "No hay API key configurada." };
  }

  try {
    const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
        "HTTP-Referer": "https://work-tracker.app",
        "X-Title": "Work Tracker",
      },
      body: JSON.stringify({
        model: config.model,
        messages: [{ role: "user", content: "Hello" }],
        max_tokens: 10,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        success: false,
        error: `Error ${response.status}: ${errorText}`,
      };
    }

    return { success: true };
  } catch (error: any) {
    return {
      success: false,
      error: `No se pudo conectar: ${error.message}`,
    };
  }
}
