import { toast } from "react-toastify";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { UserRound, Mail, Phone, LockKeyhole, Eye, EyeOff } from "lucide-react";
import { register } from "../../services/authService";
import { useAuth } from "../../context/AuthContext";

const notifyError = (setter, value) => { setter(value); if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };
const notifySuccess = (setter, value) => { if (value) toast.success(value); if (setter) setter(""); };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const namePattern = /^[A-Za-z][A-Za-z .'-]{1,49}$/;
const phonePattern = /^[0-9+()\-\s]{10,20}$/;

export default function Register() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    privacyConsent: false,
  });
  const [error, setErrorState] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.state?.message) toast.success(location.state.message);
  }, [location.state?.message]);

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    notifyError(setErrorState, "");
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();
    const password = form.password;
    if (!name) return notifyError(setErrorState, "Please enter your full name.");
    if (!namePattern.test(name))
      return notifyError(setErrorState,
        "Name must be 2-50 characters and contain letters, spaces, apostrophes or hyphens only.",
      );
    if (!email) return notifyError(setErrorState, "Please enter your email address.");
    if (!emailPattern.test(email))
      return notifyError(setErrorState, "Please enter a valid email address.");
    if (phone && !phonePattern.test(phone))
      return notifyError(setErrorState, "Please enter a valid phone number.");
    if (!password) return notifyError(setErrorState, "Please create a password.");
    if (password.length < 8)
      return notifyError(setErrorState, "Password must be at least 8 characters.");
    if (password.length > 128)
      return notifyError(setErrorState, "Password cannot exceed 128 characters.");
    if (!form.privacyConsent)
      return notifyError(setErrorState, "Please accept the Privacy Policy and Terms to continue.");
    setLoading(true);
    try {
      const response = await register({ ...form, name, email, phone });
      if (!response?.token || !response?.user)
        throw new Error(
          "Registration response was incomplete. Please try signing in.",
        );
      if (!signIn(response)) throw new Error("Your account was created, but sign-in could not be completed. Please sign in again.");
      const destination = location.state?.from || "/dashboard";
      navigate(destination, {
        replace: true,
        state: { registeredForContact: destination === "/contact" },
      });
    } catch (err) {
      notifyError(setErrorState,
        err.response?.data?.message || err.message || "Registration failed.",
      );
    } finally {
      setLoading(false);
    }
  };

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
          poster="/videos/grandelle-pool-poster.jpg"
        >
          <source src="/videos/grandelle-pool.mp4" type="video/mp4" />
        </video>
        <span className="auth-backdrop-shade" />
      </div>

      <div className="auth-stage auth-stage--register">
        <aside className="auth-story" aria-hidden="true">
          <span className="auth-story-mark">G</span>
          <span className="auth-story-eyebrow">The Grandelle · Karachi</span>
          <h2>One account.<br /><em>Every stay remembered.</em></h2>
          <p>Save your details, follow your reservations and reach the hotel team without repeating yourself.</p>
          <span className="auth-story-foot">Private guest access · Secure by design</span>
        </aside>

        <div className="auth-card wide">
          <div className="auth-brand">
            <span className="logo-mark">G</span>
            <div>
              <b>GRANDELLE</b>
              <small>HOTEL &amp; GUEST EXPERIENCE</small>
            </div>
          </div>
          <span className="eyebrow">Begin your stay</span>
          <h1>Create account</h1>
          <p>Join The Grandelle and keep your stays in one quiet place.</p>
          {location.state?.message && (
            <div className="notice" role="status">
              {location.state.message}
            </div>
          )}
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          <form onSubmit={submit} className="stack-form" noValidate>
            <label>
              Full name
              <div className="input-icon">
                <UserRound />
                <input
                  value={form.name}
                  onChange={update("name")}
                  autoComplete="name"
                  required
                  minLength="2"
                  maxLength="50"
                  placeholder="Your full name"
                />
              </div>
            </label>
            <label>
              Email
              <div className="input-icon">
                <Mail />
                <input
                  type="email"
                  value={form.email}
                  onChange={update("email")}
                  autoComplete="email"
                  required
                  maxLength="254"
                  placeholder="Enter your email"
                />
              </div>
            </label>
            <label>
              Phone
              <div className="input-icon">
                <Phone />
                <input
                  type="tel"
                  value={form.phone}
                  onChange={update("phone")}
                  autoComplete="tel"
                  inputMode="tel"
                  maxLength="20"
                  placeholder="Optional phone number"
                />
              </div>
            </label>
            <label>
              Password
              <div className="input-icon">
                <LockKeyhole />
                <input
                  type={showPassword ? "text" : "password"}
                  minLength="8"
                  maxLength="128"
                  value={form.password}
                  onChange={update("password")}
                  autoComplete="new-password"
                  required
                  placeholder="At least 8 characters"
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
            <label className="auth-consent">
              <input
                type="checkbox"
                checked={Boolean(form.privacyConsent)}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    privacyConsent: event.target.checked,
                  }))
                }
                required
                style={{
                  appearance: "auto",
                  WebkitAppearance: "checkbox",
                  accentColor: "#526044",
                  width: "16px",
                  height: "16px",
                  minWidth: "16px",
                  opacity: 1,
                  cursor: "pointer",
                  flexShrink: 0,
                  position: "static",
                }}
              />

              <span>
                I have read and agree to the{" "}
                <Link to="/privacy">Privacy Policy</Link> and{" "}
                <Link to="/terms">Terms & Conditions</Link>.
              </span>
            </label>
            <button className="btn btn-primary full-btn" disabled={loading || !form.privacyConsent}>
              {loading ? "Creating..." : "Create account"}
            </button>
          </form>
          <p className="auth-foot">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
          <Link to="/" className="auth-back">
            ← Return to The Grandelle
          </Link>
        </div>
      </div>
    </main>
  );
}
