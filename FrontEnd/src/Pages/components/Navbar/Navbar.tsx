import DecisionNotice from "./DecisionNotice";
import { useTranslation } from "../../../language";
import { LanguageButton } from "../../../LanguageControls";
import {
  NavLink,
  Link,
  useNavigate,
  type NavLinkRenderProps,
} from "react-router-dom";

import { useEffect, useRef, useState } from "react";
import "./Navbar.css";
import logo from "../../../assets/logo.png";

type CurrentUser = {
  id: number;
  username: string;
  avatar?: string;
  isHost: boolean;
};

function Navbar() {
  const t = useTranslation();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [user, setUser] = useState<CurrentUser | null>(null);

  const accountRef = useRef<HTMLDivElement>(null);
  const hostActive = user?.isHost === true;

  const homePath = hostActive ? "/host" : "/";
  const studentsPath = hostActive ? "/host/students" : "/students";
  const classesPath = hostActive ? "/host/classes" : "/classes";
  const newsPath = hostActive ? "/host/news" : "/news";
  const eventsPath = hostActive ? "/host/events" : "/events";
  const artistsPath = hostActive ? "/host/artists" : "/artists";

  useEffect(() => {
    let cancelled = false;

    async function checkLogin() {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "include",
        });

        if (!response.ok) {
          if (!cancelled) setUser(null);
          return;
        }

        const data: CurrentUser = await response.json();

        if (!cancelled) {
          setUser(data);
        }
      } catch (error) {
        console.error("Failed to check login:", error);
        if (!cancelled) setUser(null);
      }
    }

    checkLogin();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);

    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const navClass = ({ isActive }: NavLinkRenderProps) =>
    isActive ? "active" : "";

  const closeMenus = () => {
    setMenuOpen(false);
    setAccountOpen(false);
  };

  const initials = user?.username.trim().slice(0, 2).toUpperCase() || "";

  async function handleLogout() {
    if (document.querySelector('[data-unsaved="true"]') && !window.confirm(t("Discard unsaved changes?"))) return;
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }

      setUser(null);
      closeMenus();
      navigate("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  }

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to={homePath} className="navbar-logo" onClick={closeMenus}>
          <img src={logo} alt={t("Art School Logo")} />
        </Link>

        <div className={`navbar-links ${menuOpen ? "open" : ""}`}>
          <NavLink to={homePath} end className={navClass} onClick={closeMenus}>
            {t("Home")}
          </NavLink>

          <NavLink to={classesPath} className={navClass} onClick={closeMenus}>
            {t("Classes")}
          </NavLink>

          <NavLink to={newsPath} className={navClass} onClick={closeMenus}>
            {t("News")}
          </NavLink>

          <NavLink to={artistsPath} className={navClass} onClick={closeMenus}>
            {t("Artists")}
          </NavLink>

          <NavLink to={studentsPath} className={navClass} onClick={closeMenus}>
            {t("Students")}
          </NavLink>

          <NavLink to={eventsPath} className={navClass} onClick={closeMenus}>
            {t("Events & Parties")}
          </NavLink>

          <NavLink to="/shop" className={navClass} onClick={closeMenus}>
            {t("Online Shop")}
          </NavLink>
        </div>

        {/* Account */}
        <div className="navbar-actions">
          <LanguageButton />
          <div className="account-area" ref={accountRef}>
            <button
              type="button"
              className="account-trigger"
              aria-expanded={accountOpen}
              aria-haspopup="menu"
              aria-label={
                user ? `${t("Account menu for")} ${user.username}` : t("Account menu")
              }
              onClick={() => setAccountOpen(!accountOpen)}
            >
              <span className="account-avatar" aria-hidden="true">
                {user?.avatar ? (
                  <img src={user.avatar} alt="" style={{width: 40, height: 40, objectFit: "cover", borderRadius: "50%"}} />
                ) : user ? (
                  initials
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    width="21"
                    height="21"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4.5 21c0-4 3.4-7 7.5-7s7.5 3 7.5 7" />
                  </svg>
                )}
              </span>
            </button>

            {/* Dropdown */}
            <div className="account-dropdown" role="menu" hidden={!accountOpen} style={accountOpen ? undefined : {display:"none"}}>
                {user && <DecisionNotice key={user.id} userId={user.id} open={accountOpen} close={closeMenus} />}
                {user ? (
                  <>
                    <span className="account-greeting">
                      {t("Signed in as")} <strong>{user.username}</strong>
                    </span>

                    <Link role="menuitem" to="/profile" onClick={closeMenus}>
                      {t("Profile")}
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                    >
                      {t("Log Out")}
                    </button>
                  </>
                ) : (
                  <>
                    <Link role="menuitem" to="/login" onClick={closeMenus}>
                      {t("Log In")}
                    </Link>

                    <Link role="menuitem" to="/signup" onClick={closeMenus}>
                      {t("Sign Up")}
                    </Link>
                  </>
                )}
              </div>
          </div>
          <button type="button" className="hamburger"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={t("Toggle navigation")}
            aria-expanded={menuOpen}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 5h18 M3 12h18 M3 19h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;