import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import "./AuthPage.css";

type Mode = "login" | "signup";
export default function AuthPage({ mode }: { mode: Mode }) {
  const navigate = useNavigate();
  const [values, setValues] = useState({ username: "", email: "", password: "", firstName: "", lastName: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";
  function update(key: keyof typeof values, value: string) { setValues(old => ({ ...old, [key]: value })); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSuccess(""); setBusy(true);
    try {
      const payload = signup ? values : { email: values.email, password: values.password };
      const response = await fetch(`/api/auth/${signup ? "register" : "login"}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Something went wrong. Please try again.");
      if (signup) {
        setSuccess("Account created! You can log in now.");
        setValues(old => ({ ...old, password: "" }));
      } else {
        // The current API only verifies credentials; it does not issue a session/token.
        setSuccess(`Welcome back, ${result.firstName || result.username || "artist"}! Login verified.`);
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Request failed"); }
    finally { setBusy(false); }
  }
  return <><Navbar /><main className="auth-page"><section className="auth-art"><div className="auth-art-content"><span className="auth-eyebrow">ARTSCHOOL · CREATE & CONNECT</span><h1>Art is better<br/><em>together.</em></h1><p>A place for creative minds to learn, share, and grow.</p></div></section><section className="auth-form-side"><div className="auth-panel"><span className="auth-kicker">WELCOME TO ARTSCHOOL</span><h2>{signup ? "Create your account" : "Welcome back"}</h2><p className="auth-intro">{signup ? "Join our creative community today." : "Log in to continue your creative journey."}</p><form onSubmit={submit}>
  {signup && <><div className="auth-two"><label>First name<input autoComplete="given-name" value={values.firstName} onChange={e=>update("firstName",e.target.value)} placeholder="First name" /></label><label>Last name<input autoComplete="family-name" value={values.lastName} onChange={e=>update("lastName",e.target.value)} placeholder="Last name" /></label></div><label>Username<input required maxLength={50} autoComplete="username" value={values.username} onChange={e=>update("username",e.target.value)} placeholder="Your username" /></label></>}
  <label>Email address<input required type="email" autoComplete="email" value={values.email} onChange={e=>update("email",e.target.value)} placeholder="you@example.com" /></label>
  <label>Password<input required type="password" minLength={signup ? 8 : undefined} autoComplete={signup ? "new-password" : "current-password"} value={values.password} onChange={e=>update("password",e.target.value)} placeholder={signup ? "At least 8 characters" : "Your password"} /></label>
  {error && <p className="auth-error" role="alert">{error}</p>}{success && <p className="auth-success" role="status">{success} {signup && <Link to="/login">Log in</Link>}</p>}
  <button className="auth-submit" disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Log in"}<span aria-hidden="true">→</span></button>
  </form><p className="auth-switch">{signup ? "Already have an account?" : "New to ArtSchool?"} <Link to={signup ? "/login" : "/signup"} onClick={()=>{setError("");setSuccess("");setValues({username:"",email:"",password:"",firstName:"",lastName:""});}}>{signup ? "Log in" : "Create an account"}</Link></p><button className="auth-back" onClick={()=>navigate("/")}>← Back to ArtSchool</button></div></section></main><Footer /></>;
}
