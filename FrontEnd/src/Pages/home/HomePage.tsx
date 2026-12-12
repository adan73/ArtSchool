import HomeHostPage from "./HomeHostPage";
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
    settings, setSettings, catalog, errors,
  } = useHomeLogic();

  const featuredImage = featuredArtwork?.artImage;
  const shopFailed = errors.includes("shop");
  const show = (key: string) => !settings.hidden.includes(key);
  if (loading && !editMode) return <>{!hostLayout && <Navbar />}<main className="homepage" aria-busy="true" /></>;
  if (editMode) {
    if (loading) return <main className="homepage" aria-busy="true" />;
    if (errors.includes("home")) return <p role="alert">Could not load homepage settings. Refresh to retry.</p>;
    return <HomeHostPage settings={settings} onSave={setSettings} catalog={catalog} errors={errors} />;
  }

  return (
    <div className="homepage">
      {!hostLayout && <Navbar />}
      <main className="home">
        {show("banner") && settings.announcement && <p className="home-announcement">{settings.announcement}</p>}
        {show("slider") && settings.slides.length > 0 && <HomeSlider slides={settings.slides} />}

        {(show("classes") || show("painting")) && <section className="classes-box">
          {show("classes") && <div className="classes-preview">
            <h2>{settings.heading}</h2>

            <p className="classes-description">
              {settings.description}
            </p>

            <div className="classes-buttons">
              <Link to="/classes" className="classes-btn">
                {settings.explore}
              </Link>

              <Link to="/signup" className="classes-btn secondary">
                {settings.signup}
              </Link>
            </div>
          </div>}

          {show("painting") && <div className="classes-image">
            {featuredImage ? (
              <>
                <img
                  src={featuredImage}
                  alt={featuredArtwork.artName}
                  onClick={openImage}
                />

                <p className="Artist_of_the_month">
                  {settings.painting === featuredArtwork.id ? "Featured" : "Latest"} Painting: {featuredArtwork.artName}
                  {" - "}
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
          </div>}

          {imageOpen && (
            <div className="image-modal" onClick={closeImage}>
              <button
                type="button"
                className="image-modal-close"
                onClick={closeImage}
                aria-label="Close image"
              >
                x
              </button>

              <img
                src={featuredImage || classImage}
                alt={featuredArtwork?.artName || "Art classes"}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}
        </section>}

        {show("artists") && <ArtistsLine artists={artists} />}

        {show("news") && <section className="home-news-section">
          <h2 className="home-news-title">{latestNews && settings.news === latestNews.id ? "Featured News" : "Latest News"}</h2>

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
        </section>}

        {/* LATEST EVENT */}
        {show("event") && <section className="events-section">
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
        </section>}

        {/* SHOP PRODUCTS */}
        {show("shop") && <section className="store-preview">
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
                    <p>?{product.price}</p>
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
        </section>}
      </main>

      <Footer />
    </div>
  );
}

export default Home;