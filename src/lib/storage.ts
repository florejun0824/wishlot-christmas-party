export interface SavedSession {
  participantId: string;
  displayName: string;
  pin: string;
}

const STORAGE_PREFIX = "monito_monita_session_";

export function loadPartySession(code: string): SavedSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(
      `${STORAGE_PREFIX}${code.toUpperCase()}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    if (!parsed.participantId || !parsed.displayName || !parsed.pin) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function savePartySession(code: string, session: SavedSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${code.toUpperCase()}`,
      JSON.stringify(session)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPartySession(code: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${code.toUpperCase()}`);
  } catch {
    // Ignore storage errors
  }
}
