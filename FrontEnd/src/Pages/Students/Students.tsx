import LoadState from "../../LoadState";
import { useTranslation, usePostTranslation } from "../../language";
import ExhibitionFlipBook from "./FlipBook/ExhibitionFlipBook";
import Navbar from "../components/Navbar/Navbar";
import useStudentsLogic from "./StudentsLogic";
import "./Students.css";
import StudentHost from "./StudentHost";

type StudentsProps = {
  editMode?: boolean;
  hostLayout?: boolean;
};

export default function Students({
  editMode = false,
  hostLayout = false,
}: StudentsProps) {
  if (editMode) return <StudentHost />;
  return <StudentsVisitor hostLayout={hostLayout} />;
}

function StudentsVisitor({ hostLayout }: { hostLayout: boolean }) {
  const t = useTranslation();
  const localize = usePostTranslation();
  const {
    exhibitions,
    exhibition,
    selectedYear,
    changeYear,
    page,
    pageRequestId,
    goToPage,
    search,
    setSearch,
    filteredArtworks,
    loading, retry,
    error,
  } = useStudentsLogic();
  return (
    <div className="students-page">
      {!hostLayout && <Navbar />}

      <main className="students-main">
        <section className="students-intro">
          <p className="students-eyebrow">
            {t("48 Art Center · Student Exhibitions")}
          </p>

          <h1>{t("Our Students")}</h1>

          <p>
            {t("Discover the artists behind the work. Explore our annual exhibition books and browse the students' paintings.")}
          </p>
        </section>

        {/* EXHIBITION YEAR FILTER */}
        <section className="students-years">
          <div className="students-years-header">
            <p className="students-eyebrow">{t("Explore our exhibitions")}</p>

            <h2>{t("Exhibitions by Year")}</h2>
          </div>

          {loading ? <LoadState /> : error ? <LoadState retry={retry} /> : exhibitions.length === 0 ? (
            <div className="students-empty">
              <p>{t("No exhibitions have been uploaded yet.")}</p>
            </div>
          ) : (
            <div className="students-year-buttons">
              {exhibitions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={selectedYear === item.year ? "active" : ""}
                  onClick={() => changeYear(item.year)}
                >
                  {item.year}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* SELECTED EXHIBITION */}
        {exhibition && (
          <>
            {/* PDF VIEWER */}

            {/* FLIPBOOK VIEWER */}
            {exhibition.pdfUrl && <section id="student-book" className="students-book">
              <div className="students-book-header">
                <div>
                  <p className="students-eyebrow">{t("Exhibition Catalog")}</p>

                  <h2>
                    {localize(exhibition.title)} · {exhibition.year}
                  </h2>
                  {exhibition.description && <p className="book-description" dir="auto">{localize(exhibition.description)}</p>}
                </div>
              </div>

              <ExhibitionFlipBook
                key={exhibition.id + ":" + exhibition.pdfUrl}
                pdfUrl={exhibition.pdfUrl}
                title={localize(exhibition.title)}
                requestedPage={page}
                pageRequestId={pageRequestId}
              />
            </section>}

            {/* STUDENT ARTWORK GALLERY */}
            <section
              className="students-gallery"
              aria-labelledby="student-gallery-title"
            >
              <div className="students-gallery-header">
                <div>
                  <p className="students-eyebrow">{t("Meet the artists")}</p>

                  <h2 id="student-gallery-title">{t("Student Gallery")}</h2>

                  <p>{t("Paintings from")} {localize(exhibition.title)}</p>
                </div>

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("Search student name...")}
                  aria-label={t("Search students")}
                />
              </div>

              {filteredArtworks.length === 0 ? (
                <div className="students-empty">
                  <p>
                    {search
                      ? t("No students match your search.")
                      : t("No student artwork is available yet.")}
                  </p>
                </div>
              ) : (
                <div className="students-grid">
                  {filteredArtworks.map((artwork) => (
                    <article className="students-card" key={artwork.id}>
                      <img
                        loading="lazy"
                        src={artwork.imageUrl}
                        alt={
                          artwork.title || `Artwork by ${artwork.studentName}`
                        }
                      />

                      <div className="students-card-info">
                        <h3>{artwork.studentName}</h3>

                        <p>
                          {artwork.title || t("Artwork")}

                          {exhibition.pdfUrl && artwork.pdfPage !== null &&
                            ` · ${t("Catalog page")} ${artwork.pdfPage}`}
                        </p>

                        {exhibition.pdfUrl && artwork.pdfPage !== null && (
                          <button
                            type="button"
                            onClick={() => goToPage(artwork.pdfPage!)}
                          >
                            {t("View in book →")}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

    </div>
  );
}
