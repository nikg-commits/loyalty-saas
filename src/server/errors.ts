import "server-only";

// Error codes raised by the database functions, with user-facing German messages.
const MESSAGES = {
  UNAUTHENTICATED: "Bitte melde dich erneut an.",
  FORBIDDEN: "Keine Berechtigung für dieses Geschäft.",
  CARD_NOT_FOUND: "Karte nicht gefunden.",
  CARD_BLOCKED: "Diese Karte ist gesperrt.",
  INVALID_DELTA: "Ungültige Stempelanzahl.",
  LIMIT_PER_ACTION: "So viele Stempel auf einmal sind nicht erlaubt.",
  LIMIT_PER_DAY: "Das Tageslimit für diese Karte ist erreicht.",
  NOT_ELIGIBLE: "Die Karte ist noch nicht voll.",
  IDEMPOTENCY_CONFLICT: "Die Buchung war nicht eindeutig. Bitte noch einmal tippen.",
  RATE_LIMITED: "Zu viele Versuche. Bitte einen Moment warten.",
  BUSINESS_NOT_FOUND: "Dieses Geschäft wurde nicht gefunden.",
  NO_ACTIVE_PROGRAM: "Für dieses Geschäft ist noch kein Bonusprogramm aktiv.",
  INVALID_INPUT: "Ungültige Eingabe.",
  ALREADY_MEMBER: "Diese Person ist bereits im Team.",
  MEMBER_NOT_FOUND: "Mitarbeiter nicht gefunden.",
  EMAIL_TAKEN: "Für diese E-Mail-Adresse gibt es schon ein Konto. Bitte melde dich beim Support.",
  PASSWORD_LENGTH: "Das Passwort muss 12 bis 128 Zeichen lang sein.",
  REGISTRATION_FAILED: "Die Karte konnte nicht erstellt werden. Bitte erneut versuchen.",
  INTERNAL: "Unerwarteter Fehler. Bitte erneut versuchen.",
} as const;

export type ErrorCode = keyof typeof MESSAGES;
export type ActionResult<T> = { ok: true; data: T } | { ok: false; code: ErrorCode; message: string };

export function fail(code: ErrorCode): { ok: false; code: ErrorCode; message: string } {
  return { ok: false, code, message: MESSAGES[code] };
}

export function toErrorCode(e: unknown): ErrorCode {
  const err = e as { code?: string; message?: string };
  if (err?.message && err.message in MESSAGES) return err.message as ErrorCode;
  if (err?.code === "23514" || err?.code === "22P02" || err?.code === "22001") return "INVALID_INPUT";
  return "INTERNAL";
}

/** Converts thrown errors into a safe result. Unknown errors are logged without parameters. */
export async function safeAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    const code = toErrorCode(e);
    if (code === "INTERNAL") {
      // Log only the error class and message, never request data (tokens!).
      console.error("[action] unexpected error:", (e as Error)?.name, (e as Error)?.message);
    }
    return fail(code);
  }
}
