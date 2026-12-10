import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import "./AuthPage.css";

const REASONS = {
  limit: "You've used your free prompts. Sign up to keep chatting — your history will be saved.",
  expired: "Your session expired. Please sign in again.",
  reset: "Your password was updated. Log in with the new one.",
};

const AuthPage = () => {
  const { user, login, register, resendVerification } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [mode, setMode] = useState(state?.reason === "limit" ? "register" : state?.reason ? "login" : "register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [sentTo, setSentTo] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const isRegister = mode === "register";

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setNeedsVerification(false);
    setBusy(true);
    try {
      if (isRegister) {
        await register(email, password);
        setSentTo(email);
      } else {
        await login(email, password);
        navigate("/", { replace: true });
      }
    } catch (err) {
      setError(err.message);
      setNeedsVerification(err.code === "EMAIL_NOT_VERIFIED");
    } finally {
      setBusy(false);
    }
  };

  const resend = async (address) => {
    setError(null);
    try {
      const res = await resendVerification(address);
      setInfo(res.message);
    } catch (err) {
      setError(err.message);
    }
  };

  if (sentTo) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1>Check your email</h1>
          <div className="auth-success">
            We sent a verification link to <strong>{sentTo}</strong>. Open it to activate your account and sign in.
          </div>
          {info && <div className="auth-banner">{info}</div>}
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button type="button" className="auth-secondary" onClick={() => resend(sentTo)}>
            Resend the email
          </button>
          <button
            type="button"
            className="auth-secondary"
            onClick={() => {
              setSentTo(null);
              setMode("login");
              setInfo(null);
            }}
          >
            Back to log in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <h1>{isRegister ? "Create your account" : "Welcome back"}</h1>
        {REASONS[state?.reason] && <div className="auth-banner">{REASONS[state.reason]}</div>}
        <label>
          Email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            minLength={8}
            maxLength={72}
            autoComplete={isRegister ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {info && <div className="auth-banner">{info}</div>}
        {needsVerification && (
          <button type="button" className="auth-secondary" onClick={() => resend(email)}>
            Resend the verification email
          </button>
        )}
        <button type="submit" disabled={busy}>
          {busy ? "Please wait..." : isRegister ? "Sign up" : "Log in"}
        </button>
        {!isRegister && (
          <Link className="auth-back" to="/forgot-password">Forgot your password?</Link>
        )}
        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New here?"}{" "}
          <button type="button" onClick={() => { setMode(isRegister ? "login" : "register"); setError(null); setNeedsVerification(false); }}>
            {isRegister ? "Log in" : "Sign up"}
          </button>
        </p>
        <Link className="auth-back" to="/">← Back to chat</Link>
      </form>
    </div>
  );
};

export default AuthPage;
