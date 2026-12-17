import { useTranslation } from "../../../language";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import "./ClassSignup.css";

interface ClassSignupProps {
  classId: number;
  name: string;
  day: string;
  time: string;
  gradeGroup: string;
  schoolClass: boolean;
  totalClasses?: number;
  description?: string;
  capacity: number;
  registeredCount: number;
}

export default function ClassSignup({
  classId,
  name,
  day,
  time,
  gradeGroup,
  schoolClass,
  totalClasses = 12,
  description,
  capacity,
  registeredCount,
}: ClassSignupProps) {
  const t = useTranslation();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [registeredAs, setRegisteredAs] = useState<string | null>(null);
  const [contact, setContact] = useState({ phone: "", email: "" });
  const [studentName, setStudentName] = useState("");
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
    setContact({ phone: "", email: "" });
    setSubmitError("");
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
      age: formData.get("age") ? Number(formData.get("age")) : null,
      grade: formData.get("grade") ? Number(formData.get("grade")) : null,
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

      if (!response.ok) {
        throw new Error("Could not submit your request. Please try again.");
      }

      const result = await response.json();
      setContact({ phone: signupData.phone, email: signupData.email });
      setStudentName(signupData.fullName);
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
            ? `${registeredCount}/${capacity} - ${t("Class Full")}`
            : `${registeredCount}/${capacity} ${t("spots filled")}`}
        </span>

        <button
          type="button"
          className="class-signup-trigger"
          onClick={openModal}
          disabled={isFull}
        >
          {isFull ? t("Class Full") : t("Sign Up")}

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
              aria-label={t("Close signup form")}
            >
              x
            </button>

            {!submitted ? (
              <>
                <div className="signup-header">
                  <p className="signup-eyebrow">{t("CLASS REGISTRATION")}</p>

                  <h2 id="signup-title">{name}</h2>

                  <div className="signup-tags">
                    <span>{t(day)}</span>

                    <span>{time}</span>

                    <span>{t(gradeGroup)}</span>
                  </div>

                  {description && (
                    <p className="signup-description">{description}</p>
                  )}
                </div>

                {/* COURSE DETAILS */}

                <div className="signup-class-details">
                  <div className="signup-detail">
                    <strong>{totalClasses}</strong>
                    <span>{t("Classes")}</span>
                  </div>

                  <div className="signup-detail">
                    <strong>{time}</strong>
                    <span>{t("Class time")}</span>
                  </div>
                </div>

                {/* FORM */}

                <form className="signup-form" onSubmit={handleSubmit}>
                  <label>
                      <span>{t("Student full name *")}</span>

                      <input
                        type="text"
                        name="fullName"
                        autoFocus
                        placeholder={t("Student full name")}
                        required
                      />
                    </label>

                  <div className="signup-form-row">
                    <label>
                      <span>{t("Student age")}{!schoolClass && " *"}</span>
                      <input type="number" name="age" min={4} max={100} required={!schoolClass} placeholder={t("Example: 13")} />
                    </label>
                    <label>
                      <span>{t("School grade")}{schoolClass && " *"}</span>
                      <input type="number" name="grade" min={1} max={12} required={schoolClass} placeholder={t("Example: 8")} />
                    </label>
                  </div>

                  <label>
                    <span>{t("Phone Number *")}</span>

                    <input
                      type="tel"
                      name="phone"
                      defaultValue={contact.phone}
                      placeholder="050-000-0000"
                      required
                    />
                  </label>

                  <label>
                    <span>{t("Email *")}</span>

                    <input
                      type="email"
                      name="email"
                      defaultValue={contact.email}
                      placeholder="you@email.com"
                      required
                    />
                  </label>

                  <label>
                    <span>{t("Anything we should know?")}</span>

                    <textarea
                      name="notes"
                      rows={3}
                      placeholder={t("Previous experience, questions, special requests...")}
                    />
                  </label>

                  {submitError && <p role="alert" style={{color:"#b33b31"}}>{t(submitError)}</p>}
                  <button type="submit" className="signup-submit" disabled={submitting}>
                    {t("Sign Up")}
                  </button>

                  <p className="signup-note">
                    {t("We'll contact you to confirm your place and payment.")}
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
                <h2 id="signup-title">{t("Request received")}</h2>
                <p>{t("We received the request for")} <strong>{studentName}</strong> {t("to join")} <strong>{name}</strong>{t(". We'll contact you to confirm their place.")}</p>
                {registeredAs && <small>{t("Submitted as @")}{registeredAs}</small>}
                <button type="button" className="signup-another" onClick={() => setSubmitted(false)}>
                  {t("+ Register another student")}
                </button>
                <div className="signup-confirm-actions">
                  {registeredAs && <Link to="/profile" state={{ openClasses: true }}>{t("View my classes")}</Link>}
                  <button type="button" autoFocus onClick={closeModal}>{t("Done")}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}