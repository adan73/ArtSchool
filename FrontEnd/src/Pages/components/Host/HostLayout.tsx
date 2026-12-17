import { useTranslation } from "../../../language";

import { useState, type ReactNode } from "react";
import Navbar from "../Navbar/Navbar";
import "./HostLayout.css";

type HostLayoutProps = {
  children: (editMode: boolean) => ReactNode;
};

function HostLayout({ children }: HostLayoutProps) {
  const t = useTranslation();
  const [editMode, setEditMode] = useState(false);

  return (
    <>
      <Navbar />

      <div className="host-toolbar">
        <button
          type="button"
          className={!editMode ? "selected" : ""}
          onClick={() => setEditMode(false)}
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
      </div>

      {children(editMode)}
    </>
  );
}

export default HostLayout;
