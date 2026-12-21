import { Link } from "react-router-dom";
import { useTranslation } from "../../../language";
import { LanguageButton } from "../../../LanguageControls";
import "./Footer.css";

export default function Footer() {
  const t = useTranslation();
  function backToTop() {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-school">
          <h2>{t("48 Art Center")}</h2>
          <p>{t("Welcome to our studio. Explore student artwork, join a class, or get in touch to find a place to start.")}</p>
        </div>

        <div className="footer-contact">
          <h3>{t("Get in touch")}</h3>
          <address>
            <a href="mailto:artsstudio48@gmail.com">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="3" />
                <path d="m3 6 9 7 9-7" />
              </svg>
              artsstudio48@gmail.com
            </a>
            <a href="tel:0506833280">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 3h3l2 5-2.5 2.5a16 16 0 0 0 6 6L16 14l5 2v3a2 2 0 0 1-2 2C10.2 20.4 3.6 13.8 3 5a2 2 0 0 1 2-2Z" />
              </svg>
              <bdi dir="ltr">0506833280</bdi>
            </a>
            <a href="https://maps.app.goo.gl/gm1BudgZUZgZ1Nqa9?g_st=am" target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              {t("Find us on Google Maps")}
            </a>
          </address>
        </div>

        <div className="footer-social">
          <h3>{t("Social media")}</h3>
          <div>
            <a href="https://www.instagram.com/school_of_the_art_tira?cnvx=MWh1eW05OXN3czl5Ng==" target="_blank" rel="noopener noreferrer" aria-label={t("Instagram")} title={t("Instagram")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4.3" />
                <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
              </svg>
            </a>
            <span role="img" aria-label={t("Facebook")} title={t("Facebook")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" stroke="none" d="M14 22v-9h3.1l.6-3.6H14V7c0-1.1.5-1.8 1.9-1.8H18V2.1C17 2 16 1.9 15 1.9c-3.2 0-5 1.9-5 5.1v2.4H7V13h3v9z" />
              </svg>
            </span>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <LanguageButton />
        <Link to="/privacy">{t("Privacy")}</Link>
        <Link to="/terms">{t("Terms")}</Link>
        <small>&copy; {new Date().getFullYear()} {t("48 Art Center. All rights reserved.")}</small>
        <button type="button" onClick={backToTop}>
          {t("Back to top")}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7" /></svg>
        </button>
      </div>
    </footer>
  );
}