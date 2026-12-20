import { useLocation } from "react-router-dom";
import { useTranslation } from "../../language";
import ClassRoster from "./ClassRoster";
import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  addClass, formatSchoolGrade, classGroupLabel,
  deleteClass,
  getClasses,
  updateClass,
  type ArtClass,
  type ClassInput,
} from "./ClassesLogic";
import ClassRequests from "./ClassRequests";
import "./Classes.css";

const blank = (): ClassInput => ({
  name: "",
  category: "kids",
  gradeGroup: "",
  description: "",
  teacher: "",
  maxStudents: 20,
  schedules: [
    {
      dayOfWeek: "Monday",
      startTime: "15:00",
      endTime: "16:00",
    },
  ],
});

const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export default function ClassesHost() {
  const t = useTranslation();
  const [classes, setClasses] = useState<ArtClass[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ClassInput>(blank());
  const [classToDelete, setClassToDelete] = useState<ArtClass | null>(null);
  const {state} = useLocation();
  const [showRequests, setShowRequests] = useState(Boolean(state?.requests));
  const [rosterId, setRosterId] = useState<number | null>(null);
  const formRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (formOpen) {
      formRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [formOpen, editingId]);

  async function refresh() {
    setClasses(await getClasses());
  }

  useEffect(() => {
    let active = true;

    getClasses(AbortSignal.timeout(15000))
      .then((data) => {
        if (active) setClasses(data);
      })
      .catch(() => {
        if (active) setError("Failed to load classes.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [attempt]);

  function openAdd() {
    setEditingId(null);
    setForm(blank());
    setError("");
    setMessage("");
    setFormOpen(true);
  }

  function openEdit(artClass: ArtClass) {
    setEditingId(artClass.id);

    setForm({
      name: artClass.name ?? "",
      category: artClass.category ?? "kids",
      gradeGroup: artClass.gradeGroup ?? "",
      description: artClass.description ?? "",
      teacher: artClass.teacher ?? "",
      maxStudents: artClass.maxStudents ?? 20,
      schedules: (artClass.schedules ?? []).map((schedule) => ({
        dayOfWeek: schedule.dayOfWeek,
        startTime: schedule.startTime.slice(0, 5),
        endTime: schedule.endTime.slice(0, 5),
      })),
    });

    setError("");
    setMessage("");
    setFormOpen(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      form.schedules.some((schedule) => schedule.startTime >= schedule.endTime)
    ) {
      setError("Each schedule must end after it starts.");
      return;
    }

    if (!Number.isInteger(form.maxStudents) || form.maxStudents < 1) {
      setError("Maximum students must be a whole number of at least 1.");
      return;
    }

    const enrolled =
      classes.find((item) => item.id === editingId)?.enrolledStudents ?? 0;
    if (editingId !== null && form.maxStudents < enrolled) {
      setError(
        `Maximum students cannot be below ${enrolled} enrolled students.`,
      );
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const input = { ...form, gradeGroup: formatSchoolGrade(form.gradeGroup) };
      if (editingId === null) {
        await addClass(input);
      } else {
        await updateClass(editingId, input);
      }

      await refresh();
      setFormOpen(false);

      setMessage(
        editingId === null
          ? "Class added successfully."
          : "Class updated successfully.",
      );
    } catch (err) {
      setClassToDelete(null);
      setError(err instanceof Error ? err.message : "Could not save class.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(artClass: ArtClass) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      await deleteClass(artClass.id);
      await refresh();

      setMessage("Class deleted successfully.");
      setClassToDelete(null);

      if (editingId === artClass.id) {
        setFormOpen(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete class.");
    } finally {
      setBusy(false);
    }
  }

  const totalEnrolled = classes.reduce(
    (sum, item) => sum + (item.enrolledStudents ?? 0),
    0,
  );

  const availableSeats = classes.reduce(
    (sum, item) =>
      sum + Math.max(0, (item.maxStudents ?? 0) - (item.enrolledStudents ?? 0)),
    0,
  );

  const hasCapacity =
    classes.length > 0 &&
    classes.every(
      (item) => item.maxStudents != null && item.enrolledStudents != null,
    );

  const rosterClass = classes.find(item => item.id === rosterId);
  if (rosterClass) {
    return (
      <div className="classes-host">
        <ClassRoster current={rosterClass} classes={classes} refresh={refresh}
          onBack={() => setRosterId(null)} />
      </div>
    );
  }

  if (showRequests) {
    return (
      <div className="classes-host">
        <ClassRequests onBack={() => {
          setShowRequests(false);
          refresh().catch(() => setError("Could not refresh class capacities."));
        }} />
      </div>
    );
  }

  return (
    <div className="classes-host">
      <header className="classes-host-header">
        <div>
          <h1>{t("Manage Classes")}</h1>
          <p>{t("Organize your classes and weekly schedule.")}</p>
        </div>

        <div className="classes-host-header-actions">
          <button
            type="button"
            className="classes-host-requests-btn"
            onClick={() => setShowRequests(true)}
          >
            {t("Requests")}
          </button>

          <button
            type="button"
            className="classes-host-add-btn"
            onClick={openAdd}
          >
            {t("+ Add Class")}
          </button>
        </div>
      </header>

      {message && <p role="status">{t(message)}</p>}

      {error && (
        <p role="alert" style={{ color: "#a33" }}>
          {t(error)} {error === "Failed to load classes." && <button type="button" onClick={()=>{setError("");setLoading(true);setAttempt(n=>n+1)}}>{t("Try again")}</button>}
        </p>
      )}

      {formOpen && (
        <section ref={formRef} className="classes-host-form-panel">
          <h2>{editingId === null ? t("Add Class") : t("Edit Class")}</h2>

          <form onSubmit={save} className="classes-host-form">
            <label>
              {t("Class name")}
              <input
                required
                maxLength={255}
                value={form.name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    name: e.target.value,
                  })
                }
              />
            </label>

            <label>
              {t("Category")}
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value,
                  })
                }
              >
                <option value="kids">{t("Kids")}</option>
                <option value="teens">{t("Teens")}</option>
                <option value="adults">{t("Adults")}</option>
                <option value="college">{t("College Preparation")}</option>
              </select>
            </label>

            <label>
              {t("School grade")}
              <input
                placeholder={t("Grade 8, Grades 6-8 or All grades")}
                value={form.gradeGroup}
                onChange={(e) =>
                  setForm({
                    ...form,
                    gradeGroup: e.target.value,
                  })
                }
              />
            </label>

            <label>
              {t("Teacher")}
              <input
                value={form.teacher}
                onChange={(e) =>
                  setForm({
                    ...form,
                    teacher: e.target.value,
                  })
                }
              />
            </label>

            <label>
              {t("Description")}
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({
                    ...form,
                    description: e.target.value,
                  })
                }
              />
            </label>

            <label>
              {t("Maximum Students")}
              <input
                type="number"
                min={1}
                step={1}
                required
                value={form.maxStudents}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    maxStudents: Number(e.target.value),
                  }))
                }
              />
            </label>

            <h3>{t("Weekly schedule")}</h3>

            {form.schedules.map((schedule, index) => (
              <div className="classes-host-schedule-row" key={index}>
                <label>
                  {t("Day")}
                  <select
                    value={schedule.dayOfWeek}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        schedules: prev.schedules.map((s, i) =>
                          i === index
                            ? {
                                ...s,
                                dayOfWeek: e.target.value,
                              }
                            : s,
                        ),
                      }))
                    }
                  >
                    {days.map((day) => (
                      <option key={day} value={day}>
                        {t(day)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {t("Start")}
                  <input
                    type="time"
                    required
                    value={schedule.startTime}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        schedules: prev.schedules.map((s, i) =>
                          i === index
                            ? {
                                ...s,
                                startTime: e.target.value,
                              }
                            : s,
                        ),
                      }))
                    }
                  />
                </label>

                <label>
                  {t("End")}
                  <input
                    type="time"
                    required
                    value={schedule.endTime}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        schedules: prev.schedules.map((s, i) =>
                          i === index
                            ? {
                                ...s,
                                endTime: e.target.value,
                              }
                            : s,
                        ),
                      }))
                    }
                  />
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      schedules: prev.schedules.filter((_, i) => i !== index),
                    }))
                  }
                >
                  {t("Remove time")}
                </button>
              </div>
            ))}

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  schedules: [
                    ...prev.schedules,
                    {
                      dayOfWeek: "Monday",
                      startTime: "15:00",
                      endTime: "16:00",
                    },
                  ],
                }))
              }
            >
              {t("+ Add schedule")}
            </button>

            <div className="classes-host-form-actions">
              <button type="submit" disabled={busy}>
                {busy
                  ? t("Saving...")
                  : editingId === null
                    ? t("Create Class")
                    : t("Save Changes")}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => setFormOpen(false)}
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="classes-host-stats">
        <div className="classes-host-stat">
          <p>{t("Total Classes")}</p>
          <h2>{loading ? "—" : classes.length}</h2>
        </div>

        <div className="classes-host-stat">
          <p>{t("Enrolled Students")}</p>
          <h2>{hasCapacity ? totalEnrolled : "—"}</h2>
        </div>

        <div className="classes-host-stat">
          <p>{t("Available Seats")}</p>
          <h2>{hasCapacity ? availableSeats : "—"}</h2>
        </div>
      </section>

      <section className="classes-host-list">
        <h2>{t("Weekly Classes")}</h2>

        {loading && <p>{t("Loading classes...")}</p>}

        {!loading && !error && classes.length === 0 && (
          <p>{t("No classes found in the database.")}</p>
        )}

        {classes.map((artClass) => {
          const enrolled = artClass.enrolledStudents;
          const capacity = artClass.maxStudents;

          const hasData = enrolled != null && capacity != null;

          const percentage =
            hasData && capacity > 0
              ? Math.min(100, Math.max(0, (enrolled / capacity) * 100))
              : 0;

          return (
            <div className="classes-host-item" key={artClass.id}>
              <div className="classes-host-item-info">
                <h3>{artClass.name}</h3>

                <p>
                  {t(artClass.category)} &middot; {t(classGroupLabel(artClass))}

                  {(artClass.schedules ?? []).map((schedule) => (
                    <span key={schedule.id}>
                      {" "}
                      · {t(schedule.dayOfWeek)} · {schedule.startTime.slice(0, 5)}{" "}
                      – {schedule.endTime.slice(0, 5)}
                    </span>
                  ))}
                </p>

                {!artClass.schedules?.length && <p>{t("No schedule assigned")}</p>}
              </div>

              <div className="classes-host-capacity">
                <span>
                  {hasData
                    ? `${enrolled}/${capacity} ${t("students")}`
                    : t("Student capacity unavailable")}
                </span>

                <div className="classes-host-progress">
                  <div
                    className="classes-host-progress-fill"
                    style={{
                      width: `${percentage}%`,
                    }}
                  />
                </div>
              </div>

              <div className="classes-host-actions">
                <button type="button" disabled={busy} onClick={() => setRosterId(artClass.id)}>
                  {t("Students")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openEdit(artClass)}
                >
                  {t("Edit")}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setClassToDelete(artClass)}
                >
                  {t("Delete")}
                </button>
              </div>
            </div>
          );
        })}
      </section>
      {classToDelete && (
        <div
          className="classes-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) {
              setClassToDelete(null);
            }
          }}
        >
          <div
            className="classes-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-class-title"
            aria-describedby="delete-class-description"
          >
            <div className="classes-modal-icon">!</div>

            <h2 id="delete-class-title">{t("Delete Class?")}</h2>

            <p id="delete-class-description">
              {t("Are you sure you want to delete")}{" "}
              <strong>{classToDelete.name}</strong>{t("?")}
            </p>

            <p className="classes-modal-warning">
              {t("This will also remove the class's schedules. This action cannot be undone.")}
            </p>

            <div className="classes-modal-actions">
              <button
                type="button"
                className="classes-modal-cancel"
                disabled={busy}
                onClick={() => setClassToDelete(null)}
              >
                {t("Cancel")}
              </button>

              <button
                type="button"
                className="classes-modal-delete"
                disabled={busy}
                onClick={() => remove(classToDelete)}
              >
                {busy ? t("Deleting...") : t("Yes, Delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
