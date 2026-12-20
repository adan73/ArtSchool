import { useTranslation } from "../../language";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { getNews, type NewsPost } from "./NewsLogic";
import "./News.css";

type SelectedPhoto = {
  file: File;
  preview: string;
};

export default function NewsHost() {
  const t = useTranslation();
  const [news, setNews] = useState<NewsPost[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");

  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<NewsPost | null>(null);

  const formRef = useRef<HTMLElement | null>(null);
  const photosRef = useRef<SelectedPhoto[]>([]);

  useEffect(() => {
    if (formOpen) {
      formRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [formOpen, editingId]);

  useEffect(() => {
    const controller = new AbortController();
    getNews(AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]))
      .then(data=>{if(!controller.signal.aborted) setNews(data)})
      .catch(()=>{if(!controller.signal.aborted) setError("Failed to load news.")})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
    return ()=>controller.abort();
  }, [attempt]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      photosRef.current.forEach((photo) => {
        URL.revokeObjectURL(photo.preview);
      });
    };
  }, []);

  async function refresh() {
    const data = await getNews();
    setNews(data);
  }

  function clearPhotos() {
    photos.forEach((photo) => {
      URL.revokeObjectURL(photo.preview);
    });

    setPhotos([]);
  }

  function openAdd() {
    clearPhotos();

    setEditingId(null);
    setTitle("");
    setDetails("");
    setExistingImages([]);

    setError("");
    setMessage("");
    setFormOpen(true);
  }

  function openEdit(post: NewsPost) {
    clearPhotos();

    setEditingId(post.id);
    setTitle(post.title);
    setDetails(post.details);
    setExistingImages([...(post.images ?? [])]);

    setError("");
    setMessage("");
    setFormOpen(true);
  }

  function addPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;

    const selected = Array.from(files);

    const invalidFile = selected.find(
      (file) =>
        !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
          file.type
        ) ||
        file.size > 10 * 1024 * 1024
    );

    if (invalidFile) {
      setError(
        "Photos must be JPG, PNG, WebP, or GIF and no larger than 10 MB each."
      );
      return;
    }

    const newPhotos = selected.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));

    setPhotos((current) => [...current, ...newPhotos]);
    setError("");
  }

  function removePhoto(index: number) {
    const photo = photos[index];

    if (photo) {
      URL.revokeObjectURL(photo.preview);
    }

    setPhotos((current) =>
      current.filter((_, i) => i !== index)
    );
  }

  function removeExistingImage(index: number) {
    setExistingImages((current) =>
      current.filter((_, i) => i !== index)
    );
  }

  function cancelForm() {
    clearPhotos();
    setFormOpen(false);
    setEditingId(null);
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim() || !details.trim()) {
      setError("Title and details are required.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const data = new FormData();

      data.append("title", title.trim());
      data.append("details", details.trim());

      // Send all newly selected photo files.
      photos.forEach(({ file }) => {
        data.append("images", file);
      });

      // Tell the backend which old photos to keep.
      existingImages.forEach((image) => {
        const url = new URL(image, window.location.origin);
        data.append("existingImages", url.pathname);
      });

      const url =
        editingId === null
          ? "/api/news"
          : `/api/news/${editingId}`;

      const response = await fetch(url, {
        method: editingId === null ? "POST" : "PUT",
        credentials: "include",
        body: data,
      });

      if (!response.ok) {
        const responseText = await response.text();

        throw new Error(
          responseText ||
            `Could not save news (${response.status}).`
        );
      }

      await refresh();

      setMessage(
        editingId === null
          ? "News published successfully."
          : "News updated successfully."
      );

      clearPhotos();
      setFormOpen(false);
      setEditingId(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save news."
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeNews(post: NewsPost) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/news/${post.id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(
          `Could not delete news (${response.status}).`
        );
      }

      await refresh();

      setDeleteTarget(null);
      setMessage("News deleted successfully.");

      if (editingId === post.id) {
        cancelForm();
      }
    } catch (err) {
      setDeleteTarget(null);

      setError(
        err instanceof Error
          ? err.message
          : "Could not delete news."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="news-host">
      <header className="news-host-header">
        <div>
          <h1>{t("Manage News")}</h1>
          <p>{t("Create, edit, and publish your art school news.")}</p>
        </div>

        <button
          type="button"
          className="news-host-add-btn"
          disabled={busy}
          onClick={openAdd}
        >
          {t("+ Add News")}
        </button>
      </header>

      {message && (
        <p role="status" className="news-host-success">
          {t(message)}
        </p>
      )}

      {error && (
        <p role="alert" className="news-host-error">
          {t(error)} {error === "Failed to load news." && <button type="button" onClick={()=>{setError("");setLoading(true);setAttempt(n=>n+1)}}>{t("Try again")}</button>}
        </p>
      )}

      {formOpen && (
        <section
          ref={formRef}
          className="news-host-form-panel"
        >
          <div className="news-host-form-heading">
            <h2>
              {editingId === null ? t("Add News") : t("Edit News")}
            </h2>
            <p>{t("Share an announcement, event, or article.")}</p>
          </div>

          <form
            onSubmit={save}
            className="news-host-form"
          >
            {/* TITLE */}
            <label>
              {t("News Title")}
              <input
                type="text"
                required
                maxLength={255}
                placeholder={t("Enter your news title...")}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

            {/* DETAILS */}
            <label>
              {t("News Details")}
              <textarea
                required
                rows={12}
                placeholder={t("Write your news article here...")}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
            </label>

            {/* MULTIPLE PHOTOS */}
            <div className="news-host-photos-section">
              <h3>{t("Article Photos")}</h3>
              <p>
                {t("Add multiple photos. You can remove any photo before saving.")}
              </p>

              <label className="news-host-upload">
                <span className="news-host-upload-icon">
                  +
                </span>

                <strong>{t("Choose Photos")}</strong>
                <span>
                  {t("JPG, PNG, WebP or GIF — maximum 10 MB each")}
                </span>

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  disabled={busy}
                  onChange={(e) => {
                    addPhotos(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>

              {(existingImages.length > 0 ||
                photos.length > 0) && (
                <div className="news-host-photo-grid">
                  {existingImages.map((image, index) => (
                    <div
                      className="news-host-photo"
                      key={`${image}-${index}`}
                    >
                      <img
                        src={image}
                        alt={`Existing photo ${index + 1}`}
                      />

                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Remove existing photo ${index + 1}`}
                        onClick={() =>
                          removeExistingImage(index)
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}

                  {photos.map((photo, index) => (
                    <div
                      className="news-host-photo"
                      key={photo.preview}
                    >
                      <img
                        src={photo.preview}
                        alt={`New photo ${index + 1}`}
                      />

                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Remove new photo ${index + 1}`}
                        onClick={() => removePhoto(index)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SAVE / CANCEL */}
            <div className="news-host-form-actions">
              <button
                type="submit"
                disabled={busy}
              >
                {busy
                  ? t("Saving...")
                  : editingId === null
                    ? t("Publish News")
                    : t("Save Changes")}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={cancelForm}
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* PUBLISHED ARTICLES */}
      <section className="news-host-list">
        <h2>{t("Published News")}</h2>

        {loading && <p>{t("Loading news...")}</p>}

        {!loading && !error && news.length === 0 && (
          <p>{t("No news published yet.")}</p>
        )}

        {news.map((post) => (
          <article
            className="news-host-item"
            key={post.id}
          >
            <div className="news-host-item-content">
              <h3>{post.title}</h3>

              <p className="news-host-date">
                {post.createdAt
                  ? new Date(post.createdAt).toLocaleDateString(t("en-GB"))
                  : ""}
              </p>

              <p className="news-host-excerpt">
                {post.details}
              </p>

              <span>
                {post.images?.length ?? 0} {t("photos")}
              </span>
            </div>

            <div className="news-host-item-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => openEdit(post)}
              >
                {t("Edit")}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteTarget(post)}
              >
                {t("Delete")}
              </button>
            </div>
          </article>
        ))}
      </section>

      {/* DELETE CONFIRMATION */}
      {deleteTarget && (
        <div
          className="news-host-modal-overlay"
          onMouseDown={(e) => {
            if (
              e.target === e.currentTarget &&
              !busy
            ) {
              setDeleteTarget(null);
            }
          }}
        >
          <div
            className="news-host-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="news-delete-title"
          >
            <h2 id="news-delete-title">
              {t("Delete News?")}
            </h2>

            <p>
              {t("Are you sure you want to delete")}{" "}
              <strong>{deleteTarget.title}</strong>{t("?")}
            </p>

            <p>{t("This action cannot be undone.")}</p>

            <div className="news-host-modal-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteTarget(null)}
              >
                {t("Cancel")}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => removeNews(deleteTarget)}
              >
                {busy ? t("Deleting...") : t("Yes, Delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
