import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { SiteContext, type Access } from "./siteAccess";
import { useArabic } from "./language";
import { LanguageButton } from "./LanguageControls";
import logo from "./assets/logo.png";
import "./Maintenance.css";

function ComingSoon({unavailable}: {unavailable:boolean}) {
  const ar = useArabic();
  return <main className="opening">
    <header>
      <img src={logo} alt={ar ? "مركز 48 للفنون" : "48 Art Center"} />
      <LanguageButton/>
    </header>
    <section>
      <div className="opening-copy">
        <p className="opening-label">{ar ? "مركز 48 للفنون" : "48 Art Center"}</p>
        <h1>{ar ? "نلتقي قريبًا" : "Coming soon"}<span>.</span></h1>
        <p>{ar ? "نجهّز لكم مساحة لاكتشاف دوراتنا ومعارضنا وأعمال طلابنا. للاستفسار عن الدورات، تواصلوا معنا."
          : "We’re getting our classes, exhibitions and student gallery ready to share with you. For class enquiries, get in touch."}</p>
        <address>
          <a href="mailto:artsstudio48@gmail.com">artsstudio48@gmail.com</a>
          <a href="tel:0506833280"><bdi dir="ltr">050-683-3280</bdi></a>
        </address>
      </div>
      <div className="opening-art" aria-hidden="true" />
    </section>
    <footer>
      <a href="https://www.instagram.com/school_of_the_art_tira/" target="_blank" rel="noopener noreferrer">
        {ar ? "إنستغرام" : "Instagram"} ↗
      </a>
      <Link to="/login">{ar ? "دخول المشرفين" : "Host sign in"}</Link>
    </footer>
    {unavailable && <p className="opening-error" role="status">{ar ? "تعذر الاتصال بالموقع. سنحاول مجددًا تلقائيًا." : "Couldn’t reach the site. We’ll retry automatically."}</p>}
  </main>;
}

export function SiteBoundary({children}: {children: ReactNode}) {
  const {pathname} = useLocation();
  const [access, update] = useState<Access | null>(null);
  const [failed, setFailed] = useState(false);
  const version = useRef(0);
  useEffect(()=>{
    let active = true;
    async function check(){
      const current = ++version.current;
      try {
        const response = await fetch("/api/maintenance", {cache:"no-store",signal:AbortSignal.timeout(8000)});
        if(!response.ok) throw new Error();
        const result:Access = await response.json();
        if(typeof result.maintenance !== "boolean" || typeof result.host !== "boolean") throw new Error();
        if(active && current===version.current) {
          update(old => old?.maintenance === result.maintenance && old.host === result.host ? old : result);
          setFailed(false);
        }
      } catch {
        if(active && current===version.current) setFailed(true);
      }
    }
    void check();
    const timer = window.setInterval(()=>{if(!document.hidden) void check()},15000);
    window.addEventListener("focus",check);
    return ()=>{active=false; window.clearInterval(timer);window.removeEventListener("focus",check)};
  },[pathname]);

  const auth = ["/login","/reset","/verify"].includes(pathname.replace(/\/$/,"").toLowerCase());
  if(!auth && !access && !failed) return <main className="load-state"><span className="load-indicator"/></main>;
  if(!auth && !access?.host && (failed || access?.maintenance)) return <ComingSoon unavailable={failed}/>;
  return <SiteContext.Provider value={{access,setAccess:next=>{version.current++;update(next);setFailed(false)}}}>
    {children}
  </SiteContext.Provider>;
}

export function MaintenanceSwitch() {
  const {access,setAccess} = useContext(SiteContext);
  const ar = useArabic();
  const [saving,setSaving] = useState(false);
  const [failed,setFailed] = useState(false);
  if(!access?.host) return null;
  const closed = access.maintenance;

  async function change(){
    const warning = closed
      ? ar ? "نشر الموقع الآن؟ سيصبح المحتوى متاحًا للجميع وسيُفتح التسجيل." : "Open the site now? Everyone will be able to view the content and register for classes."
      : ar ? "تفعيل وضع الصيانة؟ سيتمكن المشرفون فقط من دخول الموقع." : "Turn on maintenance mode? Only hosts will have access to the website.";
    if(!window.confirm(warning)) return;
    setSaving(true);
    setFailed(false);
    try {
      const response = await fetch("/api/maintenance", {method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({maintenance:!closed}),signal:AbortSignal.timeout(12000)});
      if(!response.ok) throw new Error();
      const next:Access = await response.json();
      if(next.maintenance !== !closed || !next.host) throw new Error();
      setAccess(next);
    } catch { setFailed(true); }
    finally { setSaving(false); }
  }

  return <section className="maintenance-panel">
    <div aria-live="polite">
      <h2>{closed ? ar ? "وضع الصيانة مفعّل" : "Maintenance mode is on" : ar ? "الموقع متاح للجميع" : "Site is public"}</h2>
      <p>{closed ? ar ? "يرى الزوار صفحة «نلتقي قريبًا». يمكن للمشرفين متابعة التعديل." : "Visitors see Coming Soon. Hosts can still browse and edit."
        : ar ? "يمكن للزوار تصفح الموقع والتسجيل في الدورات." : "Visitors can browse and register for classes."}</p>
    </div>
    <button type="button" disabled={saving} onClick={change}>
      {saving ? "…" : closed ? ar ? "فتح الموقع للجميع" : "Open site to visitors" : ar ? "تفعيل وضع الصيانة" : "Turn on maintenance mode"}
    </button>
    {failed && <span role="alert">{ar ? "تعذر تأكيد التغيير. تحقق من الحالة قبل المحاولة مجددًا." : "Couldn’t confirm the change. Check the status before trying again."}</span>}
  </section>;
}