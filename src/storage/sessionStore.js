// sessionStorage is per-tab: closing the tab wipes guest chats and logs the user out.
// Every access is guarded because storage can be blocked (private mode, quota).
export const KEYS = {
  auth: "auth",
  guestChat: "guestChat",
  guestId: "guestId",
};

export const sessionStore = {
  get(key, fallback = null) {
    try {
      const raw = sessionStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable: keep working in memory */
    }
  },
  remove(key) {
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

export function getGuestId() {
  let id = sessionStore.get(KEYS.guestId);
  if (!id) {
    id = crypto.randomUUID();
    sessionStore.set(KEYS.guestId, id);
  }
  return id;
}
