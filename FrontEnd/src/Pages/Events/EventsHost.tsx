import { useTranslation } from "../../language";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  getEvents,
  type EventsPost,
} from "./Events&PartiesLogic";

import "../News/News.css";

type SelectedPhoto = {
  file: File;
  preview: string;
};

export default function EventsHost() {
  const t = useTranslation();
  const [events, setEvents] = useState<EventsPost[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);

  const [deleteTarget, setDeleteTarget] =
    useState<EventsPost | null>(null);

  const formRef = useRef<HTMLElement | null>(null);
  const photosRef = useRef<SelectedPhoto[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    getEvents(AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]))
      .then(data=>{if(!controller.signal.aborted) setEvents(data)})
      .catch(()=>{if(!controller.signal.aborted) setError("Failed to load events.")})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
    return ()=>controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (formOpen) {
      formRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [formOpen, editingId]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      photosRef.current.forEach((photo) =>
        URL.revokeObjectURL(photo.preview)
      );
    };
  }, []);

  async function refresh() {
    const data = await getEvents();
    setEvents(data);
  }

  function clearPhotos() {
    photos.forEach((photo) =>
      URL.revokeObjectURL(photo.preview)
    );
    setPhotos([]);
  }

  function openAdd() {
    clearPhotos();

    setEditingId(null);
    setTitle("");
    setDetails("");
    setEventDate("");
    setStartTime("");
    setEndTime("");
    setExistingImages([]);

    setError("");
    setMessage("");
    setFormOpen(true);
  }

  function openEdit(event: EventsPost) {
    clearPhotos();

    setEditingId(event.id);
    setTitle(event.title);
    setDetails(event.details);
    setEventDate(event.eventDate ?? "");
    setStartTime((event.startTime ?? "").slice(0, 5));
    setEndTime((event.endTime ?? "").slice(0, 5));
    setExistingImages([...(event.images ?? [])]);

    setError("");
    setMessage("");
    setFormOpen(true);
  }

  function cancelForm() {
    clearPhotos();
    setEditingId(null);
    setFormOpen(false);
    setError("");
  }

  function addPhotos(files: FileList | null) {
    if (!files?.length) return;

    const selected = Array.from(files);

    const invalid = selected.find(
      (file) =>
        ![
          "image/jpeg",
          "image/png",
          "image/webp",
          "image/gif",
        ].includes(file.type) ||
        file.size > 10 * 1024 * 1024
    );

    if (invalid) {
      setError(
        "Photos must be JPG, PNG, WebP or GIF, maximum 10 MB each."
      );
      return;
    }

    setPhotos((current) => [
      ...current,
      ...selected.map((file) => ({
        file,
        preview: URL.createObjectURL(file),
      })),
    ]);

    setError("");
  }

  function removePhoto(index: number) {
    setPhotos((current) => {
      const photo = current[index];

      if (photo) {
        URL.revokeObjectURL(photo.preview);
      }

      return current.filter((_, i) => i !== index);
    });
  }

  function removeExistingImage(index: number) {
    setExistingImages((current) =>
      current.filter((_, i) => i !== index)
    );
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim() || !details.trim()) {
      setError("Title and details are required.");
      return;
    }

    if (!eventDate || !startTime || !endTime) {
      setError(
        "Event date, start time, and end time are required."
      );
      return;
    }

    if (endTime <= startTime) {
      setError("End time must be after start time.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const data = new FormData();

      data.append("title", title.trim());
      data.append("details", details.trim());
      data.append("eventDate", eventDate);
      data.append("startTime", startTime);
      data.append("endTime", endTime);

      photos.forEach(({ file }) => {
        data.append("images", file);
      });

      existingImages.forEach((image) => {
        const url = new URL(image, window.location.origin);
        data.append("existingImages", url.pathname);
      });

      const url =
        editingId === null
          ? "/api/events"
          : `/api/events/${editingId}`;

      const response = await fetch(url, {
        method: editingId === null ? "POST" : "PUT",
        credentials: "include",
        body: data,
      });

      if (!response.ok) {
        const responseText = await response.text();

        throw new Error(
          responseText ||
            `Could not save event (${response.status}).`
        );
      }

      await refresh();

      setMessage(
        editingId === null
          ? "Event published successfully."
          : "Event updated successfully."
      );

      clearPhotos();
      setFormOpen(false);
      setEditingId(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save event."
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeEvent(event: EventsPost) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/events/${event.id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error(
          `Could not delete event (${response.status}).`
        );
      }

      await refresh();

      setDeleteTarget(null);
      setMessage("Event deleted successfully.");

      if (editingId === event.id) {
        cancelForm();
      }
    } catch (err) {
      setDeleteTarget(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not delete event."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="news-host">
      <header className="news-host-header">
        <div>
          <h1>{t("Manage Events")}</h1>
          <p>
            {t("Create, edit, and publish your art school events and parties.")}
          </p>
        </div>

        <button
          type="button"
          className="news-host-add-btn"
          disabled={busy}
          onClick={openAdd}
        >
          {t("+ Add Event")}
        </button>
      </header>

      {message && (
        <p role="status" className="news-host-success">
          {t(message)}
        </p>
      )}

      {error && (
        <p role="alert" className="news-host-error">
          {t(error)} {error === "Failed to load events." && <button type="button" onClick={()=>{setError("");setLoading(true);setAttempt(n=>n+1)}}>{t("Try again")}</button>}
        </p>
      )}

      {formOpen && (
        <section
          ref={formRef}
          className="news-host-form-panel"
        >
          <div className="news-host-form-heading">
            <h2>
              {editingId === null
                ? t("Add Event")
                : t("Edit Event")}
            </h2>

            <p>
              {t("Share an event, exhibition, party, or special studio moment.")}
            </p>
          </div>

          <form
            onSubmit={save}
            className="news-host-form"
          >
            <label>
              {t("Event Title")}
              <input
                type="text"
                required
                maxLength={255}
                placeholder={t("Enter event title...")}
                value={title}
                onChange={(e) =>
                  setTitle(e.target.value)
                }
              />
            </label>

            <label>
              {t("Event Details")}
              <textarea
                required
                rows={12}
                placeholder={t("Describe your event...")}
                value={details}
                onChange={(e) =>
                  setDetails(e.target.value)
                }
              />
            </label>

            <label>
              {t("Event Date")}
              <input
                type="date"
                required
                value={eventDate}
                disabled={busy}
                onChange={(e) =>
                  setEventDate(e.target.value)
                }
              />
            </label>

            <label>
              {t("Start Time")}
              <input
                type="time"
                required
                value={startTime}
                disabled={busy}
                onChange={(e) =>
                  setStartTime(e.target.value)
                }
              />
            </label>

            <label>
              {t("End Time")}
              <input
                type="time"
                required
                value={endTime}
                disabled={busy}
                onChange={(e) =>
                  setEndTime(e.target.value)
                }
              />
            </label>

            <div className="news-host-photos-section">
              <h3>{t("Event Photos")}</h3>

              <p>
                {t("Add multiple photos. You can remove photos before saving.")}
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
                        aria-label={t("Remove existing photo")}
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
                        aria-label={t("Remove new photo")}
                        onClick={() =>
                          removePhoto(index)
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="news-host-form-actions">
              <button
                type="submit"
                disabled={busy}
              >
                {busy
                  ? t("Saving...")
                  : editingId === null
                    ? t("Publish Event")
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

      <section className="news-host-list">
        <h2>{t("Published Events")}</h2>

        {loading && <p>{t("Loading events...")}</p>}

        {!loading && !error && events.length === 0 && (
          <p>{t("No events published yet.")}</p>
        )}

        {events.map((event) => (
          <article
            className="news-host-item"
            key={event.id}
          >
            <div className="news-host-item-content">
              <h3>{event.title}</h3>

              <p className="news-host-date">
                {t("Event:")} {event.eventDate || t("No date")}
                {event.startTime && event.endTime
                  ? ` • ${event.startTime.slice(0, 5)}–${event.endTime.slice(0, 5)}`
                  : ""}
              </p>

              <p className="news-host-date">
                {t("Published:")}{" "}
                {event.createdAt
                  ? new Date(
                      event.createdAt
                    ).toLocaleDateString(t("en-GB"))
                  : ""}
              </p>

              <p className="news-host-excerpt">
                {event.details}
              </p>

              <span>
                {event.images?.length ?? 0} {t("photos")}
              </span>
            </div>

            <div className="news-host-item-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => openEdit(event)}
              >
                {t("Edit")}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setDeleteTarget(event)
                }
              >
                {t("Delete")}
              </button>
            </div>
          </article>
        ))}
      </section>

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
            aria-labelledby="event-delete-title"
          >
            <h2 id="event-delete-title">
              {t("Delete Event?")}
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
                onClick={() =>
                  setDeleteTarget(null)
                }
              >
                {t("Cancel")}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  removeEvent(deleteTarget)
                }
              >
                {busy
                  ? t("Deleting...")
                  : t("Yes, Delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}