import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import "./ClassSignup.css";

interface ClassSignupProps {
  classId: number;
  name: string;
  day: string;
  time: string;
  ageGroup: string;
  totalClasses?: number;
  price: number;
  description?: string;
  capacity: number;
  registeredCount: number;
}

export default function ClassSignup({
  classId,
  name,
  day,
  time,
  ageGroup,
  totalClasses = 12,
  price,
  description,
  capacity,
  registeredCount,
}: ClassSignupProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [registeredAs, setRegisteredAs] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const spotsLeft = Math.max(capacity - registeredCount, 0);
  const isFull = spotsLeft === 0;

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const openModal = () => {
    setSubmitted(false);
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isFull || submitting) return;

    const formData = new FormData(event.currentTarget);

    const signupData = {
      fullName: String(formData.get("fullName") || "").trim(),
      age: Number(formData.get("age")),
      phone: String(formData.get("phone") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      notes: String(formData.get("notes") || "").trim(),
    };

    setSubmitting(true);
    setSubmitError("");

    try {
      const response = await fetch(`/api/classes/${classId}/requests`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(signupData),
      });

      if (response.status === 409) {
        throw new Error("You already have a request or enrollment for this class. Check My classes in your profile.");
      }
      if (!response.ok) {
        throw new Error("Could not submit your request. Please try again.");
      }

      const result = await response.json();
      setRegisteredAs(result.username ?? null);
      setSubmitted(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="class-signup-area">
        <span className={`class-spots ${isFull ? "full" : ""}`}>
          {isFull
            ? `${registeredCount}/${capacity} - Class full`
            : `${registeredCount}/${capacity} spots filled  `}
        </span>

        <button
          type="button"
          className="class-signup-trigger"
          onClick={openModal}
          disabled={isFull}
        >
          {isFull ? "Class Full" : "Sign Up"}

          {!isFull && <span>&rarr;</span>}
        </button>
      </div>

      {isOpen && (
        <div className="signup-overlay" onMouseDown={closeModal}>
          <div
            className={submitted ? "signup-modal signup-confirm" : "signup-modal"}
            role="dialog"
            aria-modal="true"
            aria-labelledby="signup-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="signup-close"
              onClick={closeModal}
              aria-label="Close signup form"
            >
              x
            </button>

            {!submitted ? (
              <>
                <div className="signup-header">
                  <p className="signup-eyebrow">CLASS REGISTRATION</p>

                  <h2 id="signup-title">{name}</h2>

                  <div className="signup-tags">
                    <span>{day}</span>

                    <span>{time}</span>

                    <span>{ageGroup}</span>
                  </div>

                  {description && (
                    <p className="signup-description">{description}</p>
                  )}
                </div>

                {/* COURSE DETAILS */}

                <div className="signup-class-details">
                  <div className="signup-detail">
                    <strong>{totalClasses}</strong>
                    <span>Classes</span>
                  </div>

                  <div className="signup-detail">
                    <strong>{time}</strong>
                    <span>Class time</span>
                  </div>

                  <div className="signup-detail">
                    <strong>&#8362;{price}</strong>
                    <span>Total price</span>
                  </div>
                </div>

                {/* FORM */}

                <form className="signup-form" onSubmit={handleSubmit}>
                  <div className="signup-form-row">
                    <label>
                      <span>Student full name *</span>

                      <input
                        type="text"
                        name="fullName"
                        placeholder="Student full name"
                        required
                      />
                    </label>

                    <label>
                      <span>Age *</span>

                      <input
                        type="number"
                        name="age"
                        placeholder="Age"
                        min={4}
                        max={100}
                        required
                      />
                    </label>
                  </div>

                  <label>
                    <span>Phone Number *</span>

                    <input
                      type="tel"
                      name="phone"
                      placeholder="050-000-0000"
                      required
                    />
                  </label>

                  <label>
                    <span>Email *</span>

                    <input
                      type="email"
                      name="email"
                      placeholder="you@email.com"
                      required
                    />
                  </label>

                  <label>
                    <span>Anything we should know?</span>

                    <textarea
                      name="notes"
                      rows={3}
                      placeholder="Previous experience, questions, special requests..."
                    />
                  </label>

                  {submitError && <p role="alert" style={{color:"#b33b31"}}>{submitError}</p>}
                  <button type="submit" className="signup-submit" disabled={submitting}>
                    Sign Up
                  </button>

                  <p className="signup-note">
                    We'll contact you to confirm your place and payment.
                  </p>
                </form>
              </>
            ) : (
              <div className="signup-success">
                <div className="signup-success-icon" aria-hidden="true">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                </div>
                <h2 id="signup-title">Request received</h2>
                <p>Thanks for signing up for <strong>{name}</strong>. We'll contact you soon to confirm your place.</p>
                {registeredAs && <small>Submitted as @{registeredAs}</small>}
                <div className="signup-confirm-actions">
                  {registeredAs && <Link to="/profile" state={{ openClasses: true }}>View my classes</Link>}
                  <button type="button" autoFocus onClick={closeModal}>Done</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}