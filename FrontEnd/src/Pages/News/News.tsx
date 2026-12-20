import useCollection from "../../useCollection";
import LoadState from "../../LoadState";
import { useTranslation, usePostTranslation } from "../../language";

import { useState } from "react";
import Navbar from "../components/Navbar/Navbar";
import NewsBox from "../components/NewsBox/NewsBox";
import { getNews } from "../News/NewsLogic";
import "./News.css";
import NewsHost from "./NewsHost";

type NewsProps = {
  editMode?: boolean;
  hostLayout?: boolean;
};
export default function NewsPage({
  editMode = false,
  hostLayout = false,
}: NewsProps) {
  if (editMode) {
    return (
      <div className="news-page">
        <NewsHost />
      </div>
    );
  }

  return <NewsVisitor hostLayout={hostLayout} />;
}


function NewsVisitor({ hostLayout }: { hostLayout: boolean }) {
  const t = useTranslation();
  const localize = usePostTranslation();
  const { items: news, loading, error, retry } = useCollection(getNews);
  const [currentPage, setCurrentPage] = useState(0);

  const NEWS_PER_PAGE = 6;

  const totalPages = Math.ceil(news.length / NEWS_PER_PAGE);

  const visibleNews = news.slice(
    currentPage * NEWS_PER_PAGE,
    (currentPage + 1) * NEWS_PER_PAGE
  );

  const nextPage = () => {
    setCurrentPage((page) =>
      Math.min(page + 1, totalPages - 1)
    );
  };

  const previousPage = () => {
    setCurrentPage((page) => Math.max(page - 1, 0));
  };



  const scrollToNews = (id: number) => {
    document.getElementById(`news-${id}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <div className="news-page">
      {!hostLayout && <Navbar />}

      <main className="news-main">
        <section className="news-header">
          <h1>{t("Art News")}</h1>
          <p>
            {t("Latest news about the art world. Stay tuned for the latest updates, events, and announcements.")}
          </p>
        </section>

        {/* News quick navigation */}
        {news.length > 0 && (
          <nav
            className="news-navigation"
            aria-label={t("News quick navigation")}
          >
            <div className="news-navigation-header">
              <div>
                <h2>{t("Explore News")}</h2>
                <p>{t("Choose an article to jump to it.")}</p>
              </div>

              <span className="news-navigation-page-count">
                {currentPage + 1} / {totalPages}
              </span>
            </div>

            <div
              key={currentPage}
              className="news-navigation-list"
            >
              {visibleNews.map((post, index) => (
                <button
                  key={post.id}
                  type="button"
                  className="news-navigation-item"
                  onClick={() => scrollToNews(post.id)}
                >
                  <span className="news-navigation-number">
                    {String(
                      currentPage * NEWS_PER_PAGE + index + 1
                    ).padStart(2, "0")}
                  </span>

                  <span className="news-navigation-title">
                    {localize(post.title)}
                  </span>

                  <span
                    className="news-navigation-arrow"
                    aria-hidden="true"
                  >
                    ↘
                  </span>
                </button>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="news-navigation-controls">
                <button
                  type="button"
                  onClick={previousPage}
                  disabled={currentPage === 0}
                  className="news-navigation-control"
                >
                  {t("← Previous")}
                </button>

                <div className="news-navigation-dots">
                  {Array.from(
                    { length: totalPages },
                    (_, index) => (
                      <button
                        key={index}
                        type="button"
                        className={`news-navigation-dot ${
                          currentPage === index ? "active" : ""
                        }`}
                        onClick={() => setCurrentPage(index)}
                        aria-label={`Go to page ${index + 1}`}
                        aria-current={
                          currentPage === index
                            ? "page"
                            : undefined
                        }
                      />
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={nextPage}
                  disabled={currentPage === totalPages - 1}
                  className="news-navigation-control"
                >
                  {t("Next →")}
                </button>
              </div>
            )}
          </nav>
        )}

        {/* News articles */}
        <section className="news-list">
          {loading ? <LoadState /> : error ? <LoadState retry={retry} /> : news.length === 0 ? (
            <p className="news-empty">{t("No news yet.")}</p>
          ) : (
            news.map((post) => (
              <div
                key={post.id}
                id={`news-${post.id}`}
                className="news-article-anchor"
              >
                <NewsBox
                  title={post.title}
                  details={post.details}
                  date={post.createdAt}
                  images={post.images}
                />
              </div>
            ))
          )}
        </section>
      </main>

    </div>
  );
}
