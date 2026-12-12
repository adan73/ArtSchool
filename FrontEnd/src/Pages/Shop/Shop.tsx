
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import "./Shop.css";

function Shop() {
  return (
    <div className="shop-page">
      <Navbar />

      <main className="shop-main">
        <div className="shop-content">
          <span className="shop-label">ARTSCHOOL SHOP</span>

          <h1>Coming Soon.</h1>

          <p>
            Something creative is on its way.
            Our shop is currently under construction.
            Stay tuned!
          </p>

          <div className="shop-line"></div>

          <span className="shop-bottom-text">
            Creativity is worth the wait.
          </span>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default Shop;


