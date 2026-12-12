import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  getArtists,
  type ArtistsPost,
  type Artwork,
} from "./ArtistsLogic";

import "./ArtistsHost.css";

type ArtistForm = {
  fullName: string;
  specialization: string;
  bio: string;
};

type ArtworkForm = {
  artName: string;
  artDate: string;
  description: string;
};

const emptyArtist: ArtistForm = {
  fullName: "",
  specialization: "",
  bio: "",
};

const emptyArtwork: ArtworkForm = {
  artName: "",
  artDate: "",
  description: "",
};

export default function ArtistsHost() {
  const [artists, setArtists] = useState<ArtistsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
const artistFormRef = useRef<HTMLElement>(null);
const artworkFormRef = useRef<HTMLElement>(null);
  const [artistFormOpen, setArtistFormOpen] = useState(false);
  const [editingArtistId, setEditingArtistId] =
    useState<number | null>(null);
  const [artistForm, setArtistForm] =
    useState<ArtistForm>(emptyArtist);
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [profilePreview, setProfilePreview] = useState("");
  const [removeProfile, setRemoveProfile] = useState(false);

  const [artworkArtistId, setArtworkArtistId] =
    useState<number | null>(null);
  const [editingArtworkId, setEditingArtworkId] =
    useState<number | null>(null);
  const [artworkForm, setArtworkForm] =
    useState<ArtworkForm>(emptyArtwork);
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [artworkPreview, setArtworkPreview] = useState("");
  const [removeArtworkImage, setRemoveArtworkImage] = useState(false);

  const [deleteArtistTarget, setDeleteArtistTarget] =
    useState<ArtistsPost | null>(null);
  const [deleteArtworkTarget, setDeleteArtworkTarget] =
    useState<{ artistId: number; artwork: Artwork } | null>(null);
useEffect(() => {
  if (artistFormOpen) {
    artistFormRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }
}, [artistFormOpen, editingArtistId]);

useEffect(() => {
  if (artworkArtistId !== null) {
    artworkFormRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }
}, [artworkArtistId, editingArtworkId]);
  useEffect(() => {
    refresh()
      .catch(() => setError("Failed to load artists."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    return () => {
      if (profilePreview) URL.revokeObjectURL(profilePreview);
    };
  }, [profilePreview]);

  useEffect(() => {
    return () => {
      if (artworkPreview) URL.revokeObjectURL(artworkPreview);
    };
  }, [artworkPreview]);

  async function refresh() {
    setArtists(await getArtists());
  }

  function resetNotices() {
    setError("");
    setMessage("");
  }

  function openAddArtist() {
    resetNotices();
    setEditingArtistId(null);
    setArtistForm({ ...emptyArtist });
    setProfileFile(null);
    setProfilePreview("");
    setRemoveProfile(false);
    setArtworkArtistId(null);
    setArtistFormOpen(true);
  }

  function openEditArtist(artist: ArtistsPost) {
    resetNotices();
    setEditingArtistId(artist.id);
    setArtistForm({
      fullName: artist.fullName,
      specialization: artist.specialization,
      bio: artist.bio,
    });
    setProfileFile(null);
    setProfilePreview(artist.profileImage ?? "");
    setRemoveProfile(false);
    setArtworkArtistId(null);
    setArtistFormOpen(true);
  }

  function closeArtistForm() {
    setArtistFormOpen(false);
    setEditingArtistId(null);
    setProfileFile(null);
    setProfilePreview("");
    setRemoveProfile(false);
  }

  function selectProfile(file: File | undefined) {
    if (!file) return;
    if (!validateImage(file)) return;

    setProfileFile(file);
    setProfilePreview(URL.createObjectURL(file));
    setRemoveProfile(false);
    setError("");
  }

  function openAddArtwork(artistId: number) {
    resetNotices();
    setArtistFormOpen(false);
    setArtworkArtistId(artistId);
    setEditingArtworkId(null);
    setArtworkForm({ ...emptyArtwork });
    setArtworkFile(null);
    setArtworkPreview("");
    setRemoveArtworkImage(false);
  }

  function openEditArtwork(artistId: number, artwork: Artwork) {
    resetNotices();
    setArtistFormOpen(false);
    setArtworkArtistId(artistId);
    setEditingArtworkId(artwork.id);
    setArtworkForm({
      artName: artwork.artName,
      artDate: artwork.artDate ?? "",
      description: artwork.description ?? "",
    });
    setArtworkFile(null);
    setArtworkPreview(artwork.artImage ?? "");
    setRemoveArtworkImage(false);
  }

  function closeArtworkForm() {
    setArtworkArtistId(null);
    setEditingArtworkId(null);
    setArtworkFile(null);
    setArtworkPreview("");
    setRemoveArtworkImage(false);
  }

  function selectArtworkImage(file: File | undefined) {
    if (!file) return;
    if (!validateImage(file)) return;

    setArtworkFile(file);
    setArtworkPreview(URL.createObjectURL(file));
    setRemoveArtworkImage(false);
    setError("");
  }

  function validateImage(file: File) {
    if (
      !["image/jpeg", "image/png", "image/webp", "image/gif"]
        .includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError(
        "Use JPG, PNG, WebP or GIF images, maximum 10 MB."
      );
      return false;
    }
    return true;
  }

  async function request(url: string, options: RequestInit) {
    const response = await fetch(url, {
      credentials: "include",
      ...options,
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Request failed (${response.status}). ${body.slice(0, 300)}`
      );
    }

    return response;
  }

  async function saveArtist(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    resetNotices();

    try {
      const data = new FormData();
      data.append("fullName", artistForm.fullName.trim());
      data.append("specialization", artistForm.specialization.trim());
      data.append("bio", artistForm.bio.trim());

      if (profileFile) {
        data.append("profileImage", profileFile);
      }

      if (removeProfile) {
        data.append("removeProfileImage", "true");
      }

      const isEditing = editingArtistId !== null;

      await request(
        isEditing
          ? `/api/Artists/${editingArtistId}`
          : "/api/Artists",
        {
          method: isEditing ? "PUT" : "POST",
          body: data,
        }
      );

      await refresh();
      closeArtistForm();
      setMessage(
        isEditing
          ? "Artist updated successfully."
          : "Artist published successfully."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save artist."
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveArtwork(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (artworkArtistId === null) return;

    setBusy(true);
    resetNotices();

    try {
      const data = new FormData();
      data.append("artName", artworkForm.artName.trim());
      data.append("artDate", artworkForm.artDate);
      data.append("description", artworkForm.description.trim());

      if (artworkFile) {
        data.append("artImage", artworkFile);
      }

      if (removeArtworkImage) {
        data.append("removeArtImage", "true");
      }

      const isEditing = editingArtworkId !== null;
      const base = `/api/Artists/${artworkArtistId}/artworks`;

      await request(
        isEditing ? `${base}/${editingArtworkId}` : base,
        {
          method: isEditing ? "PUT" : "POST",
          body: data,
        }
      );

      await refresh();
      closeArtworkForm();
      setMessage(
        isEditing
          ? "Artwork updated successfully."
          : "Artwork added successfully."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save artwork."
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteArtist() {
    if (!deleteArtistTarget) return;

    setBusy(true);
    resetNotices();

    try {
      await request(`/api/Artists/${deleteArtistTarget.id}`, {
        method: "DELETE",
      });

      await refresh();
      closeArtistForm();
      closeArtworkForm();
      setDeleteArtistTarget(null);
      setMessage("Artist deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete artist."
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteArtwork() {
    if (!deleteArtworkTarget) return;

    setBusy(true);
    resetNotices();

    try {
      const { artistId, artwork } = deleteArtworkTarget;

      await request(
        `/api/Artists/${artistId}/artworks/${artwork.id}`,
        { method: "DELETE" }
      );

      await refresh();
      closeArtworkForm();
      setDeleteArtworkTarget(null);
      setMessage("Artwork deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete artwork."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="artists-host">
      <header className="artists-host-header">
        <div>
          <h1>Manage Artists</h1>
          <p>
            Publish artist profiles and manage their artwork galleries.
          </p>
        </div>

        <button
          type="button"
          className="artists-host-primary"
          disabled={busy}
          onClick={openAddArtist}
        >
          + Add Artist
        </button>
      </header>

      {error && (
        <p className="artists-host-error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="artists-host-success" role="status">
          {message}
        </p>
      )}

     {artistFormOpen && (
  <section
    ref={artistFormRef}
    className="artists-host-panel"
  >
          <h2>
            {editingArtistId === null
              ? "Add Artist"
              : "Edit Artist"}
          </h2>

          <form onSubmit={saveArtist} className="artists-host-form">
            <label>
              Full Name
              <input
                required
                maxLength={255}
                value={artistForm.fullName}
                onChange={(e) =>
                  setArtistForm({
                    ...artistForm,
                    fullName: e.target.value,
                  })
                }
                placeholder="Artist's full name"
              />
            </label>

            <label>
              Specialization
              <input
                required
                maxLength={255}
                value={artistForm.specialization}
                onChange={(e) =>
                  setArtistForm({
                    ...artistForm,
                    specialization: e.target.value,
                  })
                }
                placeholder="e.g. Painting, Sculpture"
              />
            </label>

            <label>
              Biography
              <textarea
                required
                maxLength={255}
                rows={4}
                value={artistForm.bio}
                onChange={(e) =>
                  setArtistForm({
                    ...artistForm,
                    bio: e.target.value,
                  })
                }
                placeholder="Tell visitors about the artist..."
              />
              <small>{artistForm.bio.length}/255 characters</small>
            </label>

            <label>
              Profile Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => {
                  selectProfile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>

            {profilePreview && !removeProfile && (
              <div className="artists-host-preview">
                <img src={profilePreview} alt="Profile preview" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileFile(null);
                    setProfilePreview("");
                    setRemoveProfile(true);
                  }}
                >
                  Remove Photo
                </button>
              </div>
            )}

            <div className="artists-host-actions">
              <button
                type="submit"
                className="artists-host-primary"
                disabled={busy}
              >
                {busy
                  ? "Saving..."
                  : editingArtistId === null
                    ? "Publish Artist"
                    : "Save Changes"}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={closeArtistForm}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {artworkArtistId !== null && (
  <section
    ref={artworkFormRef}
    className="artists-host-panel"
  >
          <h2>
            {editingArtworkId === null
              ? "Add Artwork"
              : "Edit Artwork"}
          </h2>

          <p>
            Artist:{" "}
            <strong>
              {artists.find((a) => a.id === artworkArtistId)?.fullName}
            </strong>
          </p>

          <form onSubmit={saveArtwork} className="artists-host-form">
            <label>
              Artwork Name
              <input
                required
                maxLength={255}
                value={artworkForm.artName}
                onChange={(e) =>
                  setArtworkForm({
                    ...artworkForm,
                    artName: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Artwork Date
              <input
                type="date"
                required
                value={artworkForm.artDate}
                onChange={(e) =>
                  setArtworkForm({
                    ...artworkForm,
                    artDate: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Description
              <textarea
                required
                maxLength={255}
                rows={4}
                value={artworkForm.description}
                onChange={(e) =>
                  setArtworkForm({
                    ...artworkForm,
                    description: e.target.value,
                  })
                }
              />
              <small>
                {artworkForm.description.length}/255 characters
              </small>
            </label>

            <label>
              Artwork Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => {
                  selectArtworkImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>

            {artworkPreview && !removeArtworkImage && (
              <div className="artists-host-preview">
                <img src={artworkPreview} alt="Artwork preview" />
                <button
                  type="button"
                  onClick={() => {
                    setArtworkFile(null);
                    setArtworkPreview("");
                    setRemoveArtworkImage(true);
                  }}
                >
                  Remove Photo
                </button>
              </div>
            )}

            <div className="artists-host-actions">
              <button
                type="submit"
                className="artists-host-primary"
                disabled={busy}
              >
                {busy
                  ? "Saving..."
                  : editingArtworkId === null
                    ? "Add Artwork"
                    : "Save Changes"}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={closeArtworkForm}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="artists-host-list">
        <h2>Published Artists</h2>

        {loading && <p>Loading artists...</p>}

        {!loading && artists.length === 0 && (
          <p>No artists published yet.</p>
        )}

        {artists.map((artist) => (
          <article className="artists-host-card" key={artist.id}>
            <div className="artists-host-artist-row">
              {artist.profileImage ? (
                <img
                  className="artists-host-avatar"
                  src={artist.profileImage}
                  alt={artist.fullName}
                />
              ) : (
                <div className="artists-host-avatar artists-host-placeholder">
                  No Photo
                </div>
              )}

              <div className="artists-host-artist-info">
                <h3>{artist.fullName}</h3>
                <p className="artists-host-specialization">
                  {artist.specialization}
                </p>
                <p>{artist.bio}</p>
              </div>

              <div className="artists-host-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openEditArtist(artist)}
                >
                  Edit Artist
                </button>

                <button
                  type="button"
                  className="artists-host-danger"
                  disabled={busy}
                  onClick={() => setDeleteArtistTarget(artist)}
                >
                  Delete Artist
                </button>
              </div>
            </div>

            <div className="artists-host-gallery">
              <div className="artists-host-gallery-heading">
                <h4>
                  Artworks ({artist.artworks?.length ?? 0})
                </h4>

                <button
                  type="button"
                  className="artists-host-primary"
                  disabled={busy}
                  onClick={() => openAddArtwork(artist.id)}
                >
                  + Add Artwork
                </button>
              </div>

              {!artist.artworks?.length && (
                <p>No artworks added yet.</p>
              )}

              <div className="artists-host-artworks">
                {(artist.artworks ?? []).map((artwork) => (
                  <div
                    className="artists-host-artwork"
                    key={artwork.id}
                  >
                    {artwork.artImage ? (
                      <img
                        src={artwork.artImage}
                        alt={artwork.artName}
                      />
                    ) : (
                      <div className="artists-host-no-image">
                        No Image
                      </div>
                    )}

                    <h5>{artwork.artName}</h5>
                    <p>{artwork.artDate}</p>
                    <p>{artwork.description}</p>

                    <div className="artists-host-actions">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          openEditArtwork(artist.id, artwork)
                        }
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="artists-host-danger"
                        disabled={busy}
                        onClick={() =>
                          setDeleteArtworkTarget({
                            artistId: artist.id,
                            artwork,
                          })
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        ))}
      </section>

      {deleteArtistTarget && (
        <div className="artists-host-overlay">
          <div
            className="artists-host-modal"
            role="alertdialog"
            aria-modal="true"
          >
            <h2>Delete Artist?</h2>
            <p>
              Delete <strong>{deleteArtistTarget.fullName}</strong>
              {" "}and all their artworks?
            </p>
            <p>This cannot be undone.</p>

            <div className="artists-host-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteArtistTarget(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={busy}
                className="artists-host-danger"
                onClick={deleteArtist}
              >
                {busy ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteArtworkTarget && (
        <div className="artists-host-overlay">
          <div
            className="artists-host-modal"
            role="alertdialog"
            aria-modal="true"
          >
            <h2>Delete Artwork?</h2>
            <p>
              Delete{" "}
              <strong>{deleteArtworkTarget.artwork.artName}</strong>?
            </p>
            <p>This cannot be undone.</p>

            <div className="artists-host-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteArtworkTarget(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={busy}
                className="artists-host-danger"
                onClick={deleteArtwork}
              >
                {busy ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}