import LoadState from "../../LoadState";
import { useTranslation, usePostTranslation } from "../../language";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import "./ProfilePage.css";

type Registration = { username: string; enrolledAt?: string; enrollmentOnly: boolean; id: number; className: string; fullName: string; status: string; createdAt: string; declineReason?: string };

const tabs = ["Profile", "My classes", "Account"] as const;
const icons = [
  "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  "M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4",
  "M12 2L4 5v6q0 7 8 11 8-4 8-11V5z M9 12l2 2 4-5"
];
type Profile = { isOwner:boolean; emailVerified:boolean; avatar: string; createdAt: string; isHost: boolean; username: string; email: string; firstName: string; lastName: string };

function fields(user: Profile): Profile {
  return {
    isOwner:user.isOwner, emailVerified:user.emailVerified, avatar: user.avatar ?? "", createdAt: user.createdAt, isHost: user.isHost,
    username: user.username, email: user.email,
    firstName: user.firstName ?? "", lastName: user.lastName ?? "",
  };
}

export default function ProfilePage() {
  const location = useLocation();
  return <ProfileContent key={location.key}/>;
}

function ProfileContent() {
  const t = useTranslation();
  const localize = usePostTranslation();
  const date = (value: string) => value ? new Date(value).toLocaleDateString(t("en-GB"), {day:"numeric",month:"long",year:"numeric"}) : t("Unavailable");
  const navigate = useNavigate();
  const [saved, setSaved] = useState<Profile>();
  const [draft, setDraft] = useState<Profile>();
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const location = useLocation();
  const [tab, setTab] = useState<typeof tabs[number]>(location.state?.openClasses ? "My classes" : "Profile");
  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [retry, setRetry] = useState(0);
  const [classes, setClasses] = useState<Registration[]>();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (tab !== "My classes") return;
    const controller = new AbortController();
    fetch("/api/account/registrations", {signal: AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])})
      .then(async res => {
        if (res.status === 401) return navigate("/login", {replace:true});
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) setClasses(data);
      })
      .catch(() => { if (!controller.signal.aborted) setMessage("Could not load classes."); });
    return () => controller.abort();
  }, [tab, navigate, retry]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch("/api/auth/me", { signal: AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]) });
        if (res.status === 401) return navigate("/login", { replace: true });
        if (!res.ok) throw new Error();
        const data = fields(await res.json());
        setSaved(data);
        setDraft(data);
      } catch {
        if (!controller.signal.aborted) setMessage("Could not load your profile. Refresh to retry.");
      }
    }
    load();
    return () => controller.abort();
  }, [navigate, retry]);

  const changingEmail = draft?.email.trim().toLowerCase() !== saved?.email.toLowerCase();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || saving) return;
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/auth/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: draft.username, email: draft.email, firstName: draft.firstName, lastName: draft.lastName, avatar: draft.avatar, currentPassword: changingEmail ? password : undefined }),
      });
      if (res.status === 401) return navigate("/login", { replace: true });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Unable to save changes.");
        return;
      }
      const updated = fields(data);
      setSaved(updated);
      setDraft(updated);
      setEditing(false);
      setMessage("Profile saved.");
    } catch {
      setMessage("Could not save your profile. Please try again.");
    } finally {
      setPassword("");
      setSaving(false);
    }
  }

  async function photo(file?: File) {
    if (!file || !draft) return;
    setSaving(true);
    try {
      if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 10485760) throw new Error();
      const img = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      const size = Math.min(img.width, img.height);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0,0,320,320);
      ctx.drawImage(img, (img.width-size)/2, (img.height-size)/2, size,size,0,0,320,320);
      img.close();
      setDraft({...draft, avatar: canvas.toDataURL("image/jpeg",0.87)});
      setEditing(true);
      setMessage("Save changes to use this photo.");
    } catch {
      setMessage("Choose a JPEG, PNG or WebP image up to 10 MB.");
    } finally { setSaving(false); }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const currentPassword = String(data.get("currentPassword"));
    const newPassword = String(data.get("newPassword"));
    if (newPassword !== data.get("confirmPassword")) return setMessage("Passwords do not match.");
    if (newPassword === currentPassword) return setMessage("Choose a different password.");
    if (!newPassword.trim() || newPassword.length < 8 || new TextEncoder().encode(newPassword).length > 72)
      return setMessage("Use at least 8 characters and at most 72 bytes.");
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/account/password", {
        method: "PUT", credentials: "include", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({currentPassword, newPassword}),
      });
      if (res.status === 401) return navigate("/login", {replace:true});
      if (res.status === 403) return setMessage("Check your current password.");
      if (res.status === 409) return setMessage("Choose a different password.");
      if (res.status !== 204) throw new Error();
      setChangingPassword(false);
      setMessage("Password changed. Other devices have been signed out.");
    } catch {
      setMessage("Could not complete the request. Refresh and try again.");
    } finally { setSaving(false); }
  }

  async function remove(item?: Registration) {
    if (item && !window.confirm(t("Cancel the registration for ") + item.fullName + t(" in ") + item.className + t("?"))) return;
    setSaving(true);
    try {
      const res = await fetch(item ? (item.enrollmentOnly ? "/api/account/enrollments/" : "/api/account/registrations/") + item.id : "/api/account", {
        method: "DELETE", headers: {"Content-Type":"application/json"},
        body: item ? undefined : JSON.stringify({password}),
      });
      if (res.status === 401) return navigate("/login", {replace:true});
      if (res.status === 403) return setMessage("Check your current password.");
      if (!res.ok) throw new Error();
      if (!item) return navigate("/", {replace:true});
      setClasses(old => old?.filter(row => row.id !== item.id || row.enrollmentOnly !== item.enrollmentOnly));
      setMessage("Registration cancelled.");
    } catch {
      setMessage("Could not complete the request. Refresh and try again.");
    } finally { setSaving(false); setPassword(""); }
  }

  if (!saved || !draft) return <><Navbar/><LoadState retry={message ? ()=>{setMessage("");setRetry(n=>n+1)}:undefined}/></>;
  const name = [saved.firstName,saved.lastName].filter(Boolean).join(" ") || saved.username;
  const results = classes?.filter(row => [row.className,row.fullName,row.username,row.status].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <Navbar key={saved.username + saved.avatar} />
    <main className="profile-page">
      <div className="pf-shell" data-unsaved={editing && draft !== saved}>
        <header className="pf-identity">
          <div className="pf-avatar">
            {draft.avatar ? <img src={draft.avatar} alt="" /> : saved.username.slice(0,2).toUpperCase()}
            {tab === "Profile" && <>
              <button className="pf-camera" type="button" disabled={saving} aria-label={t("Choose profile photo")}
                title={t("Choose profile photo")} onClick={() => document.getElementById("pf-file")?.click()}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M3 6h4l2-3h6l2 3h4v14H3z" strokeLinejoin="round" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </button>
              <input id="pf-file" hidden type="file" accept="image/jpeg,image/png,image/webp"
                onChange={e => {photo(e.target.files?.[0]); e.target.value="";}} />
            </>}
          </div>
          <div>
            <h1>{name}</h1>
            <p>{saved.isOwner ? t("Owner") : saved.isHost ? t("Host") : t("Member")}{saved.createdAt && <> {t("· Joined")} {date(saved.createdAt)}</>}</p>
            {editing && draft.avatar && <button type="button" disabled={saving} className="pf-remove"
              onClick={() => {setDraft({...draft,avatar:""});setMessage("");}}>{t("Remove photo")}</button>}
          </div>
        </header>
        <nav aria-label={t("Profile sections")}>
          {tabs.map((label,i) => <button key={label} type="button" disabled={saving}
            aria-current={tab === label ? "page" : undefined} onClick={() => {
              if (tab === label) return;
              if (editing && draft !== saved && !window.confirm(t("Discard your unsaved profile changes?"))) return;
              setChangingPassword(false); setTab(label); setDraft(saved); setPassword(""); setEditing(false); setConfirming(false);
              setClasses(undefined); setMessage(""); setQuery("");
            }}>
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={icons[i]} /></svg>
            {t(label)}
          </button>)}
        </nav>
        <div className="pf-content">
          <section className="pf-card">
            <div className="pf-body">
              <output role="status">{t(message)}
                {tab === "My classes" && !classes && message && <button type="button" onClick={() => { setMessage(""); setRetry(n => n + 1); }}>{t("Try again")}</button>}
              </output>
              {tab === "Profile" && <>
                <div className="pf-row">
                  <h2>{t("Personal details")}</h2>
                  {!editing && <button disabled={saving} onClick={() => {setEditing(true);setMessage("");}}>{t("Edit profile")}</button>}
                </div>
                {!editing ? (
                  <dl className="pf-grid">
                    <div><dt>{t("First name")}</dt><dd>{saved.firstName || t("Not set")}</dd></div>
                    <div><dt>{t("Last name")}</dt><dd>{saved.lastName || t("Not set")}</dd></div>
                    <div><dt>{t("Username")}</dt><dd>{saved.username}</dd></div>
                    <div><dt>{t("Email address")}</dt><dd>{saved.email} <small>{saved.emailVerified ? t("Verified") : <Link to="/verify">{t("Verify email")}</Link>}</small></dd></div>
                  </dl>
                ) : <form onSubmit={submit}>
                <fieldset disabled={saving}>
                  <div className="pf-grid">
                    {(["firstName","lastName","username","email"] as const).map(key =>
                      <label key={key}>{t({firstName:"First name",lastName:"Last name",username:"Username",email:"Email address"}[key])}
                        <input value={draft[key]} placeholder={t("Not set")} type={key==="email"?"email":"text"}
                          required={key==="username" || key==="email"} maxLength={key==="email"?255:key==="username"?50:100}
                          onChange={e => {setMessage(""); setDraft({...draft,[key]:e.target.value});}} />
                      </label>)}
                    {changingEmail && <label>{t("Current password to change email")}<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>}
                  </div>
                  {editing && <div className="pf-actions">
                    <button type="submit">{t("Save changes")}</button>
                    <button type="button" className="pf-soft" onClick={() => {setDraft(saved);setEditing(false);setPassword("");setMessage("");}}>{t("Cancel")}</button>
                  </div>}
                </fieldset>
              </form>}
              </>}
              {tab === "My classes" && <>
                <div className="pf-row">
                  <h2>{t("My classes")}</h2>
                  <input type="search" aria-label={t("Search registrations")} placeholder={t("Search classes")} value={query} onChange={e => setQuery(e.target.value)} />
                </div>
                <p>{t("Your class requests and enrollments appear here. Contact the school about guest bookings.")}</p>
                {!results && !message && <p>{t("Loading registrations.")}</p>}
                {results?.length === 0 && <p>{query ? t("No matching classes.") : t("No linked registrations yet.")}</p>}
                {results?.map(row => <article key={(row.enrollmentOnly ? "enrollment-" : "request-") + row.id} className="pf-row">
                  <div><strong>{localize(row.className ?? "") || t("Class unavailable")}</strong>
                    <p>{row.fullName} &middot; @{row.username}</p>
                    <small>{row.enrolledAt ? t("Enrolled") : t("Requested")} {date(row.enrolledAt || row.createdAt)}</small>
                    <br />
                    <span>{t(row.status)}</span>{row.declineReason && <p>{row.declineReason}</p>}</div>
                  {["PENDING","ACCEPTED"].includes(row.status) && <button disabled={saving} className="pf-danger" onClick={() => remove(row)}>{t("Cancel registration")}</button>}
                </article>)}
              </>}
              {tab === "Account" && !confirming && <section className="pf-security">
                <div className="pf-row">
                  <h2>{t("Password")}</h2>
                  {!changingPassword && <button disabled={saving} onClick={() => {setMessage(""); setChangingPassword(true);}}>
                    {t("Change password")}
                  </button>}
                </div>
                {changingPassword && <form onSubmit={changePassword}>
                  <fieldset disabled={saving}>
                    <input hidden type="hidden" name="username" autoComplete="username" value={saved.email} />
                    <p>{t("Changing your password signs you out on other devices.")}</p>
                    <label>{t("Current password")}<input type="password" name="currentPassword" autoComplete="current-password" required /></label>
                    <div className="pf-grid">
                      <label>{t("New password (at least 8 characters)")}<input type="password" name="newPassword" autoComplete="new-password" minLength={8} required /></label>
                      <label>{t("Confirm new password")}<input type="password" name="confirmPassword" autoComplete="new-password" required /></label>
                    </div>
                    <div className="pf-actions">
                      <button type="submit">{t("Change password")}</button>
                      <button type="button" className="pf-soft" onClick={() => {setChangingPassword(false); setMessage("");}}>{t("Cancel")}</button>
                    </div>
                  </fieldset>
                </form>}
              </section>}
              {tab === "Account" && saved.isOwner && <><h2>{t("Owner")}</h2><p>{t("The owner account is protected from deletion.")}</p><Link to="/host/users">{t("Manage users")}</Link></>}
              {tab === "Account" && !changingPassword && !saved.isOwner && <>
                <h2>{t("Delete account")}</h2>
                <p>{t("This permanently deletes your profile, photo and linked class requests, including accepted registrations. Your seats will be released. Guest bookings stay separate.")}</p>
                {!confirming ? <button className="pf-danger" onClick={() => setConfirming(true)}>{t("Delete account")}</button> :
                  <form onSubmit={e => {e.preventDefault();remove();}}>
                    <label>{t("Enter your current password to confirm")}<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>
                    <div className="pf-actions">
                      <button disabled={saving} type="button" className="pf-soft" onClick={() => {setConfirming(false);setPassword("");setMessage("");}}>{t("Keep account")}</button>
                      <button disabled={saving} className="pf-danger" type="submit">{t("Permanently delete my account")}</button>
                    </div>
                  </form>}
              </>}
            </div>
          </section>
        </div>
      </div>
    </main>
  </>;
}