import { useTranslation } from "../../language";
import { useEffect, useMemo, useState } from "react";
import "./Classes.css";

interface ClassRequest {
  id: number;
  classId: number;
  className: string;
  username: string | null;
  fullName: string;
  age: number | null;
  grade: number | null;
  phone: string;
  email: string;
  notes: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
  declineReason: string | null;
  createdAt: string;
}

type Filter = "ALL" | "PENDING" | "ACCEPTED" | "DECLINED";

interface ClassRequestsProps {
  onBack: () => void;
}

export default function ClassRequests({ onBack }: ClassRequestsProps) {
  const t = useTranslation();
  const [requests, setRequests] = useState<ClassRequest[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selected, setSelected] = useState<ClassRequest | null>(null);
  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [declineReason, setDeclineReason] = useState("");

  useEffect(() => {
    let active = true;

    async function loadRequests() {
      try {
        const response = await fetch("/api/classes/requests", {
          credentials: "include", signal:AbortSignal.timeout(15000),
        });

        if (!response.ok) {
          throw new Error("Failed to load registration requests.");
        }

        const data: ClassRequest[] = await response.json();

        if (active) {
          setRequests(data);
        }
      } catch {
        if (active) {
          setError("Failed to load registration requests.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadRequests();

    return () => {
      active = false;
    };
  }, [attempt]);

  const pendingCount = requests.filter(
    (request) => request.status === "PENDING",
  ).length;

  const acceptedCount = requests.filter(
    (request) => request.status === "ACCEPTED",
  ).length;

  const declinedCount = requests.filter(
    (request) => request.status === "DECLINED",
  ).length;

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();

    return requests
      .filter((request) => {
        const matchesFilter = filter === "ALL" || request.status === filter;

        const matchesSearch =
          !query ||
          [
            request.username,
            request.fullName,
            request.className,
            request.email,
            request.phone,
          ].some((value) => (value ?? "").toLowerCase().includes(query));

        return matchesFilter && matchesSearch;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, [requests, search, filter]);

  async function decideRequest(
    request: ClassRequest,
    status: "ACCEPTED" | "DECLINED",
    reason = "",
  ) {
    if (busyId !== null) return;

    setBusyId(request.id);
    setError("");

    try {
      const response = await fetch(
        `/api/classes/${request.classId}/requests/${request.id}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status,
            declineReason: status === "DECLINED" ? reason : null,
          }),
        },
      );

      if (!response.ok) {
        let message = "Failed to update request.";

        if (response.status === 409) {
          message = "This request was already decided or the class is full.";
        }

        throw new Error(message);
      }

      const updated: ClassRequest = await response.json();

      setRequests((previous) =>
        previous.map((item) => (item.id === updated.id ? updated : item)),
      );

      setSelected(updated);
      setShowDeclineModal(false);
      setDeclineReason("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update request.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function archiveRequest(request: ClassRequest) {
    if (busyId !== null) return;
    if (request.status === "PENDING") return;
    const warning = t("Remove this answered request from the host list? Enrollment will stay the same.");
    if (!window.confirm(warning + "\n\n" + request.fullName + " - " + request.className)) return;

    setBusyId(request.id);
    setError("");
    const base = "/api/classes/" + request.classId;
    const url = base + "/requests/" + request.id + "/archive?status=" + request.status;
    try {
      const response = await fetch(url, {
        method: "PATCH", credentials: "include", signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error();
      setRequests(items => items.filter(item => item.id !== request.id));
      setSelected(current => current?.id === request.id ? null : current);
    } catch {
      window.alert(t("Could not archive the request. Refresh the list and try again."));
    } finally {
      setBusyId(null);
    }
  }

  function formatDate(value: string) {
    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString(t("en-GB"), {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
  }

  return (
    <div className="class-requests-page">
      <button type="button" className="class-requests-back" onClick={onBack}>
        <span aria-hidden="true">←</span>
        {t("Back to Classes")}
      </button>

      <header className="class-requests-page-header">
        <div>
          <span className="class-requests-eyebrow">{t("CLASS MANAGEMENT")}</span>

          <h1>{t("Registration Requests")}</h1>

          <p>
            {t("Review new applications, contact students, and manage class registration requests.")}
          </p>
        </div>
      </header>

      <section className="class-requests-stats">
        <div className="class-requests-stat">
          <span>{t("Total Requests")}</span>
          <strong>{loading ? "—" : requests.length}</strong>
          <small>{t("All applications")}</small>
        </div>

        <div className="class-requests-stat">
          <span>{t("Pending")}</span>
          <strong>{loading ? "—" : pendingCount}</strong>
          <small>{t("Waiting for a decision")}</small>
        </div>

        <div className="class-requests-stat">
          <span>{t("Accepted")}</span>
          <strong>{loading ? "—" : acceptedCount}</strong>
          <small>{t("Students enrolled")}</small>
        </div>

        <div className="class-requests-stat">
          <span>{t("Declined")}</span>
          <strong>{loading ? "—" : declinedCount}</strong>
          <small>{t("Applications declined")}</small>
        </div>
      </section>

      <section className="class-requests-content">
        <div className="class-requests-toolbar">
          <div>
            <h2>{t("All Applications")}</h2>
            <p>{filteredRequests.length} {t("requests shown")}</p>
          </div>

          <div className="class-requests-tools">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("Search name, class, email...")}
              aria-label={t("Search requests")}
            />

            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value as Filter)}
              aria-label={t("Filter requests")}
            >
              <option value="ALL">{t("All Requests")}</option>
              <option value="PENDING">{t("Pending")}</option>
              <option value="ACCEPTED">{t("Accepted")}</option>
              <option value="DECLINED">{t("Declined")}</option>
            </select>
          </div>
        </div>

        {error && (
          <p className="class-requests-error" role="alert">
            {t(error)} {error==="Failed to load registration requests." && <button type="button" onClick={()=>{setLoading(true);setError("");setAttempt(n=>n+1)}}>{t("Try again")}</button>}
          </p>
        )}

        {loading ? (
          <div className="class-requests-empty">{t("Loading requests...")}</div>
        ) : error && requests.length === 0 ? null : filteredRequests.length === 0 ? (
          <div className="class-requests-empty">
            <div className="class-requests-empty-icon">✉</div>
            <h3>{t("No requests found")}</h3>
            <p>
              {requests.length === 0
                ? t("Registration requests will appear here when students apply.")
                : t("Try changing your search or filter.")}
            </p>
          </div>
        ) : (
          <div className="class-requests-table-scroll">
            <table className="class-requests-table">
              <thead>
                <tr>
                  <th>{t("Applicant")}</th>
                  <th>{t("Class")}</th>
                  <th>{t("Phone")}</th>
                  <th>{t("Submitted")}</th>
                  <th>{t("Status")}</th>
                  <th>{t("Action")}</th>
                </tr>
              </thead>

              <tbody>
                {filteredRequests.map((request) => (
                  <tr key={request.id}>
                    <td>
                      <div className="class-requests-person">
                        <div className="class-requests-avatar">
                          {request.fullName.charAt(0).toUpperCase()}
                        </div>

                        <div>
                          <strong>{request.fullName}</strong>
                          {request.username && <span>@{request.username}</span>}
                          <span>{request.email}</span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="class-requests-class-name">
                        {request.className}
                      </span>
                    </td>

                    <td>{request.phone}</td>

                    <td>{formatDate(request.createdAt)}</td>

                    <td>
                      <span
                        className={`class-requests-status ${request.status.toLowerCase()}`}
                      >
                        <span className="class-requests-status-dot" />
                        {request.status === "ACCEPTED"
                          ? t("Accepted")
                          : request.status === "DECLINED"
                            ? t("Declined")
                            : t("Pending")}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="class-requests-view-btn"
                        onClick={() => setSelected(request)}
                      >
                        {t("View Details →")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <div
          className="class-requests-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelected(null);
            }
          }}
        >
          <div
            className="class-requests-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-request-details-title"
          >
            <div className="class-requests-modal-header">
              <div>
                <span className="class-requests-eyebrow">
                  {t("APPLICATION DETAILS")}
                </span>
                <h2 id="class-request-details-title">{selected.fullName}</h2>
                <p>{selected.className}</p>
              </div>

              <button
                type="button"
                className="class-requests-close"
                onClick={() => setSelected(null)}
                aria-label={t("Close details")}
              >
                ×
              </button>
            </div>

            <div className="class-requests-detail-grid">
              <div>
                <span>{t("Full Name")}</span>
                <strong>{selected.fullName}</strong>{selected.username && <span> (@{selected.username})</span>}
              </div>

              <div>
                <span>{t("School grade")}</span>
                <strong>{selected.grade ? t("Grade ") + selected.grade : t("Not provided")}</strong>
              </div>
              <div>
                <span>{t("Student age")}</span>
                <strong>{selected.age ?? t("Not provided")}</strong>
              </div>

              <div>
                <span>{t("Phone Number")}</span>
                <strong>{selected.phone}</strong>
              </div>

              <div>
                <span>{t("Email Address")}</span>
                <strong>{selected.email}</strong>
              </div>

              <div>
                <span>{t("Submitted")}</span>
                <strong>{formatDate(selected.createdAt)}</strong>
              </div>

              <div>
                <span>{t("Status")}</span>
                <strong>
                  {selected.status === "ACCEPTED"
                    ? t("Accepted")
                    : selected.status === "DECLINED"
                      ? t("Declined")
                      : t("Pending")}
                </strong>
              </div>
            </div>

            <div className="class-requests-detail-notes">
              <span>{t("Additional Notes")}</span>
              <p>{selected.notes?.trim() || t("No additional notes provided.")}</p>
            </div>

            {selected.status === "PENDING" && (
              <div className="class-request-decision-actions">
                <button
                  type="button"
                  className="class-request-accept-btn"
                  disabled={busyId !== null}
                  onClick={() => decideRequest(selected, "ACCEPTED")}
                >
                  {busyId === selected.id ? t("Saving...") : t("✓ Accept Student")}
                </button>

                <button
                  type="button"
                  className="class-request-decline-btn"
                  disabled={busyId !== null}
                  onClick={() => {
                    setDeclineReason("");
                    setShowDeclineModal(true);
                  }}
                >
                  {t("✕ Decline Request")}
                </button>
              </div>
            )}

            {selected.status === "ACCEPTED" && (
              <p className="class-request-decision-message accepted">
                {t("✓ This student has been accepted and added to the class enrollment count.")}
              </p>
            )}

            {selected.status === "DECLINED" && (
              <div className="class-request-declined-info">
                <strong>{t("Declined Request")}</strong>
                <p>{selected.declineReason}</p>
              </div>
            )}

            {selected.status !== "PENDING" && (
              <button
                type="button"
                className="class-request-decline-btn"
                disabled={busyId !== null}
                onClick={() => archiveRequest(selected)}
              >
                {t("Remove from list")}
              </button>
            )}

            <button
              type="button"
              className="class-requests-email"
              onClick={() => setSelected(null)}
            >
              {t("Close")}
            </button>
          </div>
        </div>
     
      )}

      {selected && showDeclineModal && (
        <div className="class-request-decline-overlay">
          <div
            className="class-request-decline-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="decline-title"
          >
            <div className="class-request-decline-header">
              <h2 id="decline-title">{t("Decline Registration")}</h2>
              <p>
                {t("Please provide a reason for declining")}{" "}
                <strong>{selected.fullName}</strong>{selected.username && <span> (@{selected.username})</span>}{t("'s application.")}
              </p>
            </div>

            <div className="class-request-reasons">
              <button
                type="button"
                onClick={() =>
                  setDeclineReason("The class is full.")
                }
              >
                {t("Class is full")}
              </button>

              <button
                type="button"
                onClick={() =>
                  setDeclineReason(
                    "This class is not suitable for the applicant's level."
                  )
                }
              >
                {t("Level not suitable")}
              </button>

              <button
                type="button"
                onClick={() =>
                  setDeclineReason(
                    "Unfortunately, we cannot offer a place at this time."
                  )
                }
              >
                {t("No availability")}
              </button>
            </div>

            <label
              className="class-request-reason-label"
              htmlFor="decline-reason"
            >
              {t("Reason for declining *")}
            </label>

            <textarea
              id="decline-reason"
              value={declineReason}
              onChange={(event) =>
                setDeclineReason(event.target.value)
              }
              placeholder={t("Explain why this request is being declined...")}
              rows={4}
              maxLength={2000}
            />

            <div className="class-request-decline-footer">
              <button
                type="button"
                className="class-request-cancel-btn"
                disabled={busyId !== null}
                onClick={() => setShowDeclineModal(false)}
              >
                {t("Cancel")}
              </button>

              <button
                type="button"
                className="class-request-confirm-decline-btn"
                disabled={!declineReason.trim() || busyId !== null}
                onClick={() =>
                  decideRequest(
                    selected,
                    "DECLINED",
                    declineReason.trim()
                  )
                }
              >
                {busyId === selected.id
                  ? t("Saving...")
                  : t("Confirm Decline")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
