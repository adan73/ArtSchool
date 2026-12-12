
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../Auth/AuthPage.css";

export default function Signup() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function updateField(name: string, value: string) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || "Registration failed");
      }

      navigate("/login");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">ARTSCHOOL</div>

        <h1>Create Account</h1>
        <p className="auth-subtitle">
          Join our creative community.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="auth-name-row">
            <div>
              <label htmlFor="firstName">First Name</label>
              <input
                id="firstName"
                placeholder="First name"
                value={form.firstName}
                onChange={(e) =>
                  updateField("firstName", e.target.value)
                }
                required
              />
            </div>

            <div>
              <label htmlFor="lastName">Last Name</label>
              <input
                id="lastName"
                placeholder="Last name"
                value={form.lastName}
                onChange={(e) =>
                  updateField("lastName", e.target.value)
                }
                required
              />
            </div>
          </div>

          <label htmlFor="username">Username</label>
          <input
            id="username"
            placeholder="Choose a username"
            value={form.username}
            onChange={(e) =>
              updateField("username", e.target.value)
            }
            required
          />

          <label htmlFor="signupEmail">Email</label>
          <input
            id="signupEmail"
            type="email"
            placeholder="Enter your email"
            value={form.email}
            onChange={(e) =>
              updateField("email", e.target.value)
            }
            required
          />

          <label htmlFor="signupPassword">Password</label>
          <input
            id="signupPassword"
            type="password"
            minLength={8}
            placeholder="At least 8 characters"
            value={form.password}
            onChange={(e) =>
              updateField("password", e.target.value)
            }
            required
          />

          {error && <p className="auth-error">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Sign Up"}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account?{" "}
          <Link to="/login">Log In</Link>
        </p>
      </div>
    </main>
  );
}
