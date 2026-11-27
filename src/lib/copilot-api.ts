export type CopilotReservation = { allowed: boolean; retry_after_seconds: number };
export const MAX_RETRY_AFTER_SECONDS = 3600;
export function sanitizeRetryAfterSeconds(value: unknown) { const numeric = typeof value === "number" && Number.isFinite(value) ? Math.ceil(value) : 1; return Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(1, numeric)); }

export function unauthenticatedCopilotResponse() { return { body: { error: "Authentication is required to use the AI Copilot.", code: "AUTH_REQUIRED" }, status: 401, headers: {} }; }
export function rateLimitedCopilotResponse(reservation: CopilotReservation) { const retryAfterSeconds = sanitizeRetryAfterSeconds(reservation.retry_after_seconds); return { body: { error: "You have reached the Copilot demo limit. Please try again shortly.", code: "RATE_LIMITED", retryAfterSeconds }, status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }; }
export function shouldCallGemini(authenticated: boolean, reservation: CopilotReservation | null, limiterError = false) { return authenticated && !limiterError && reservation?.allowed === true; }
