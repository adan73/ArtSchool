import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useArabic } from "../../../language";

type Decision = {id:number; status:string; enrollmentOnly:boolean};

export default function DecisionNotice({userId, open, close}: {
  userId:number; open:boolean; close:()=>void;
}) {
  const ar = useArabic();
  const key = "artschool.decisions." + userId;
  const [updates,setUpdates] = useState<string[]>([]);
  useEffect(()=>{
    const controller = new AbortController();
    async function check(){
      if (document.hidden) return;
      try {
        const response = await fetch("/api/account/registrations", {
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])
        });
        if(!response.ok) return;
        const data:Decision[] = await response.json();
        const decisions = data.filter(r=>!r.enrollmentOnly && ["ACCEPTED","DECLINED"].includes(r.status))
          .map(r=>r.id+"-"+r.status);
        if(!controller.signal.aborted) setUpdates(decisions.filter(d=>!(localStorage.getItem(key) ?? "").split(",").includes(d)));
      } catch { /* The profile remains available when the status check fails. */ }
    }
    void check();
    const timer = window.setInterval(check,60000);
    return ()=>{controller.abort();window.clearInterval(timer)};
  },[key]);
  if (!updates.length) return null;
  if (!open) return <span className="decision-dot" aria-label={ar ? "تحديثات التسجيل" : "Registration updates"} />;
  return <Link to="/profile" state={{openClasses:true}} role="menuitem" onClick={()=>{
    try {localStorage.setItem(key,[localStorage.getItem(key),...updates].filter(Boolean).join(","));} catch { /* private mode */ }
    setUpdates([]);
    close();
  }}>{ar ? "تحديثات التسجيل" : "Class decisions"} ({updates.length})</Link>;
}