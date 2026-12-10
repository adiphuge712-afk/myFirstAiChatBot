import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import "./AuthPage.css";

// The emailed link only opens this page; the token is spent by a POST from here. That way mail scanners that
// pre-open links in messages cannot use the token up before the person clicks it.
const VerifyEmailPage = () => {
  const { verifyEmail } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token");
  const [error, setError] = useState(token ? null : "This verification link is incomplete.");
  const started = useRef(false);

  useEffect(() => {
    // React StrictMode runs effects twice in development; the token is single-use, so only call once.
    if (!token || started.current) return;
    started.current = true;
    verifyEmail(token)
      .then(() => navigate("/", { replace: true }))
      .catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>{error ? "Verification failed" : "Verifying your email..."}</h1>
        {error ? (
          <>
            <div className="auth-error" role="alert">{error}</div>
            <Link className="auth-back" to="/auth">Back to log in to request a new link</Link>
          </>
        ) : (
          <p className="auth-switch">One moment, we are confirming your address.</p>
        )}
      </div>
    </div>
  );
};

export default VerifyEmailPage;
