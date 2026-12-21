import LoadState from "../../LoadState";
import { useTranslation, usePostTranslation } from "../../language";
import HomeHostPage from "./HomeHostPage";
import Navbar from "../components/Navbar/Navbar";
import HomeSlider from "../components/HomeSlider/HomeSlider";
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
  const t = useTranslation();
  const localize = usePostTranslation();
  const {
    imageOpen,
    openImage,
    closeImage,
    artists,
    featuredArtwork,
    newsHighlights,
    latestEvent,
    shopProducts,
    loading, pending, retry,
    settings, setSettings, catalog, errors,
  } = useHomeLogic();

  const featuredImage = settings.classImage || featuredArtwork?.artImage || classImage;
  const shopFailed = errors.includes("shop");
  const show = (key: string) => !settings.hidden.includes(key);
  if (pending.includes("home") && !editMode) return <>{!hostLayout && <Navbar />}<main className="homepage"><LoadState /></main></>;
  if (editMode) {
    if (loading) return <main className="homepage"><LoadState /></main>;
    if (errors.length) return <LoadState retry={retry} />;
    return <HomeHostPage settings={settings} onSave={setSettings} catalog={catalog} errors={errors} />;
  }

  return (
    <div className="homepage">
      {!hostLayout && <Navbar />}
      <main className="home">
        {errors.includes("home") && <LoadState retry={retry} />}
        {show("banner") && settings.announcement && <p className="home-announcement">{localize(settings.announcement)}</p>}
        {show("slider") && settings.slides.length > 0 && <HomeSlider slides={settings.slides} />}

        {(show("classes") || show("painting")) && <section className="classes-box">
          {show("classes") && <div className="classes-preview">
            <h2>{localize(settings.heading)}</h2>

            <p className="classes-description">
              {localize(settings.description)}
            </p>

            <div className="classes-buttons">
              <Link to="/classes" className="classes-btn">
                {localize(settings.explore)}
              </Link>

              <Link to="/signup" className="classes-btn secondary">
                {localize(settings.signup)}
              </Link>
            </div>
          </div>}

          {show("painting") && <div className="classes-image">
            <img src={featuredImage} alt={localize(featuredArtwork?.artName ?? "") || t("Art classes")} onClick={openImage} />
            {featuredArtwork && (
              <p className="Artist_of_the_month">
                {localize(featuredArtwork.artName)} - {featuredArtwork.artistName}
              </p>
            )}
          </div>}

          {imageOpen && (
            <div className="image-modal" onClick={closeImage}>
              <button
                type="button"
                className="image-modal-close"
                onClick={closeImage}
                aria-label={t("Close image")}
              >
                x
              </button>

              <img
                src={featuredImage}
                alt={localize(featuredArtwork?.artName ?? "") || t("Art classes")}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}
        </section>}

        {show("artists") && (pending.includes("Artists") ? <LoadState /> : errors.includes("Artists") ? <LoadState label={t("Artists")} retry={retry} /> : <ArtistsLine artists={artists} hostLayout={hostLayout} />)}

        {show("news") && (errors.includes("news") || !newsHighlights.length ? (
          <section className="home-news-section">
            <h2 className="home-news-title">{t("Latest News")}</h2>
            {errors.includes("news") ? <LoadState retry={retry} /> : (
              <p>{pending.includes("news") ? t("Loading news...") : t("No news available yet.")}</p>
            )}
          </section>
        ) : newsHighlights.map((post, index) => (
          <section className="home-news-section" key={post.id}>
            <h2 className="home-news-title">{index === 0 ? t("Latest News") : t("Featured News")}</h2>
            <div className="home-news-card">
              {post.images?.[0]?.imageUrl && (
                <img
                  className="home-news-image"
                  src={post.images[0].imageUrl}
                  alt={localize(post.title)}
                />
              )}

              <div className="home-news-content">
                <h3>{localize(post.title)}</h3>

                <p>{localize(post.details)}</p>

                <Link to="/news" className="home-news-button">
                  {t("View All News")}
                </Link>
              </div>
            </div>
          </section>
        )))}

        {/* LATEST EVENT */}
        {show("event") && <section className="events-section">
          <h2 className="events-title">{t("Events for everyone")}</h2>

          <div className="events-info">
            {errors.includes("events") ? <LoadState retry={retry} /> : latestEvent ? (
              <>
                <h3>{localize(latestEvent.title)}</h3>
                <p>{localize(latestEvent.details)}</p>
              </>
            ) : (
              <p>
                {pending.includes("events")
                  ? t("Loading events...")
                  : t("No upcoming events to display.")}
              </p>
            )}

            <Link to="/events" className="events-calendar-btn">
              {t("View the Calendar")}
            </Link>
          </div>
        </section>}

        {/* SHOP PRODUCTS */}
        {show("shop") && <section className="store-preview">
          <h2>{t("Visit Our Art Store")}</h2>

          {pending.includes("shop") ? (
            <p>{t("Loading shop products...")}</p>
          ) : shopFailed ? (
            <LoadState retry={retry} />
          ) : shopProducts.length > 0 ? (
            <div className="store-preview-grid">
              {shopProducts.map((product) => (
                <div className="store-preview-box" key={product.id}>
                  {product.imageUrl && (
                    <img src={product.imageUrl} alt={localize(product.name)} />
                  )}

                  <div className="store-product-info">
                    <h3>{localize(product.name)}</h3>
                    <p>{t("?")}{product.price}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="store-coming-soon">
              <h3>{t("Coming Soon")}</h3>
              <p>{t("Our art store is getting ready. Stay tuned!")}</p>
            </div>
          )}

          <Link to="/shop" className="store-preview-button">
            {t("Visit Store")}
          </Link>
        </section>}
      </main>

    </div>
  );
}

export default Home;