import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env';

let client: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  return Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 10);
}

export function getGeminiModelName(): string {
  return env.GEMINI_MODEL || 'gemini-2.5-flash';
}

function getClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  if (!client) {
    client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return client;
}

export interface GeminiTextResult {
  text: string;
  model: string;
}

/**
 * Calls Google Gemini securely from the backend with a strict timeout.
 * Returns null if unconfigured or if the request fails, allowing callers to fall back safely.
 */
export async function callGeminiText(params: {
  systemInstruction: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}): Promise<GeminiTextResult | null> {
  const ai = getClient();
  if (!ai) return null;

  const model = getGeminiModelName();
  const timeoutMs = params.timeoutMs ?? 8000;

  try {
    const responsePromise = ai.models.generateContent({
      model,
      contents: params.prompt,
      config: {
        systemInstruction: params.systemInstruction,
        temperature: params.temperature ?? 0.3,
        maxOutputTokens: params.maxOutputTokens ?? 220,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      const timer = setTimeout(() => reject(new Error('Gemini request timed out')), timeoutMs);
      timer.unref?.();
    });

    const response = await Promise.race([responsePromise, timeoutPromise]);
    const text = (response.text ?? '').trim();
    if (!text) return null;
    return { text, model };
  } catch (err) {
    console.warn('[GEMINI] Request failed, caller will use safe fallback:', err instanceof Error ? err.message : err);
    return null;
  }
}
