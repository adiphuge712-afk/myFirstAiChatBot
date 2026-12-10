import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthContext } from "../context/authContext";
import AuthPage from "./AuthPage";
import VerifyEmailPage from "./VerifyEmailPage";
import ForgotPasswordPage from "./ForgotPasswordPage";

afterEach(cleanup);

const apiError = (message, code) => Object.assign(new Error(message), { code });

function renderApp(route, auth = {}, { strict = false } = {}) {
  const value = {
    user: null,
    login: vi.fn(),
    register: vi.fn().mockResolvedValue({ message: "sent" }),
    verifyEmail: vi.fn().mockResolvedValue(undefined),
    resendVerification: vi.fn().mockResolvedValue({ message: "A new link is on its way." }),
    forgotPassword: vi.fn().mockResolvedValue({ message: "If an account exists, a code is on its way." }),
    resetPassword: vi.fn().mockResolvedValue(undefined),
    ...auth,
  };
  const tree = (
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/" element={<div>CHAT HOME</div>} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
  render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  return value;
}

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("verify email page", () => {
  it("spends the link token exactly once (even under StrictMode) and lands in the chat signed in", async () => {
    const auth = renderApp("/verify-email?token=abc123", {}, { strict: true });

    await screen.findByText("CHAT HOME");
    expect(auth.verifyEmail).toHaveBeenCalledTimes(1);
    expect(auth.verifyEmail).toHaveBeenCalledWith("abc123");
  });

  it("shows the server's message when the link is invalid or expired", async () => {
    renderApp("/verify-email?token=old", { verifyEmail: vi.fn().mockRejectedValue(apiError("This link has expired", "INVALID_TOKEN")) });

    expect(await screen.findByText("This link has expired")).toBeTruthy();
    expect(screen.queryByText("CHAT HOME")).toBeNull();
  });

  it("explains a link with no token without calling the server", () => {
    const auth = renderApp("/verify-email");

    expect(screen.getByText("This verification link is incomplete.")).toBeTruthy();
    expect(auth.verifyEmail).not.toHaveBeenCalled();
  });
});

describe("sign up and log in", () => {
  it("sign up asks the user to check their email instead of logging them in", async () => {
    const auth = renderApp("/auth");
    type("Email", "new@example.com");
    type("Password", "password1");
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));

    expect(await screen.findByText("Check your email")).toBeTruthy();
    expect(auth.register).toHaveBeenCalledWith("new@example.com", "password1");
    expect(auth.login).not.toHaveBeenCalled();
    expect(screen.queryByText("CHAT HOME")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Resend the email" }));
    await waitFor(() => expect(auth.resendVerification).toHaveBeenCalledWith("new@example.com"));
    expect(await screen.findByText("A new link is on its way.")).toBeTruthy();
  });

  it("offers to resend the link when login is blocked because the email is unverified", async () => {
    const auth = renderApp("/auth", {
      login: vi.fn().mockRejectedValue(apiError("Please verify your email first.", "EMAIL_NOT_VERIFIED")),
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" })); // switch to log-in mode
    type("Email", "a@b.com");
    type("Password", "password1");
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Please verify your email first.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Resend the verification email" }));
    await waitFor(() => expect(auth.resendVerification).toHaveBeenCalledWith("a@b.com"));
  });

  it("a wrong password shows the error and no resend button", async () => {
    renderApp("/auth", { login: vi.fn().mockRejectedValue(apiError("Invalid email or password", "UNAUTHORIZED")) });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    type("Email", "a@b.com");
    type("Password", "wrong-password");
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Invalid email or password")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Resend the verification email" })).toBeNull();
  });
});

describe("forgot password", () => {
  it("requests a code, then resets the password with it and returns to log in", async () => {
    const auth = renderApp("/forgot-password");
    type("Email", "a@b.com");
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));

    expect(await screen.findByText("If an account exists, a code is on its way.")).toBeTruthy();
    expect(auth.forgotPassword).toHaveBeenCalledWith("a@b.com");

    type("6-digit code", "12ab34"); // non-digits are stripped
    expect(screen.getByLabelText("6-digit code").value).toBe("1234");
    type("6-digit code", "123456");
    type("New password", "brand-new-pass");
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    await waitFor(() => expect(auth.resetPassword).toHaveBeenCalledWith("a@b.com", "123456", "brand-new-pass"));
    expect(await screen.findByText("Your password was updated. Log in with the new one.")).toBeTruthy();
  });

  it("shows a wrong-code error and stays on the code screen", async () => {
    renderApp("/forgot-password", {
      resetPassword: vi.fn().mockRejectedValue(apiError("The code is wrong or has expired.", "INVALID_CODE")),
    });
    type("Email", "a@b.com");
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await screen.findByText("Enter your code");
    type("6-digit code", "111111");
    type("New password", "brand-new-pass");
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    expect(await screen.findByText("The code is wrong or has expired.")).toBeTruthy();
    expect(screen.getByText("Enter your code")).toBeTruthy();
  });

  it("can ask for a new code", async () => {
    const auth = renderApp("/forgot-password");
    type("Email", "a@b.com");
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await screen.findByText("Enter your code");

    fireEvent.click(screen.getByRole("button", { name: "Send a new code" }));

    await waitFor(() => expect(auth.forgotPassword).toHaveBeenCalledTimes(2));
  });
});
