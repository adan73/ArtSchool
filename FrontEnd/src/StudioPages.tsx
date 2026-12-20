import { MaintenanceSwitch } from "./Maintenance";
import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import Navbar from "./Pages/components/Navbar/Navbar";
import LoadState from "./LoadState";
import { useArabic, useTranslation } from "./language";
import "./StudioPages.css";

export function AccountLink({reset}: {reset:boolean}) {
  const ar = useArabic();
  const location = useLocation();
  const token = location.hash.slice(1);
  const action = reset ? "reset" : "verify";
  const [state, setState] = useState("idle");
  const busy = state === "busy";
  const title = reset ? (ar ? "إعادة تعيين كلمة المرور" : "Reset password")
    : (ar ? "تأكيد البريد الإلكتروني" : "Verify email");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setState("busy");
    try {
      const result = await fetch("/api/auth/" + action + (token ? "/complete" : "/request"), {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({token, email:form.get("email"), password:form.get("password")}),
        signal: AbortSignal.timeout(15000)
      });
      setState(result.ok ? "done" : result.status === 400 ? "expired" : "error");
    } catch { setState("error"); }
  }

  return <main className="auth-page"><div className="auth-card">
    <h1>{title}</h1>
    {state === "done" ? <p role="status">{token
      ? (ar ? "تم التحديث. يمكنك تسجيل الدخول الآن." : "All set. You can sign in now.")
      : (ar ? "إذا كان الحساب موجودًا، تحقق من بريدك. الرابط صالح لمدة 30 دقيقة." : "If the account is eligible, check your inbox. The link expires in 30 minutes.")}</p>
    : state === "expired" ? <p role="alert">
      {ar ? "الرابط منتهي أو غير صالح. " : "This link is invalid or expired. "}
      <Link to={"/"+action} onClick={()=>setState("idle")}>{ar ? "طلب رابط جديد" : "Request a new link"}</Link>
    </p> : <form onSubmit={submit}>
      {!token ? <label>{ar ? "البريد الإلكتروني" : "Email address"}
        <input name="email" required type="email" autoComplete="email" /></label>
        : reset && <label>{ar ? "كلمة مرور جديدة (8 أحرف على الأقل)" : "New password (at least 8 characters)"}
          <input name="password" type="password" autoComplete="new-password" required minLength={8}
            onChange={e=>e.target.setCustomValidity(new TextEncoder().encode(e.target.value).length > 72 ? (ar ? "كلمة المرور طويلة جدًا" : "Password exceeds 72 bytes") : "")}/></label>}
      {state === "error" && <p role="alert">{ar ? "تعذر الاتصال. حاول مجددًا." : "Couldn’t connect. Please try again."}</p>}
      <button type="submit" disabled={busy}>{busy ? "…" : token ? title : ar ? "إرسال الرابط" : "Email me a link"}</button>
    </form>}
    <p className="auth-footer"><Link to="/login">{ar ? "تسجيل الدخول" : "Log in"}</Link></p>
  </div></main>;
}

type Totals = {classes:number; enrolled:number; available:number; pending:number};

export function HostGate({dashboard=false}: {dashboard?:boolean}) {
  const t = useTranslation();
  const ar = useArabic();
  const [totals,setTotals] = useState<Totals>();
  const [attempt,retry] = useState(0);
  const [status,setStatus] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    fetch("/api/host/summary",{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])})
      .then(async r=>{
        if(!r.ok) { setStatus(r.status); return; }
        const data = await r.json();
        if(typeof data.pending !== "number") throw new Error();
        if(!controller.signal.aborted) setTotals(data);
      }).catch(()=>{if(!controller.signal.aborted)setStatus(500)});
    return ()=>controller.abort();
  },[attempt]);
  if(status===401) return <Navigate to="/login" replace/>;
  if(status===403) return <Navigate to="/" replace/>;
  if(!totals) return <LoadState retry={status?()=>{setStatus(0);retry(n=>n+1)}:undefined}/>;
  if(!dashboard) return <Outlet/>;
  return <><Navbar/><main className="studio-page">
    <h1>{ar ? "لوحة الإدارة" : "Studio overview"}</h1>
    <MaintenanceSwitch/>
    <div className="studio-totals">{[
      [ar ? "طلبات قيد الانتظار" : "Pending requests",totals.pending],
      [t("Classes"),totals.classes],
      [ar ? "التسجيلات المقبولة" : "Enrolments",totals.enrolled],
      [t("Available Seats"),totals.available]
    ].map(([label,value])=><div key={label}>{label}<strong>{value}</strong></div>)}</div>
    <Link to="/host/users">{ar ? "إدارة المستخدمين" : "Manage users"}</Link>
    <Link to="/host/classes" state={{requests:true}}>{ar ? "مراجعة الطلبات" : "Review requests"}</Link>
    <Link to="/host/classes" state={{edit:true}}>{t("Manage Classes")}</Link>
  </main></>;
}

export function InfoPage({page}: {page:"privacy"|"terms"|"missing"}) {
  const ar = useArabic();
  const copy = {
    privacy: ar ? ["الخصوصية", "نستخدم معلومات الحساب والاتصال لإدارة حسابك وإرسال رسائل التحقق واستعادة كلمة المرور. نحفظ اختيار اللغة في متصفحك ونستخدم ملفات تعريف الارتباط لتسجيل الدخول.",
      "يستخدم فريق المدرسة اسم الطالب وعمره أو صفه وبيانات التواصل والملاحظات لمعالجة التسجيل. تصل تفاصيل الطلب إلى المدرسة بالبريد الإلكتروني، ونرسل القرار إلى العنوان المسجل.",
      "الأسماء والأعمال المنشورة في المعرض متاحة للجمهور. نرسل النصوص العامة المحددة إلى ترجمة Google. لطلب تصحيح بيانات أو إزالة عمل، تواصل معنا."]
    : ["Privacy", "We use account and contact details to manage sign-in, email verification and password recovery. We store your language preference in your browser and use cookies to keep you signed in.",
      "School staff use student names, ages or grades, contact details and notes to handle class requests. Registration details are emailed to the school. Decisions go to the email supplied on the form.",
      "Names and work in the student gallery are public. We send selected public website text to Google for translation. Contact us to correct information or request removal of an artwork."],
    terms: ar ? ["شروط الاستخدام", "يرجى من ولي الأمر تقديم طلب التسجيل للطلاب القاصرين باستخدام بيانات صحيحة. إرسال الطلب لا يضمن مقعدًا. انتظر تأكيد المدرسة.",
      "أرسل فقط الأعمال التي تملك إذنًا بمشاركتها. تواصل معنا بشأن تغيير الدورة أو إلغاء الطلب أو نشر أعمال الطلاب."]
    : ["Terms of use","Parents or guardians should submit requests for children using accurate information. A request does not guarantee a place. Wait for the school’s confirmation.",
      "Only submit work you have permission to share. Contact the school about transfers, cancellations or publication of student artwork."],
    missing: ar ? ["404","لم نجد هذه الصفحة."] : ["404","We couldn’t find this page."]
  }[page];
  return <><Navbar/><main className="studio-page"><h1>{copy[0]}</h1>
    {copy.slice(1).map(p=><p key={p}>{p}</p>)}
    {page!=="missing" && <a href="mailto:artsstudio48@gmail.com">artsstudio48@gmail.com</a>}
    <Link to="/">{ar ? "الرئيسية" : "Back home"}</Link>
  </main></>;
}