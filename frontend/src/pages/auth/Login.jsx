import { toast } from "react-toastify";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { LockKeyhole, Mail, Eye, EyeOff, ShieldCheck, KeyRound, X } from "lucide-react";
import { getGoogleConfig, googleLogin, login, forgotPassword, resetPassword } from "../../services/authService";
import { useAuth } from "../../context/AuthContext";

const notifyError = (setter, value) => { setter(value); if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const GOOGLE_SCRIPT_ID = "google-identity-script";

function GoogleGlyph() {
  return (
    <svg className="google-glyph" viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function Login() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setErrorState] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState("email");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [recoveryError, setRecoveryError] = useState("");
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [google, setGoogle] = useState({ clientId: "", enabled: false, ready: false, failed: false, loading: false });
  const googleSlotRef = useRef(null);
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const destination = location.state?.from || "/dashboard";

  const handleGoogleCredential = useCallback(async (response) => {
    const credential = response?.credential;
    if (!credential) {
      notifyError(setErrorState, "Google sign-in did not return a credential. Please try again.");
      return;
    }
    notifyError(setErrorState, "");
    setGoogle((current) => ({ ...current, loading: true }));
    try {
      const result = await googleLogin(credential);
      if (!result?.token || !result?.user) throw new Error("Google sign-in response was incomplete.");
      if (!signIn(result)) throw new Error("Your sign-in could not be completed. Please try again.");
      toast.success(result.message || "Signed in with Google.");
      navigate(destination, { replace: true });
    } catch (err) {
      const message = !err?.response
        ? err?.code === "ECONNABORTED"
          ? "Google sign-in took too long to respond. Please try again."
          : "The hotel service could not be reached. Check that the backend is running and try again."
        : err.response.data?.message || err.message || "Google sign-in failed. Please use your email and password.";
      notifyError(setErrorState, message);
    } finally {
      setGoogle((current) => ({ ...current, loading: false }));
    }
  }, [destination, navigate, signIn]);

  
  useEffect(() => {
    let active = true;
    const envClientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();
    getGoogleConfig()
      .then((config) => {
        if (!active) return;
        const clientId = String(config?.clientId || envClientId || "").trim();
        setGoogle((current) => ({ ...current, clientId, enabled: Boolean(clientId && (config?.enabled || envClientId)) }));
      })
      .catch(() => {
        if (!active) return;
        setGoogle((current) => ({ ...current, clientId: envClientId, enabled: Boolean(envClientId) }));
      });
    return () => { active = false; };
  }, []);

  
  useEffect(() => {
    if (!google.enabled || !google.clientId) return undefined;
    let cancelled = false;

    const renderGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id) return;
      try {
        window.google.accounts.id.initialize({
          client_id: google.clientId,
          callback: handleGoogleCredential,
          ux_mode: "popup",
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        if (googleSlotRef.current) {
          googleSlotRef.current.innerHTML = "";
          window.google.accounts.id.renderButton(googleSlotRef.current, {
            type: "standard",
            theme: "outline",
            size: "large",
            text: "signin_with",
            shape: "pill",
            logo_alignment: "left",
            width: Math.max(240, Math.min(360, Math.round(googleSlotRef.current.clientWidth || 340))),
          });
        }
        setGoogle((current) => ({ ...current, ready: true, failed: false }));
      } catch {
        setGoogle((current) => ({ ...current, failed: true }));
      }
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
      return () => { cancelled = true; };
    }

    let script = document.getElementById(GOOGLE_SCRIPT_ID);
    if (!script) {
      script = document.createElement("script");
      script.id = GOOGLE_SCRIPT_ID;
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => renderGoogleButton();
    const handleFailure = () => {
      if (!cancelled) setGoogle((current) => ({ ...current, failed: true, ready: false }));
    };
    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleFailure);

    return () => {
      cancelled = true;
      script?.removeEventListener("load", handleLoad);
      script?.removeEventListener("error", handleFailure);
    };
  }, [google.enabled, google.clientId, handleGoogleCredential]);

  const explainGoogleSetup = () => {
    toast.info(
      "Google sign-in is ready to use, but it needs a Google OAuth client ID. Add GOOGLE_CLIENT_ID to backend/.env and VITE_GOOGLE_CLIENT_ID to frontend/.env, then restart both servers.",
      { toastId: "grandelle-google-setup", autoClose: 8000 },
    );
  };

  const submit = async (event) => {
    event.preventDefault();
    notifyError(setErrorState, "");
    const email = form.email.trim().toLowerCase();
    const password = form.password;
    if (!email) return notifyError(setErrorState, "Please enter your email address.");
    if (!emailPattern.test(email))
      return notifyError(setErrorState, "Please enter a valid email address.");
    if (!password) return notifyError(setErrorState, "Please enter your password.");
    setLoading(true);
    try {
      const response = await login({ email, password });
      if (!response?.token || !response?.user)
        throw new Error("Login response was incomplete.");
      if (!signIn(response)) throw new Error("Your sign-in could not be completed. Please try again.");
      navigate(destination, { replace: true });
    } catch (err) {
      const message = !err?.response
        ? err?.code === "ECONNABORTED"
          ? "The hotel service took too long to respond. Please try again."
          : "The hotel service could not be reached. Check that the backend is running and the API URL is correct."
        : err.response.status === 503
          ? err.response.data?.message || "Sign-in is temporarily unavailable while the hotel database reconnects. Please try again."
          : err.response.data?.message || err.message || "Login failed. Check your email and password.";
      notifyError(setErrorState, message);
    } finally {
      setLoading(false);
    }
  };

  const openRecovery = () => {
    setRecoveryEmail(form.email.trim().toLowerCase());
    setRecoveryCode("");
    setNewPassword("");
    setConfirmNewPassword("");
    setRecoveryError("");
    setRecoveryMessage("");
    setRecoveryStep("email");
    setRecoveryOpen(true);
  };

  const closeRecovery = () => {
    if (recoveryLoading) return;
    setRecoveryOpen(false);
    setRecoveryError("");
    setRecoveryMessage("");
  };

  const requestResetCode = async (event) => {
    event?.preventDefault();
    const email = recoveryEmail.trim().toLowerCase();
    if (!emailPattern.test(email)) {
      setRecoveryError("Please enter a valid account email address.");
      return;
    }
    setRecoveryLoading(true);
    setRecoveryError("");
    setRecoveryMessage("");
    try {
      const response = await forgotPassword({ email });
      setRecoveryEmail(email);
      setRecoveryMessage(response?.message || "If this email is registered, a reset code has been sent to it.");
      setRecoveryStep("code");
    } catch (err) {
      setRecoveryError(err?.response?.data?.message || "The reset email could not be sent. Please try again.");
    } finally {
      setRecoveryLoading(false);
    }
  };

  const submitNewPassword = async (event) => {
    event.preventDefault();
    setRecoveryError("");
    if (!/^\d{6}$/.test(recoveryCode)) {
      setRecoveryError("Enter the 6-digit code from your reset email.");
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      setRecoveryError("Your new password must contain at least 8 characters.");
      return;
    }
    if (new TextEncoder().encode(newPassword).length > 72) {
      setRecoveryError("Your password must be no more than 72 UTF-8 bytes.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setRecoveryError("The new passwords do not match.");
      return;
    }

    setRecoveryLoading(true);
    try {
      const response = await resetPassword({
        email: recoveryEmail.trim().toLowerCase(),
        code: recoveryCode,
        password: newPassword,
      });
      toast.success(response?.message || "Your password has been updated. Sign in with your new password.");
      setForm((current) => ({ ...current, email: recoveryEmail.trim().toLowerCase(), password: "" }));
      setRecoveryOpen(false);
      setRecoveryMessage("");
      setRecoveryCode("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err) {
      setRecoveryError(err?.response?.data?.message || "The password could not be reset. Check the code and try again.");
    } finally {
      setRecoveryLoading(false);
    }
  };

  const googleBusy = google.loading || (google.enabled && !google.ready && !google.failed);

  return (
    <main className="auth-page auth-page--video">
      <div className="auth-backdrop" aria-hidden="true">
        <video
          className="auth-backdrop-video"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/videos/grandelle-house-poster.jpg"
        >
          <source src="/videos/grandelle-house.mp4" type="video/mp4" />
        </video>
        <span className="auth-backdrop-shade" />
      </div>

      <div className="auth-stage">
        <aside className="auth-story" aria-hidden="true">
          <span className="auth-story-mark">G</span>
          <span className="auth-story-eyebrow">The Grandelle · Karachi</span>
          <h2>Arrive as a guest.<br /><em>Leave as a regular.</em></h2>
          <p>Sign in to review your stay, request services and keep every detail in one quiet place.</p>
          <span className="auth-story-foot"><ShieldCheck size={15} strokeWidth={1.5} /> Secure access to your guest workspace</span>
        </aside>

        <div className="auth-card">
          <div className="auth-brand">
            <span className="logo-mark">G</span>
            <div>
              <b>GRANDELLE</b>
              <small>HOTEL &amp; GUEST EXPERIENCE</small>
            </div>
          </div>
          <span className="eyebrow">Welcome back</span>
          <h1>Sign in</h1>
          <p>Sign in to manage your stay or access your hotel workspace.</p>
          {error && <div className="auth-error" role="alert" aria-live="polite">{error}</div>}

          <div className="auth-google">
            {google.enabled && !google.failed ? (
              <div className="auth-google-official" ref={googleSlotRef} />
            ) : (
              <button
                type="button"
                className="auth-google-button"
                onClick={explainGoogleSetup}
                aria-label="Sign in with Google"
              >
                <GoogleGlyph />
                <span>Sign in with Google</span>
              </button>
            )}
            {googleBusy && google.enabled && !google.failed && (
              <span className="auth-google-status" role="status">Preparing Google sign-in…</span>
            )}
          </div>

          <div className="auth-divider" aria-hidden="true"><span>or continue with email</span></div>

          <form
            onSubmit={submit}
            className="stack-form"
            autoComplete="off"
            noValidate
          >
            <label>
              Email
              <div className="input-icon">
                <Mail />
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => { setForm({ ...form, email: e.target.value }); if (error) setErrorState(""); }}
                  autoComplete="email"
                  required
                  maxLength="254"
                  placeholder="Enter your email"
                />
              </div>
            </label>
            <label>
              Password
              <div className="input-icon">
                <LockKeyhole />
                <input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => { setForm({ ...form, password: e.target.value }); if (error) setErrorState(""); }}
                  autoComplete="current-password"
                  required
                  maxLength="128"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
            <div className="auth-form-support-row">
              <button type="button" className="auth-forgot-button" onClick={openRecovery}>
                Forgot password?
              </button>
            </div>
            <button className="btn btn-primary full-btn" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
          {recoveryOpen && (
            <section className="auth-recovery-panel" aria-label="Password recovery">
              <div className="auth-recovery-heading">
                <div>
                  <span className="auth-recovery-icon"><KeyRound size={17} /></span>
                  <div>
                    <strong>Reset your password</strong>
                    <small>{recoveryStep === "email" ? "We will send a secure code to your email." : "Enter the code sent to your email and choose a new password."}</small>
                  </div>
                </div>
                <button type="button" className="auth-recovery-close" onClick={closeRecovery} aria-label="Close password recovery"><X size={17} /></button>
              </div>
              {recoveryError && <div className="auth-error" role="alert">{recoveryError}</div>}
              {recoveryMessage && <div className="auth-recovery-message" role="status">{recoveryMessage}</div>}
              {recoveryStep === "email" ? (
                <form className="stack-form" onSubmit={requestResetCode}>
                  <label>Email address
                    <div className="input-icon"><Mail /><input type="email" value={recoveryEmail} onChange={(event) => setRecoveryEmail(event.target.value)} autoComplete="email" maxLength="254" placeholder="Enter your account email" required /></div>
                  </label>
                  <button className="btn btn-primary full-btn" type="submit" disabled={recoveryLoading}>{recoveryLoading ? "Sending code…" : "Send reset code"}</button>
                </form>
              ) : (
                <form className="stack-form" onSubmit={submitNewPassword}>
                  <label>Account email
                    <div className="input-icon"><Mail /><input type="email" value={recoveryEmail} onChange={(event) => setRecoveryEmail(event.target.value)} autoComplete="email" maxLength="254" required /></div>
                  </label>
                  <label>6-digit reset code
                    <input className="auth-recovery-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength="6" value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" required />
                  </label>
                  <label>New password
                    <input type="password" autoComplete="new-password" maxLength="128" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="At least 8 characters" required />
                  </label>
                  <label>Confirm new password
                    <input type="password" autoComplete="new-password" maxLength="128" value={confirmNewPassword} onChange={(event) => setConfirmNewPassword(event.target.value)} placeholder="Enter your new password again" required />
                  </label>
                  <button className="btn btn-primary full-btn" type="submit" disabled={recoveryLoading}>{recoveryLoading ? "Updating password…" : "Update password"}</button>
                  <button type="button" className="auth-forgot-button auth-resend-button" onClick={requestResetCode} disabled={recoveryLoading}>Resend reset code</button>
                </form>
              )}
            </section>
          )}

          <p className="auth-foot">
            Don't have an account? <Link to="/register">Create one</Link>
          </p>
          <Link to="/" className="auth-back">
            ← Return to The Grandelle
          </Link>
        </div>
      </div>
    </main>
  );
}
