import axios from "axios";
import { KEYS, sessionStore } from "../storage/sessionStore";

export class ApiError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const client = axios.create({ baseURL: import.meta.env.VITE_API_URL });

client.interceptors.request.use((config) => {
  const auth = sessionStore.get(KEYS.auth);
  if (auth?.token) config.headers.Authorization = `Bearer ${auth.token}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error.response?.data;
    throw new ApiError(
      data?.error ?? "Cannot reach the server. Please try again.",
      data?.code,
      error.response?.status
    );
  }
);

export const authApi = {
  register: async (email, password) =>
    (await client.post("/api/auth/register", { email, password })).data,
  login: async (email, password) =>
    (await client.post("/api/auth/login", { email, password })).data,
  verifyEmail: async (token) => (await client.post("/api/auth/verify-email", { token })).data,
  resendVerification: async (email) =>
    (await client.post("/api/auth/resend-verification", { email })).data,
  forgotPassword: async (email) =>
    (await client.post("/api/auth/forgot-password", { email })).data,
  resetPassword: async (email, otp, newPassword) => {
    await client.post("/api/auth/reset-password", { email, otp, newPassword });
  },
  logout: async () => {
    await client.post("/api/auth/logout");
  },
};

export const chatApi = {
  sendChatMessage: async (message, conversationId, fileId) =>
    (await client.post("/api/chat", { message, conversationId, fileId })).data,
  fetchHistory: async () => (await client.get("/api/history")).data,
  uploadFile: async (file) => {
    const form = new FormData();
    form.append("file", file);
    return (await client.post("/api/files", form)).data;
  },
};
