import { GoogleGenAI } from "@google/genai";
import { copilotSystemInstruction } from "./copilot-context.ts";

export function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  if (!apiKey) throw new Error("Gemini is not configured. Add GEMINI_API_KEY to .env.local.");
  return { apiKey, model };
}

export function getCopilotErrorStatus(message: string) {
  if (/not configured/i.test(message)) return 503;
  if (/timed out|quota|rate|429/i.test(message)) return 429;
  return 502;
}

export function getCopilotErrorCode(message: string) {
  if (/not configured/i.test(message)) return "CONFIGURATION_MISSING";
  if (/timed out|network|fetch failed/i.test(message)) return "NETWORK_ERROR";
  if (/quota|rate|429/i.test(message)) return "RATE_LIMITED";
  if (/401|403|api key|permission|unauthorized/i.test(message)) return "PROVIDER_AUTH_ERROR";
  if (/404|model.*not found|not available/i.test(message)) return "MODEL_UNAVAILABLE";
  if (/400|invalid argument|bad request/i.test(message)) return "PROVIDER_BAD_REQUEST";
  return "PROVIDER_ERROR";
}

export async function generateGeminiResponse(prompt: string, mockedGenerator?: () => Promise<string>) {
  if (mockedGenerator) {
    const mockedText = (await mockedGenerator()).trim();
    if (!mockedText) throw new Error("Gemini returned an empty response.");
    return mockedText;
  }
  const { apiKey, model } = getGeminiConfig();
  const ai = new GoogleGenAI({ apiKey });
  const response = await Promise.race([
    ai.models.generateContent({ model, contents: prompt, config: { systemInstruction: copilotSystemInstruction, temperature: 0.2, maxOutputTokens: 500 } }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Gemini request timed out.")), 12_000)),
  ]);
  const text = response.text?.trim();
  if (!text) throw new Error("Gemini returned an empty response.");
  return text;
}
