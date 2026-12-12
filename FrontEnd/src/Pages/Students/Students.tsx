import ExhibitionFlipBook from "./FlipBook/ExhibitionFlipBook";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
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
    loading,
    error,
  } = useStudentsLogic();
  return (
    <div className="students-page">
      {!hostLayout && <Navbar />}

      <main className="students-main">
        <section className="students-intro">
          <p className="students-eyebrow">
            48 Art Center · Student Exhibitions
          </p>

          <h1>Our Students</h1>

          <p>
            Discover the artists behind the work. Explore our annual exhibition
            books and browse the students' paintings.
          </p>
        </section>

        {/* EXHIBITION YEAR FILTER */}
        <section className="students-years">
          <div className="students-years-header">
            <p className="students-eyebrow">Explore our exhibitions</p>

            <h2>Exhibitions by Year</h2>
          </div>

          {loading ? (
            <p>Loading exhibitions...</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : exhibitions.length === 0 ? (
            <div className="students-empty">
              <p>No exhibitions have been uploaded yet.</p>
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
            <section id="student-book" className="students-book">
              <div className="students-book-header">
                <div>
                  <p className="students-eyebrow">Exhibition Catalog</p>

                  <h2>
                    {exhibition.title} · {exhibition.year}
                  </h2>
                </div>
              </div>

             <ExhibitionFlipBook
  key={exhibition.id}
  pdfUrl={exhibition.pdfUrl}
  title={exhibition.title}
  requestedPage={page}
  pageRequestId={pageRequestId}
/>
            </section>

            {/* STUDENT ARTWORK GALLERY */}
            <section
              className="students-gallery"
              aria-labelledby="student-gallery-title"
            >
              <div className="students-gallery-header">
                <div>
                  <p className="students-eyebrow">Meet the artists</p>

                  <h2 id="student-gallery-title">Student Gallery</h2>

                  <p>Paintings from {exhibition.title}</p>
                </div>

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search student name..."
                  aria-label="Search students"
                />
              </div>

              {filteredArtworks.length === 0 ? (
                <div className="students-empty">
                  <p>
                    {search
                      ? "No students match your search."
                      : "No student artwork is available yet."}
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
                          {artwork.title || "Artwork"}

                          {artwork.pdfPage !== null &&
                            ` · Catalog page ${artwork.pdfPage}`}
                        </p>

                        {artwork.pdfPage !== null && (
                          <button
                            type="button"
                            onClick={() => goToPage(artwork.pdfPage!)}
                          >
                            View in book →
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

      <Footer />
    </div>
  );
}
