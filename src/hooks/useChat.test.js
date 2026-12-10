import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { GUEST_PROMPT_LIMIT, useChat } from "./useChat";
import { KEYS, sessionStore } from "../storage/sessionStore";

const makeApi = (overrides = {}) => ({
  sendChatMessage: vi.fn().mockResolvedValue({ reply: "hello", remaining: 5 }),
  fetchHistory: vi.fn().mockResolvedValue([]),
  uploadFile: vi.fn().mockResolvedValue({ id: 9, name: "notes.txt" }),
  ...overrides,
});

const apiError = (code, status, message = "x") => Object.assign(new Error(message), { code, status });

beforeEach(() => {
  sessionStorage.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("useChat as guest", () => {
  it("appends user and bot messages and sends a stable guest id", async () => {
    const api = makeApi({
      sendChatMessage: vi.fn().mockResolvedValue({ reply: "hello", remaining: GUEST_PROMPT_LIMIT - 1 }),
    });
    const { result } = renderHook(() => useChat({ user: null, api }));

    await act(() => result.current.sendMessage("  hi "));

    expect(api.sendChatMessage).toHaveBeenCalledWith("hi", expect.any(String), undefined);
    expect(result.current.messages.map((m) => m.text)).toEqual(["hi", "hello"]);
    expect(result.current.promptsLeft).toBe(GUEST_PROMPT_LIMIT - 1);
  });

  it("ignores blank input", async () => {
    const api = makeApi();
    const { result } = renderHook(() => useChat({ user: null, api }));

    await act(() => result.current.sendMessage("   "));

    expect(api.sendChatMessage).not.toHaveBeenCalled();
  });

  it("keeps the chat in sessionStorage and restores it", async () => {
    const { result } = renderHook(() => useChat({ user: null, api: makeApi() }));
    await act(() => result.current.sendMessage("hi"));

    expect(sessionStore.get(KEYS.guestChat)).toHaveLength(2);
    const restored = renderHook(() => useChat({ user: null, api: makeApi() }));
    expect(restored.result.current.messages).toHaveLength(2);
  });

  it("asks for sign-up instead of sending once the free prompts are used", async () => {
    const used = Array.from({ length: GUEST_PROMPT_LIMIT }, () => ({ sender: "user", text: "q" }));
    sessionStore.set(KEYS.guestChat, used);
    const api = makeApi();
    const onSignupRequired = vi.fn();
    const { result } = renderHook(() => useChat({ user: null, api, onSignupRequired }));

    expect(result.current.promptsLeft).toBe(0);
    await act(() => result.current.sendMessage("one more"));

    expect(onSignupRequired).toHaveBeenCalled();
    expect(api.sendChatMessage).not.toHaveBeenCalled();
  });

  it("uses the server's remaining count when it is stricter (per-IP cap)", async () => {
    const api = makeApi({ sendChatMessage: vi.fn().mockResolvedValue({ reply: "ok", remaining: 0 }) });
    const onSignupRequired = vi.fn();
    const { result } = renderHook(() => useChat({ user: null, api, onSignupRequired }));

    await act(() => result.current.sendMessage("hi"));
    expect(result.current.promptsLeft).toBe(0);

    await act(() => result.current.sendMessage("again"));
    expect(onSignupRequired).toHaveBeenCalled();
    expect(api.sendChatMessage).toHaveBeenCalledTimes(1);
  });

  it("asks for sign-up when the server says so", async () => {
    const api = makeApi({ sendChatMessage: vi.fn().mockRejectedValue(apiError("SIGNUP_REQUIRED", 403)) });
    const onSignupRequired = vi.fn();
    const { result } = renderHook(() => useChat({ user: null, api, onSignupRequired }));

    await act(() => result.current.sendMessage("hi"));

    expect(onSignupRequired).toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });

  it("still uses up a free prompt when the reply fails", async () => {
    const api = makeApi({ sendChatMessage: vi.fn().mockRejectedValue(apiError("AI_UNAVAILABLE", 502)) });
    const { result } = renderHook(() => useChat({ user: null, api }));

    await act(() => result.current.sendMessage("hi"));

    expect(result.current.promptsLeft).toBe(GUEST_PROMPT_LIMIT - 1);
  });

  it("shows a generic message when the request fails", async () => {
    const api = makeApi({ sendChatMessage: vi.fn().mockRejectedValue(apiError("AI_UNAVAILABLE", 502)) });
    const { result } = renderHook(() => useChat({ user: null, api }));

    await act(() => result.current.sendMessage("hi"));

    expect(result.current.messages.at(-1)).toMatchObject({ sender: "bot", text: expect.stringMatching(/went wrong/) });
  });
});

describe("useChat as signed-in user", () => {
  const user = { email: "a@b.com", token: "t" };

  it("loads saved history and does not touch guest storage", async () => {
    const history = [{ sender: "user", text: "old" }, { sender: "bot", text: "older" }];
    const api = makeApi({ fetchHistory: vi.fn().mockResolvedValue(history) });
    const { result } = renderHook(() => useChat({ user, api }));

    await waitFor(() => expect(result.current.messages).toEqual(history));
    expect(sessionStore.get(KEYS.guestChat)).toBeNull();
  });

  it("expires the session when history returns 401", async () => {
    const api = makeApi({ fetchHistory: vi.fn().mockRejectedValue(apiError("UNAUTHORIZED", 401)) });
    const onSessionExpired = vi.fn();
    renderHook(() => useChat({ user, api, onSessionExpired }));

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });

  it("uploads a file, sends it with the next prompt, then clears it", async () => {
    const api = makeApi();
    const { result } = renderHook(() => useChat({ user, api }));

    await act(() => result.current.attachFile(new File(["x"], "notes.txt")));
    expect(result.current.file).toEqual({ id: 9, name: "notes.txt" });

    await act(() => result.current.sendMessage("summarise"));

    expect(api.sendChatMessage).toHaveBeenCalledWith("summarise", undefined, 9);
    expect(result.current.messages[0].attachmentName).toBe("notes.txt");
    expect(result.current.file).toBeNull();
    expect(result.current.promptsLeft).toBe(5);
  });

  it("still uses up a prompt when the reply fails", async () => {
    const sendChatMessage = vi
      .fn()
      .mockResolvedValueOnce({ reply: "ok", remaining: 5 })
      .mockRejectedValueOnce(apiError("AI_UNAVAILABLE", 502));
    const { result } = renderHook(() => useChat({ user, api: makeApi({ sendChatMessage }) }));

    await act(() => result.current.sendMessage("first"));
    await act(() => result.current.sendMessage("second"));

    expect(result.current.promptsLeft).toBe(4);
  });

  it("shows the daily-limit message from the server", async () => {
    const api = makeApi({
      sendChatMessage: vi.fn().mockRejectedValue(apiError("DAILY_LIMIT", 429, "Daily limit reached")),
    });
    const { result } = renderHook(() => useChat({ user, api }));

    await act(() => result.current.sendMessage("hi"));

    expect(result.current.messages.at(-1).text).toBe("Daily limit reached");
  });

  it("reports upload failures as a notice", async () => {
    const api = makeApi({ uploadFile: vi.fn().mockRejectedValue(apiError("BAD_REQUEST", 400, "Unsupported file type")) });
    const { result } = renderHook(() => useChat({ user, api }));

    await act(() => result.current.attachFile(new File(["x"], "a.exe")));

    expect(result.current.notice).toBe("Unsupported file type");
    expect(result.current.file).toBeNull();
  });
});
