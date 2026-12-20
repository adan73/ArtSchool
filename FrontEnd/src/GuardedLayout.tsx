import { SiteBoundary } from "./Maintenance";
import { useEffect } from "react";
import { Outlet, useBlocker } from "react-router-dom";
import Footer from "./Pages/components/Footer/Footer";
import { useArabic } from "./language";

import { hasChanges } from "./changes";

export default function GuardedLayout() {
  const ar = useArabic();
  const blocker = useBlocker(({currentLocation, nextLocation}) =>
    (currentLocation.pathname !== nextLocation.pathname || nextLocation.state?.openClasses) && hasChanges());
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm(ar ? "مغادرة الصفحة وتجاهل التعديلات؟" : "Leave this page and discard your changes?")) blocker.proceed();
    else blocker.reset();
  }, [blocker, ar]);
  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (!hasChanges()) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload",warn);
    return () => window.removeEventListener("beforeunload",warn);
  },[]);
  return <SiteBoundary><Outlet/><Footer/></SiteBoundary>;
}