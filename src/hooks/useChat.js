import { useEffect, useState } from "react";
import { chatApi } from "../api/chatApi";
import { KEYS, getGuestId, sessionStore } from "../storage/sessionStore";

export const GUEST_PROMPT_LIMIT = 20;
const GENERIC_ERROR = "Sorry, something went wrong. Please try again.";

const promptsSent = (messages) => messages.filter((m) => m.sender === "user").length;

/**
 * Chat state for one identity. Guests keep their chat in sessionStorage; signed-in users load
 * their saved history from the server. Mount it with a `key` per identity so state resets on change.
 */
export function useChat({ user, onSignupRequired, onSessionExpired, api = chatApi } = {}) {
  const [messages, setMessages] = useState(() => (user ? [] : sessionStore.get(KEYS.guestChat, [])));
  const [loading, setLoading] = useState(false);
  const [remaining, setRemaining] = useState(null);
  const [file, setFile] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api
      .fetchHistory()
      .then((history) => !cancelled && setMessages(history))
      .catch((error) => error.status === 401 && onSessionExpired?.());
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email]);

  useEffect(() => {
    if (!user) sessionStore.set(KEYS.guestChat, messages);
  }, [messages, user]);

  const append = (message) => setMessages((prev) => [...prev, message]);

  // Guests: the stricter of our local count and the server's answer (which also applies the per-IP cap).
  const guestLeft = Math.max(0, GUEST_PROMPT_LIMIT - promptsSent(messages));
  const promptsLeft = user ? remaining : Math.min(guestLeft, remaining ?? guestLeft);

  const attachFile = async (selected) => {
    setNotice(null);
    try {
      const uploaded = await api.uploadFile(selected);
      setFile({ id: uploaded.id, name: uploaded.name });
    } catch (error) {
      setNotice(error.message);
    }
  };

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    if (!user && promptsLeft === 0) {
      onSignupRequired?.();
      return;
    }

    setNotice(null);
    append({ sender: "user", text: trimmed, attachmentName: file?.name ?? null });
    setLoading(true);
    try {
      const conversationId = user ? undefined : getGuestId();
      const res = await api.sendChatMessage(trimmed, conversationId, file?.id);
      append({ sender: "bot", text: res.reply });
      setRemaining(res.remaining);
      setFile(null);
    } catch (error) {
      // The server counts every accepted prompt, even when the model call fails, so mirror that here.
      if (user && error.status !== 401 && error.status !== 400 && error.code !== "DAILY_LIMIT") {
        setRemaining((prev) => (prev === null ? prev : Math.max(0, prev - 1)));
      }
      if (error.code === "SIGNUP_REQUIRED") {
        onSignupRequired?.();
      } else if (error.status === 401 && user) {
        onSessionExpired?.();
      } else {
        console.error(error);
        append({ sender: "bot", text: error.code === "DAILY_LIMIT" ? error.message : GENERIC_ERROR });
      }
    } finally {
      setLoading(false);
    }
  };

  return {
    messages,
    loading,
    promptsLeft,
    file,
    notice,
    sendMessage,
    attachFile,
    clearFile: () => setFile(null),
  };
}
