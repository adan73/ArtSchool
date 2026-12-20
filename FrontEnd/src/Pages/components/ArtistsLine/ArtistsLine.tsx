import { Link } from "react-router-dom";
import { useTranslation, usePostTranslation } from "../../../language";

import "./ArtistsLine.css";
import type { Artist } from "../../home/HomeLogic";

interface ArtistsLineProps {
  artists: Artist[];
  hostLayout: boolean;
}

function ArtistsLine({ artists, hostLayout }: ArtistsLineProps) {
  const t = useTranslation();
  const localize = usePostTranslation();
  return (
    <section className="artists-section">
      <h2>{t("Artists")}</h2>

      {artists.length === 0 ? (
        <p>{t("No artists available yet.")}</p>
      ) : (
        <div className="artists-line">
          {artists.map((artist) => {
            const latestArtwork = [...(artist.artworks ?? [])]
              .sort((a, b) => {
                const dateA = a.createdAt
                  ? new Date(a.createdAt).getTime()
                  : 0;

                const dateB = b.createdAt
                  ? new Date(b.createdAt).getTime()
                  : 0;

                return dateB - dateA || b.id - a.id;
              })[0];

            return (
              <Link
                to={`${hostLayout ? "/host/artists" : "/artists"}#artist-${artist.id}`}
                aria-label={artist.fullName}
                className="artist-profile-box"
                key={artist.id}
              >
                {artist.profileImage ? (
                  <img
                    className="artist-profile"
                    src={artist.profileImage}
                    alt={artist.fullName}
                  />
                ) : (
                  <div className="artist-profile artist-placeholder">
                    {artist.fullName.charAt(0)}
                  </div>
                )}

                <p>{artist.fullName}</p>

                {latestArtwork?.artImage && (
                  <div className="art-preview">
                    <img
                      src={latestArtwork.artImage}
                      alt={`Artwork by ${artist.fullName}`}
                    />

                    <p>{localize(latestArtwork.artName)}</p>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default ArtistsLine;
