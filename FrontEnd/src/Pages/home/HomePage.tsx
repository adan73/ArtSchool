import Navbar from "../components/Navbar/Navbar";
import HomeSlider from "../components/HomeSlider/HomeSlider";
import Footer from "../components/Footer/Footer";
import ArtistsLine from "../components/ArtistsLine/ArtistsLine";

import { Link } from "react-router-dom";
import useHomeLogic from "./HomeLogic";
import classImage from "../../assets/painting.jpg";
import "./HomeCSS.css";
type HomePageProps = {
  editMode?: boolean;
  hostLayout?: boolean;
};
function Home({ editMode = false, hostLayout = false }: HomePageProps) {
  const {
    imageOpen,
    openImage,
    closeImage,
    artists,
    featuredArtwork,
    latestNews,
    latestEvent,
    shopProducts,
    loading,
    error,
  } = useHomeLogic();

  const featuredImage = featuredArtwork?.artImage;
  const shopFailed =
    error?.split(": ")[1]?.split(", ").includes("shop") ?? false;

  return (
    <div className="homepage">
      {!hostLayout && <Navbar />}
      <main className="home">
        <HomeSlider />

        <section className="classes-box">
          <div className="classes-preview">
            <h2>Find the right class for you</h2>

            <p className="classes-description">
              We offer creative art classes for children, teenagers, and adults,
              as well as programs for students preparing for college. With
              options in drawing, painting, and more, there's a place for
              everyone to create, learn, and develop their skills.
            </p>

            <div className="classes-buttons">
              <Link to="/classes" className="classes-btn">
                Explore Classes
              </Link>

              <Link to="/signup" className="classes-btn secondary">
                Sign Up
              </Link>
            </div>
          </div>

          <div className="classes-image">
            {featuredImage ? (
              <>
                <img
                  src={featuredImage}
                  alt={featuredArtwork.artName}
                  onClick={openImage}
                />

                <p className="Artist_of_the_month">
                  Latest Painting: {featuredArtwork.artName}
                  {" — "}
                  {featuredArtwork.artistName}
                </p>
              </>
            ) : (
              <>
                <img src={classImage} alt="Art classes" onClick={openImage} />
                <p className="Artist_of_the_month">
                  {loading
                    ? "Loading latest painting..."
                    : "Featured painting coming soon"}
                </p>
              </>
            )}
          </div>

          {imageOpen && (
            <div className="image-modal" onClick={closeImage}>
              <button
                type="button"
                className="image-modal-close"
                onClick={closeImage}
                aria-label="Close image"
              >
                ×
              </button>

              <img
                src={featuredImage || classImage}
                alt={featuredArtwork?.artName || "Art classes"}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}
        </section>

        <ArtistsLine artists={artists} />

        <section className="home-news-section">
          <h2 className="home-news-title">Latest News</h2>

          {latestNews ? (
            <div className="home-news-card">
              {latestNews.images?.[0]?.imageUrl && (
                <img
                  className="home-news-image"
                  src={latestNews.images[0].imageUrl}
                  alt={latestNews.title}
                />
              )}

              <div className="home-news-content">
                <h3>{latestNews.title}</h3>

                <p>{latestNews.details}</p>

                <Link to="/news" className="home-news-button">
                  View All News
                </Link>
              </div>
            </div>
          ) : (
            <p>{loading ? "Loading news..." : "No news available yet."}</p>
          )}
        </section>

        {/* LATEST EVENT */}
        <section className="events-section">
          <h2 className="events-title">Events for everyone</h2>

          <div className="events-info">
            {latestEvent ? (
              <>
                <h3>{latestEvent.title}</h3>
                <p>{latestEvent.details}</p>
              </>
            ) : (
              <p>
                {loading
                  ? "Loading events..."
                  : "No upcoming events to display."}
              </p>
            )}

            <Link to="/events" className="events-calendar-btn">
              View the Calendar
            </Link>
          </div>
        </section>

        {/* SHOP PRODUCTS */}
        <section className="store-preview">
          <h2>Visit Our Art Store</h2>

          {loading ? (
            <p>Loading shop products...</p>
          ) : shopFailed ? (
            <p>Unable to load shop products.</p>
          ) : shopProducts.length > 0 ? (
            <div className="store-preview-grid">
              {shopProducts.map((product) => (
                <div className="store-preview-box" key={product.id}>
                  {product.imageUrl && (
                    <img src={product.imageUrl} alt={product.name} />
                  )}

                  <div className="store-product-info">
                    <h3>{product.name}</h3>
                    <p>₪{product.price}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="store-coming-soon">
              <h3>Coming Soon</h3>
              <p>Our art store is getting ready. Stay tuned!</p>
            </div>
          )}

          <Link to="/shop" className="store-preview-button">
            Visit Store
          </Link>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default Home;
