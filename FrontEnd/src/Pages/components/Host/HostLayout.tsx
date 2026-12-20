import { useContext } from "react";
import { SiteContext } from "../../../siteAccess";
import { useArabic } from "../../../language";
import { useLocation, Link } from "react-router-dom";
import { hasChanges } from "../../../changes";
import { useTranslation } from "../../../language";

import { useState, type ReactNode } from "react";
import Navbar from "../Navbar/Navbar";
import "./HostLayout.css";

type HostLayoutProps = {
  children: (editMode: boolean) => ReactNode;
};

function HostLayout({ children }: HostLayoutProps) {
  const t = useTranslation();
  const {access} = useContext(SiteContext);
  const ar = useArabic();
  const {state} = useLocation();
  const [editMode, setEditMode] = useState(Boolean(state?.edit || state?.requests));

  return (
    <>
      <Navbar />

      <div className="host-toolbar">
        <button
          type="button"
          className={!editMode ? "selected" : ""}
          onClick={() => { if(!hasChanges() || window.confirm(t("Discard unsaved changes?"))) setEditMode(false); }}
        >
          {t("Visitor View")}
        </button>

        <button
          type="button"
          className={editMode ? "selected" : ""}
          onClick={() => setEditMode(true)}
        >
          {t("Edit View")}
        </button>
        <Link style={{alignSelf:"center",color:"inherit"}} to="/host/overview">{t("Overview")}{access?.maintenance && (ar ? " \u00b7 \u0648\u0636\u0639 \u0627\u0644\u0635\u064a\u0627\u0646\u0629" : " \u00b7 Maintenance on")}</Link>
      </div>
      <div style={{display:"contents"}} onChangeCapture={e=>{const form=(e.target as HTMLElement).closest("form:not(.home-editor)"); if(form && editMode && !form.hasAttribute("data-unsaved") && !form.hasAttribute("data-student")) form.setAttribute("data-unsaved","true");}}>
      {children(editMode)}
      </div>
    </>
  );
}

export default HostLayout;
