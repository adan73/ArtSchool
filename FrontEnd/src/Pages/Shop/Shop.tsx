import { useTranslation } from "../../language";

import Navbar from "../components/Navbar/Navbar";
import "./Shop.css";

function Shop() {
  const t = useTranslation();
  return (
    <div className="shop-page">
      <Navbar />

      <main className="shop-main">
        <div className="shop-content">
          <span className="shop-label">{t("ARTSCHOOL SHOP")}</span>

          <h1>{t("Coming Soon.")}</h1>

          <p>
            {t("Something creative is on its way. Our shop is currently under construction. Stay tuned!")}
          </p>

          <div className="shop-line"></div>

          <span className="shop-bottom-text">
            {t("Creativity is worth the wait.")}
          </span>
        </div>
      </main>

    </div>
  );
}

export default Shop;


