import { useContext } from "react";
import { SiteContext } from "../../siteAccess";
import { useTranslation } from "../../language";
import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import "../Auth/AuthPage.css";

export default function Login() {
  const t = useTranslation();
  const {access} = useContext(SiteContext);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const {state} = useLocation();
  const [message, setMessage] = useState(state?.created ? "Check your inbox to verify your email." : "");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        throw new Error("Invalid email or password");
      }
const meResponse = await fetch("/api/auth/me", {
  credentials: "include",
});

if (!meResponse.ok) {
  throw new Error("Could not verify your login");
}

const user: { isHost: boolean } = await meResponse.json();

if (user.isHost) {
  window.location.replace("/host");
} else {
  window.location.replace("/");
}    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">{t("ARTSCHOOL")}</div>

        <h1>{t("Welcome Back")}</h1>
        <p className="auth-subtitle">
          {t("Sign in to continue your creative journey.")}
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">{t("Email")}</label>
          <input
            id="email"
            type="email"
            placeholder={t("Enter your email")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label htmlFor="password">{t("Password")}</label>
          <input
            id="password"
            type="password"
            placeholder={t("Enter your password")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && <p className="auth-error">{t(error)}</p>}
          {message && <p className="auth-success">{t(message)}</p>}

          <button type="submit" disabled={loading}>
            {loading ? t("Signing in...") : t("Log In")}
          </button>
        </form>

        <p className="auth-footer"><Link to="/reset">{t("Forgot password?")}</Link></p>
        {access?.maintenance === false && <p className="auth-footer">
          {t("Don't have an account?")} <Link to="/signup">{t("Sign Up")}</Link>
        </p>}
      </div>
    </main>
  );
}
