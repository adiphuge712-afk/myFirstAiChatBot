import { useState } from "react";
import { AuthContext } from "./authContext";
import { authApi } from "../api/chatApi";
import { KEYS, sessionStore } from "../storage/sessionStore";

export function AuthProvider({ children, api = authApi }) {
  const [user, setUser] = useState(() => sessionStore.get(KEYS.auth));

  const startSession = (res) => {
    const next = { token: res.token, email: res.email };
    sessionStore.set(KEYS.auth, next);
    sessionStore.remove(KEYS.guestChat);
    setUser(next);
  };

  const endSession = () => {
    sessionStore.remove(KEYS.auth);
    setUser(null);
  };

  const value = {
    user,
    login: async (email, password) => startSession(await api.login(email, password)),
    // Signing up does not log you in: the account is created and a verification link is emailed.
    register: (email, password) => api.register(email, password),
    // Opening the emailed link proves the mailbox is yours, so it also signs you in.
    verifyEmail: async (token) => startSession(await api.verifyEmail(token)),
    resendVerification: (email) => api.resendVerification(email),
    forgotPassword: (email) => api.forgotPassword(email),
    resetPassword: (email, otp, newPassword) => api.resetPassword(email, otp, newPassword),
    logout: async () => {
      try {
        await api.logout();
      } catch {
        /* token may already be invalid; end the session locally anyway */
      }
      endSession();
    },
    expireSession: endSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
