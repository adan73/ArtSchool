import { useTranslation, usePostTranslation } from "../../../language";

import {
  useArtistsBoxLogic,
  formatArtworkDate,
  type Artwork,
} from "./ArtistsBoxLogic";

import "./ArtistsBox.css";

interface ArtistsBoxProps {
  id: number;
  fullName: string;
  profileImage: string;
  specialization: string;
  bio: string;
  artworks: Artwork[];
}

export default function ArtistsBox({
  id,
  fullName,
  profileImage,
  specialization,
  bio,
  artworks = [],
}: ArtistsBoxProps) {
  const t = useTranslation();
  const localize = usePostTranslation();
  const {
    selectedArt,
    openArtwork,
    closeArtwork,
  } = useArtistsBoxLogic();

  return (
    <article id={`artist-${id}`} tabIndex={-1} className="Artists-box">

      <div className="Artists-box-header">
        <img
          className="Artists-box-profile"
          src={profileImage}
          alt={fullName}
        />

        <div className="Artists-box-content">
          <h2>{fullName}</h2>

          <span className="Artists-box-specialization">
            {localize(specialization)}
          </span>

          <p className="Artists-box-bio">{localize(bio)}</p>
        </div>
      </div>

      {artworks.length > 0 && (
        <div className="Artists-box-gallery">
          <h3>{t("Artworks")}</h3>

          <div className="Artists-box-images">
            {artworks.map((art) => (
              <button
                key={art.id}
                type="button"
                className="Artists-box-image"
                onClick={() => openArtwork(art)}
                aria-label={`View ${localize(art.artName)}`}
              >
                <img
                  src={art.artImage}
                  alt={localize(art.artName)}
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Artwork popup */}
      {selectedArt && (
        <div
          className="Artists-modal-overlay"
          onClick={closeArtwork}
        >
          <div
            className="Artists-modal Artists-modal-animated"
            role="dialog"
            aria-modal="true"
            aria-label={localize(selectedArt.artName)}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="Artists-modal-close"
              onClick={closeArtwork}
              aria-label={t("Close artwork")}
            >
              &times;
            </button>

            <div className="Artists-modal-image">
              <img
                src={selectedArt.artImage}
                alt={localize(selectedArt.artName)}
              />
            </div>

            <div className="Artists-modal-details">
              <h2>{localize(selectedArt.artName)}</h2>

              <span className="Artists-modal-artist">
                {t("By")} {fullName}
              </span>

              <div className="Artists-modal-section">
                <h4>{t("Date Created")}</h4>
                <p>
                  {formatArtworkDate(selectedArt.artDate)}
                </p>
              </div>

              <div className="Artists-modal-section">
                <h4>{t("Description")}</h4>
                <p>{localize(selectedArt.description)}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
