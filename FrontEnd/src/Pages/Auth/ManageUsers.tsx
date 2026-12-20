import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useArabic, usePostTranslation, useTranslation } from "../../language";
import LoadState from "../../LoadState";
import Navbar from "../components/Navbar/Navbar";
import "./ManageUsers.css";

type Role = "OWNER" | "HOST" | "MEMBER";
type Person = {
  id: number;
  name: string;
  username: string;
  email: string;
  role: Role;
  suspended: boolean;
  verified: boolean;
  joined: string | null;
};
type Directory = {viewer:number; canManage:boolean; users:Person[]};
type Enrollment = {name:string; status:string};
type Action = "MAKE_OWNER" | "PROMOTE" | "DEMOTE" | "SUSPEND" | "REACTIVATE" | "DELETE";
const api = "/api/host/users";

function useLabels() {
  const ar = useArabic();
  return {
    ar,
    roles: { OWNER: ar ? "المالك" : "Owner", HOST: ar ? "مشرف" : "Host", MEMBER: ar ? "عضو" : "Member" },
    actions: {
      MAKE_OWNER: ar ? "تعيين كمالك" : "Make owner",
      PROMOTE: ar ? "تعيين كمشرف" : "Make host",
      DEMOTE: ar ? "إزالة صلاحيات المشرف" : "Remove host access",
      SUSPEND: ar ? "تعليق الحساب" : "Suspend account",
      REACTIVATE: ar ? "إعادة تفعيل الحساب" : "Reactivate account",
      DELETE: ar ? "حذف الحساب" : "Delete account"
    },
    date: (date:string | null) => date ? new Date(date).toLocaleDateString(ar ? "ar" : "en-GB", {dateStyle:"medium"}) : "—"
  };
}

function UserDetails({person, allowed, close, saved}: {
  person:Person; allowed:boolean; close:()=>void; saved:(action:Action)=>void
}) {
  const {ar,roles,actions,date} = useLabels();
  const t = useTranslation();
  const translate = usePostTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [classes,setClasses] = useState<Enrollment[]>();
  const [attempt,setAttempt] = useState(0);
  const [failed,setFailed] = useState(false);
  const [action,setAction] = useState<Action>();
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");

  useEffect(()=>{
    const element = dialog.current!;
    element.showModal();
    return ()=> element.close();
  },[]);

  useEffect(()=>{
    const controller = new AbortController();
    fetch(api + "/" + person.id + "/classes", {
      signal:AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]), cache:"no-store"
    }).then(async response=>{
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error();
      if (!controller.signal.aborted) setClasses(data);
    }).catch(()=>{if(!controller.signal.aborted) setFailed(true)});
    return ()=>controller.abort();
  },[attempt,person.id]);

  const options:Action[] = [];
  if (person.role === "HOST") {
    if (!person.suspended) options.push("MAKE_OWNER");
    options.push("DEMOTE");
  }
  else if (!person.suspended) options.push("PROMOTE");
  options.push(person.suspended ? "REACTIVATE" : "SUSPEND","DELETE");
  const warning = {
    MAKE_OWNER: ar ? "سيحصل هذا المشرف على جميع صلاحيات المالك، بما فيها تعيين مالكين آخرين وحذف الحسابات. سيُسجّل خروجه. لا يمكن التراجع عن هذه الترقية من الموقع." : "This host will have full owner access, including adding owners and deleting non-owner accounts. They will be signed out. This promotion cannot be reversed from the website.",
    PROMOTE: ar ? "سيتمكن هذا الشخص من تعديل المحتوى وإدارة تسجيلات الطلاب وعرض المستخدمين وفتح الموقع للعامة." : "This person will be able to edit content, manage student registrations, view users and open the site to visitors.",
    DEMOTE: ar ? "سيُسجّل خروج هذا الشخص ويصبح عضوًا عاديًا." : "This person will be signed out and become a regular member.",
    SUSPEND: ar ? "سيُسجّل خروج المستخدم ولن يتمكن من الدخول. ستبقى تسجيلاته ومقاعده محفوظة." : "This signs the user out and blocks sign-in. Registrations and seats are kept.",
    REACTIVATE: ar ? "سيتمكن المستخدم من تسجيل الدخول مجددًا بنفس الصلاحيات." : "This restores sign-in with the existing role.",
    DELETE: ar ? "سيتم حذف الحساب والطلبات المرتبطة به نهائيًا وتحرير المقاعد. لن تتأثر حجوزات الضيوف." : "Permanently delete this account and its linked registrations, releasing any seats. Guest bookings stay separate."
  };

  async function confirm(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || busy || !allowed) return;
    const form = new FormData(event.currentTarget);
    if ((action === "DELETE" || action === "MAKE_OWNER") && form.get("username") !== person.username) {
      setMessage(ar ? "اسم المستخدم غير مطابق." : "The username doesn’t match.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(api + "/" + person.id, {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action, username:person.username, password:form.get("password")}),
        signal:AbortSignal.timeout(20000)
      });
      if (res.status === 204) { saved(action); return; }
      setMessage(res.status === 403 ? (ar ? "تحقق من كلمة مرور المالك وصلاحياتك." : "Check your owner password and permissions.")
        : (ar ? "تعذر حفظ التغيير. حدّث قائمة المستخدمين." : "Couldn’t save. Refresh the user list and check the account."));
    } catch {
      setMessage(ar ? "تعذر تأكيد التغيير. حدّث القائمة قبل المحاولة مجددًا." : "Couldn’t confirm the change. Refresh the list before retrying.");
    } finally { setBusy(false); }
  }

  return <dialog ref={dialog} className="people-dialog" aria-labelledby="person-title"
    onCancel={e=>{e.preventDefault();if(!busy) close();}}>
    <div className="people-heading">
      <h2 id="person-title">{person.name || person.username}</h2>
      <button className="people-close" disabled={busy} onClick={close} aria-label={ar ? "إغلاق" : "Close"}>×</button>
    </div>
    <p><bdi>@{person.username}</bdi> · {roles[person.role]}</p>
    <p><bdi>{person.email}</bdi></p>
    <p>{ar ? "تاريخ الانضمام" : "Joined"} {date(person.joined)}</p>
    {action ? <form onSubmit={confirm}>
      <h3>{actions[action]}</h3>
      <p>{warning[action]}</p>
      {(action === "DELETE" || action === "MAKE_OWNER") && <label>{ar ? "اكتب اسم المستخدم للتأكيد" : "Type the username to confirm"} <bdi>{person.username}</bdi>
        <input required name="username" autoComplete="off" dir="auto" />
      </label>}
      <label>{ar ? "كلمة مرور حساب المالك" : "Your owner password"}
        <input required type="password" name="password" autoComplete="current-password" />
      </label>
      {message && <p role="alert">{message}</p>}
      <div className="people-actions">
        <button type="button" disabled={busy} onClick={()=>{setAction(undefined);setMessage("")}}>{t("Cancel")}</button>
        <button className={action==="DELETE" ? "danger" : "primary"} disabled={busy}>{busy ? "…" : actions[action]}</button>
      </div>
    </form> : <>
      <h3>{ar ? "تسجيلات الدورات" : "Class registrations"}</h3>
      {!classes ? <LoadState retry={failed ? ()=>{setFailed(false);setAttempt(n=>n+1)} : undefined}/> :
        classes.length ? classes.map((item,i)=><p key={i} className="people-class">{translate(item.name)} <small>{t(item.status)}</small></p>)
        : <p>{ar ? "لا توجد تسجيلات مرتبطة." : "No linked registrations."}</p>}
      {allowed && <div className="people-actions">{options.map(option=>
        <button key={option} className={option==="DELETE"?"danger":""} onClick={()=>setAction(option)}>{actions[option]}</button>
      )}</div>}
    </>}
  </dialog>;
}

export default function ManageUsers() {
  const {ar,roles,date} = useLabels();
  const [directory,setDirectory] = useState<Directory>();
  const [failed,setFailed] = useState(false);
  const [version,refresh] = useState(0);
  const [query,setQuery] = useState("");
  const [role,setRole] = useState("");
  const [status,setStatus] = useState("");
  const [person,select] = useState<Person>();
  const [result,setResult] = useState<"deleted"|"saved">();

  useEffect(()=>{
    const controller = new AbortController();
    fetch(api,{cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])})
      .then(async res=>{
        if(!res.ok) throw new Error();
        const data = await res.json();
        if(!Array.isArray(data.users)) throw new Error();
        if(!controller.signal.aborted) setDirectory(data);
      }).catch(()=>{if(!controller.signal.aborted) setFailed(true)});
    return ()=>controller.abort();
  },[version]);

  function reload(){
    setFailed(false);
    setDirectory(undefined);
    refresh(n=>n+1);
  }
  const search = query.toLowerCase().trim();
  const visible = directory?.users.filter(user =>
    (!role || role===user.role) &&
    (!status || (status==="suspended" ? user.suspended : status==="active" ? !user.suspended :
      status==="verified" ? user.verified : !user.verified)) &&
    [user.name,user.email,user.username,"@"+user.username].some(value=>value.toLowerCase().includes(search))
  ) ?? [];

  return <><Navbar/><main className="people-page">
    <Link to="/host/overview">{ar ? "نظرة عامة" : "Studio overview"}</Link>
    <div className="people-heading">
      <h1>{ar ? "إدارة المستخدمين" : "Manage users"}</h1>
      <button onClick={()=>{setResult(undefined);reload()}}>{ar ? "تحديث" : "Refresh"}</button>
    </div>
    {result && <p role="status">{result==="deleted" ? (ar ? "تم حذف الحساب." : "Account deleted.") : (ar ? "تم تحديث الحساب." : "Account updated.")}</p>}
    {!directory ? <LoadState retry={failed ? reload : undefined}/> : <>
      {!directory.canManage && <p>{ar ? "يمكن للمالكين فقط تغيير الصلاحيات وإدارة الحسابات." : "Only owners can change roles or manage accounts."}</p>}
      <div className="people-filters">
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)}
          aria-label={ar ? "البحث عن مستخدم" : "Search users"} placeholder={ar ? "الاسم أو اسم المستخدم أو البريد" : "Name, username or email"} />
        <select aria-label={ar ? "الصلاحيات" : "Role"} value={role} onChange={e=>setRole(e.target.value)}>
          <option value="">{ar ? "كل الصلاحيات" : "All roles"}</option>
          {Object.entries(roles).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
        <select aria-label={ar ? "الحالة" : "Status"} value={status} onChange={e=>setStatus(e.target.value)}>
          <option value="">{ar ? "كل الحالات" : "All statuses"}</option>
          <option value="active">{ar ? "نشط" : "Active"}</option>
          <option value="suspended">{ar ? "معلّق" : "Suspended"}</option>
          <option value="verified">{ar ? "البريد مؤكد" : "Email verified"}</option>
          <option value="unverified">{ar ? "البريد غير مؤكد" : "Email unverified"}</option>
        </select>
      </div>
      <p aria-live="polite">{visible.length} / {directory.users.length} {ar ? "مستخدمين" : "users"}</p>
      <div className="people-list">
        {!visible.length && <p>{ar ? "لا توجد نتائج." : "No matching users."}</p>}
        {visible.map(user=>{
          const manage = directory.canManage && user.id!==directory.viewer && user.role!=="OWNER";
          return <article key={user.id}>
            <div><strong>{user.name || user.username}</strong> <bdi>@{user.username}</bdi>
              <small><bdi>{user.email}</bdi></small></div>
            <div><strong>{roles[user.role]}</strong>
              <small>{ar ? "انضم" : "Joined"} {date(user.joined)}</small></div>
            <div><strong className={user.suspended?"inactive":""}>{user.suspended ? (ar?"معلّق":"Suspended") : (ar?"نشط":"Active")}</strong>
              <small>{user.verified ? (ar?"البريد مؤكد":"Email verified") : (ar?"البريد غير مؤكد":"Email unverified")}</small></div>
            <button onClick={()=>select(user)}>{manage ? (ar?"إدارة":"Manage") : (ar?"عرض":"View")}</button>
          </article>;
        })}
      </div>
      {person && <UserDetails person={person} allowed={directory.canManage && person.id!==directory.viewer && person.role!=="OWNER"}
        close={()=>select(undefined)} saved={a=>{select(undefined);setResult(a==="DELETE"?"deleted":"saved");reload()}}/>}
    </>}
  </main></>;
}