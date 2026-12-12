
import useStudentsLogic from "./StudentsLogic";
import "./Students.css";

export default function StudentHost() {
  const {
    // Exhibition PDF upload
    uploadYear,
    setUploadYear,
    uploadTitle,
    setUploadTitle,
    uploadFile,
    setUploadFile,
    uploading,
    uploadMessage,
    handleUpload,

    // Exhibitions
    exhibitions,
    loading,
    error,

    // Student artwork upload
    artworkStudentName,
    setArtworkStudentName,
    artworkYear,
    setArtworkYear,
    artworkPage,
    setArtworkPage,
    artworkTitle,
    setArtworkTitle,
    artworkFile,
    setArtworkFile,
    artworkUploading,
    artworkMessage,
    handleArtworkUpload,

    // Student management
    managedArtworks,
    editingArtworkId,
    editStudentName,
    setEditStudentName,
    editYear,
    setEditYear,
    editPage,
    setEditPage,
    editTitle,
    setEditTitle,
    managementBusy,
    managementMessage,
    startEditingArtwork,
    cancelEditingArtwork,
    handleEditArtwork,
    handleDeleteArtwork,
  } = useStudentsLogic();

  return (
    <div className="students-page">
      <main className="students-main">

        {/* PAGE INTRO */}
        <section className="students-intro">
          <p className="students-eyebrow">
            48 Art Center · Student Exhibitions
          </p>
          <h1>Manage Students</h1>
          <p>Upload exhibition books and manage student artwork.</p>
        </section>

        {/* EXHIBITION PDF UPLOAD */}
        <section className="students-upload">
          <div className="students-upload-header">
            <h2>Manage Student Exhibitions</h2>
            <p>
              Upload an exhibition PDF for a specific year.
              Each year can have one exhibition book.
            </p>
          </div>

          <form onSubmit={handleUpload}>
            <label htmlFor="exhibition-year">
              Exhibition Year
            </label>
            <input
              id="exhibition-year"
              type="number"
              min="1900"
              max="2100"
              value={uploadYear}
              onChange={(event) =>
                setUploadYear(Number(event.target.value))
              }
              required
            />

            <label htmlFor="exhibition-title">
              Exhibition Title
            </label>
            <input
              id="exhibition-title"
              type="text"
              placeholder="Enter exhibition title"
              value={uploadTitle}
              onChange={(event) =>
                setUploadTitle(event.target.value)
              }
              required
            />

            <label htmlFor="exhibition-pdf">
              Exhibition PDF
            </label>
            <input
              id="exhibition-pdf"
              type="file"
              accept=".pdf,application/pdf"
              onChange={(event) =>
                setUploadFile(event.target.files?.[0] ?? null)
              }
              required
            />

            {uploadFile && (
              <p className="students-selected-file">
                Selected: {uploadFile.name}
              </p>
            )}

            <button type="submit" disabled={uploading}>
              {uploading
                ? "Uploading PDF..."
                : "Upload Exhibition PDF"}
            </button>

            {uploadMessage && (
              <p
                role="status"
                className="students-upload-message"
              >
                {uploadMessage}
              </p>
            )}
          </form>
        </section>

        {/* ADD STUDENT ARTWORK */}
        <section className="students-upload">
          <div className="students-upload-header">
            <h2>Add Student Artwork</h2>
            <p>
              Add each student's artwork individually.
              Each student can have one artwork per exhibition year.
            </p>
          </div>

          <form onSubmit={handleArtworkUpload}>
            <label htmlFor="student-name">
              Student Name
            </label>
            <input
              id="student-name"
              type="text"
              placeholder="Enter student's full name"
              value={artworkStudentName}
              onChange={(event) =>
                setArtworkStudentName(event.target.value)
              }
              maxLength={255}
              required
            />

            <label htmlFor="artwork-year">
              Exhibition Year
            </label>
            <select
              id="artwork-year"
              value={artworkYear}
              onChange={(event) =>
                setArtworkYear(event.target.value)
              }
              required
            >
              <option value="">
                Select exhibition year
              </option>

              {exhibitions.map((item) => (
                <option key={item.id} value={item.year}>
                  {item.year} - {item.title}
                </option>
              ))}
            </select>

            {loading && <p>Loading exhibitions...</p>}
            {error && <p role="alert">{error}</p>}

            <label htmlFor="artwork-page">
              PDF Page Number
            </label>
            <input
              id="artwork-page"
              type="number"
              min="1"
              step="1"
              max={
                exhibitions.find(
                  (item) => item.year === Number(artworkYear)
                )?.pageCount ?? undefined
              }
              placeholder="e.g. 12"
              value={artworkPage}
              onChange={(event) =>
                setArtworkPage(event.target.value)
              }
              required
            />

            <label htmlFor="artwork-title">
              Artwork Title (Optional)
            </label>
            <input
              id="artwork-title"
              type="text"
              placeholder="Enter artwork title"
              value={artworkTitle}
              onChange={(event) =>
                setArtworkTitle(event.target.value)
              }
              maxLength={255}
            />

            <label htmlFor="artwork-image">
              Artwork Image
            </label>
            <input
              id="artwork-image"
              type="file"
              key={artworkFile ? "selected" : "empty"}
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(event) =>
                setArtworkFile(event.target.files?.[0] ?? null)
              }
              required
            />

            {artworkFile && (
              <p className="students-selected-file">
                Selected: {artworkFile.name}
              </p>
            )}

            <button
              type="submit"
              disabled={
                artworkUploading ||
                loading ||
                exhibitions.length === 0
              }
            >
              {artworkUploading
                ? "Uploading Artwork..."
                : "Add Student Artwork"}
            </button>

            {artworkMessage && (
              <p
                role="status"
                className="students-upload-message"
              >
                {artworkMessage}
              </p>
            )}
          </form>
        </section>

        {/* STUDENT MANAGEMENT TABLE */}
        <section className="students-upload">
          <div className="students-upload-header">
            <h2>Manage Student Artworks</h2>
            <p>
              View, edit, or delete student artworks
              from all exhibition years.
            </p>
          </div>

          {managementMessage && (
            <p
              role="status"
              className="students-upload-message"
            >
              {managementMessage}
            </p>
          )}

          {managedArtworks.length === 0 ? (
            <p>No student artworks have been added yet.</p>
          ) : (
            <div className="students-management-scroll">
              <table className="students-management-table">
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>Exhibition Year</th>
                    <th>PDF Page</th>
                    <th>Artwork</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {managedArtworks.map((artwork) => (
                    <tr key={artwork.id}>
                      <td>{artwork.studentName}</td>
                      <td>{artwork.exhibitionYear}</td>
                      <td>{artwork.pdfPage ?? "—"}</td>
                      <td>
                        <img
                          src={artwork.imageUrl}
                          alt={
                            artwork.title ||
                            artwork.studentName
                          }
                          className="students-management-image"
                        />
                      </td>
                      <td>
                        <div className="students-management-actions">
                          <button
                            type="button"
                            disabled={managementBusy}
                            onClick={() =>
                              startEditingArtwork(artwork)
                            }
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="students-delete-button"
                            disabled={managementBusy}
                            onClick={() =>
                              handleDeleteArtwork(artwork.id)
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* EDIT STUDENT FORM */}
          {editingArtworkId !== null && (
            <form
              onSubmit={handleEditArtwork}
              className="students-edit-form"
            >
              <h3>Edit Student Artwork</h3>

              <label htmlFor="edit-student-name">
                Student Name
              </label>
              <input
                id="edit-student-name"
                type="text"
                maxLength={255}
                value={editStudentName}
                onChange={(event) =>
                  setEditStudentName(event.target.value)
                }
                required
              />

              <label htmlFor="edit-artwork-year">
                Exhibition Year
              </label>
              <select
                id="edit-artwork-year"
                value={editYear}
                onChange={(event) =>
                  setEditYear(event.target.value)
                }
                required
              >
                {exhibitions.map((item) => (
                  <option key={item.id} value={item.year}>
                    {item.year} - {item.title}
                  </option>
                ))}
              </select>

              <label htmlFor="edit-artwork-page">
                PDF Page Number
              </label>
              <input
                id="edit-artwork-page"
                type="number"
                min="1"
                step="1"
                max={
                  exhibitions.find(
                    (item) =>
                      item.year === Number(editYear)
                  )?.pageCount ?? undefined
                }
                value={editPage}
                onChange={(event) =>
                  setEditPage(event.target.value)
                }
                required
              />

              <label htmlFor="edit-artwork-title">
                Artwork Title (Optional)
              </label>
              <input
                id="edit-artwork-title"
                type="text"
                maxLength={255}
                value={editTitle}
                onChange={(event) =>
                  setEditTitle(event.target.value)
                }
              />

              <div className="students-management-actions">
                <button
                  type="submit"
                  disabled={managementBusy}
                >
                  {managementBusy
                    ? "Saving..."
                    : "Save Changes"}
                </button>

                <button
                  type="button"
                  onClick={cancelEditingArtwork}
                  disabled={managementBusy}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

      </main>
    </div>
  );
}
