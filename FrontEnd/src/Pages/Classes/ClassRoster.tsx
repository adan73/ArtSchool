import { useEffect, useState, type FormEvent } from "react";
import { type ArtClass } from "./ClassesLogic";
import "./ClassRoster.css";

type Student = {
  key: string;
  username: string | null;
  fullName: string;
  age: number | null;
  grade: number | null;
  phone: string;
  email: string;
  notes: string | null;
};
type Action = "Edit" | "Move" | "Remove";
type Props = {
  current: ArtClass;
  classes: ArtClass[];
  onBack: () => void;
  refresh: () => Promise<void>;
};

export default function ClassRoster({ current, classes, onBack, refresh }: Props) {
  const [students, setStudents] = useState<Student[]>();
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState<{ student: Student; action: Action }>();
  const [destination, setDestination] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const api = "/api/classes/" + current.id + "/students";
  const targets = classes.filter(item => item.id !== current.id);
  const visible = students?.filter(s => [s.fullName, s.username, s.phone, s.email]
    .join(" ").toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(api, { signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 403
          ? "Sign in as a host to view students." : "Could not load the class roster.");
        const data = await response.json();
        if (!controller.signal.aborted) setStudents(data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load students.");
      }
    }
    load();
    return () => controller.abort();
  }, [api, revision]);

  function reload() {
    setStudents(undefined);
    setSelection(undefined);
    setError("");
    setRevision(n => n + 1);
    refresh().catch(() => setError("Could not refresh class capacities. Please retry."));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || busy) return;
    const { student, action } = selection;
    const data = new FormData(event.currentTarget);
    const target = targets.find(item => item.id === Number(destination));
    const body = action === "Edit" ? {
      fullName: data.get("fullName"), age: data.get("age") ? Number(data.get("age")) : null,
      grade: data.get("grade") ? Number(data.get("grade")) : null, phone: data.get("phone"),
      email: data.get("email"), notes: data.get("notes"),
    } : action === "Move" ? { destinationId: Number(destination) } : undefined;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(api + "/" + student.key + (action === "Move" ? "/move" : ""), {
        method: action === "Edit" ? "PUT" : action === "Move" ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.status === 409) throw new Error("The class is full or the enrollment changed. Reload the roster and try again.");
      if (response.status === 403) throw new Error("Sign in as a host to make changes.");
      if (response.status === 404) throw new Error("The class or enrollment changed. Reload the roster.");
      if (response.status === 400) throw new Error("Check the student's name, grade, age, phone and email.");
      if (!response.ok) throw new Error("Could not save changes. Please retry.");
      setNotice(action === "Move" ? student.fullName + " moved to " + target?.name + "."
        : action === "Remove" ? student.fullName + " removed from " + current.name + "." : "Student details saved.");
      setQuery("");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setBusy(false);
    }
  }

  const student = selection?.student;
  return (
    <section className="class-roster">
      <button type="button" disabled={busy} onClick={onBack}>&larr; Back to classes</button>
      <div className="roster-top">
        <div><h2>{current.name}</h2><span>{current.enrolledStudents} of {current.maxStudents} seats filled</span></div>
        {!selection && <input type="search" value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Search students" aria-label="Search students" />}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error} <button disabled={busy} onClick={reload}>Reload roster</button></p>}
      {selection && student ? (
        <form key={student.key} onSubmit={submit}>
          <h3>{selection.action === "Edit" ? "Edit student details" : selection.action + " " + student.fullName + "?"}</h3>
          <fieldset disabled={busy}>
            {selection.action === "Edit" && <>
              <p>These details apply to this registration only. The account holder's profile stays unchanged.</p>
              <div className="roster-fields">
                <label>Student full name<input name="fullName" required maxLength={150} defaultValue={student.fullName} /></label>
                <label>Student age<input name="age" type="number" min={4} max={100} defaultValue={student.age ?? ""} /></label>
                <label>School grade<input name="grade" type="number" min={1} max={12} defaultValue={student.grade ?? ""} /></label>
                <label>Phone<input name="phone" type="tel" required maxLength={40} defaultValue={student.phone} /></label>
                <label>Contact email<input name="email" type="email" required maxLength={255} defaultValue={student.email} /></label>
              </div>
              <label>Notes<textarea name="notes" rows={3} defaultValue={student.notes ?? ""} /></label>
            </>}
            {selection.action === "Move" && <>
              <p>Moving releases the seat in {current.name} and reserves one in the selected class.</p>
              <label>Destination class
                <select required value={destination} onChange={e => setDestination(e.target.value)}>
                  <option value="">Choose a class</option>
                  {targets.map(item => {
                    const free = item.maxStudents - item.enrolledStudents;
                    const times = item.schedules?.map(s => s.dayOfWeek + " " + s.startTime.slice(0,5)).join(", ");
                    return <option key={item.id} value={item.id} disabled={free <= 0}>
                      {item.name} {times} {item.teacher} ({free > 0 ? free + " open" : "Full"})
                    </option>;
                  })}
                </select>
              </label>
              {!targets.some(t => t.enrolledStudents < t.maxStudents) && <p>No other classes have open seats.</p>}
            </>}
            {selection.action === "Remove" && <p>This permanently removes the accepted registration from {current.name}
              {" "}and frees one seat. The student's account stays active.</p>}
            <div className="roster-actions">
              <button type="button" onClick={() => { setSelection(undefined); setError(""); }}>Cancel</button>
              <button type="submit" className={selection.action === "Remove" ? "roster-danger" : "roster-primary"}
                disabled={selection.action === "Move" && !destination}>
                {busy ? "Saving..." : selection.action === "Edit" ? "Save changes" : selection.action + " student"}
              </button>
            </div>
          </fieldset>
        </form>
      ) : <>
        {!students && !error && <p>Loading students...</p>}
        {visible?.length === 0 && <p>{query ? "No matching students." : "No enrolled students found."}</p>}
        {visible?.map(row => (
          <article key={row.key}>
            <div>
              <strong>{row.fullName}</strong>{row.grade && <span> &middot; Grade {row.grade}</span>}{row.age && <span> &middot; Age {row.age}</span>}
              <div>{row.username ? "@" + row.username : "Guest"} &middot; {row.email} {row.phone}</div>
              {row.notes && <details><summary>Notes</summary>{row.notes}</details>}
            </div>
            <div className="roster-actions">
              {(["Edit","Move","Remove"] as const).map(action =>
                <button key={action} type="button" aria-label={action + " " + row.fullName}
                  onClick={() => {setSelection({student:row, action});setDestination("");setError("");setNotice("");}}>
                  {action}
                </button>)}
            </div>
          </article>
        ))}
      </>}
    </section>
  );
}