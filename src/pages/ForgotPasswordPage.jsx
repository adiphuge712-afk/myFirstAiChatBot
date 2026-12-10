import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import "./AuthPage.css";

const ForgotPasswordPage = () => {
  const { forgotPassword, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const requestCode = (e) => {
    e?.preventDefault();
    return run(async () => {
      const res = await forgotPassword(email);
      setInfo(res.message);
      setStep("reset");
    });
  };

  const submitReset = (e) => {
    e.preventDefault();
    return run(async () => {
      await resetPassword(email, otp, newPassword);
      navigate("/auth", { replace: true, state: { reason: "reset" } });
    });
  };

  return (
    <div className="auth-page">
      {step === "email" ? (
        <form className="auth-card" onSubmit={requestCode}>
          <h1>Forgot your password?</h1>
          <p className="auth-switch">Enter your email and we will send you a 6-digit code.</p>
          <label>
            Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button type="submit" disabled={busy}>{busy ? "Please wait..." : "Send code"}</button>
          <Link className="auth-back" to="/auth">← Back to log in</Link>
        </form>
      ) : (
        <form className="auth-card" onSubmit={submitReset}>
          <h1>Enter your code</h1>
          {info && <div className="auth-banner">{info}</div>}
          <label>
            6-digit code
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              pattern="\d{6}"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          <label>
            New password
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button type="submit" disabled={busy}>{busy ? "Please wait..." : "Reset password"}</button>
          <button type="button" className="auth-secondary" disabled={busy} onClick={requestCode}>
            Send a new code
          </button>
          <Link className="auth-back" to="/auth">← Back to log in</Link>
        </form>
      )}
    </div>
  );
};

export default ForgotPasswordPage;
