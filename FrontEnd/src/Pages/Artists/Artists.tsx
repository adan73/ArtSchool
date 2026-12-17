import { useTranslation } from "../../language";
import { useEffect, useState } from "react";
import Navbar from "../components/Navbar/Navbar";
import ArtistsBox from "../components/ArtistsBox/ArtistsBox";
import { getArtists, type ArtistsPost } from "./ArtistsLogic";
import ArtistsHost from "./ArtistsHost";
import "./Artists.css";

type ArtistsProps = {
  editMode?: boolean;
  hostLayout?: boolean;
};

function Artists({
  editMode = false,
  hostLayout = false,
}: ArtistsProps) {
  const t = useTranslation();
  const [artists, setArtists] = useState<ArtistsPost[]>([]);

  useEffect(() => {
    if (editMode) return;

    getArtists()
      .then(setArtists)
      .catch((error) => {
        console.error("Error loading Artists:", error);
      });
  }, [editMode]);

  if (editMode) {
    return (
      <div className="Artists-page">
        <ArtistsHost />
      </div>
    );
  }

  return (
    <div className="Artists-page">
      {!hostLayout && <Navbar />}

      <main className="Artists-main">
        <section className="Artists-header">
          <h1>{t("Artists")}</h1>
          <p>{t("Meet our artists and explore their work.")}</p>
        </section>

        <section className="Artists-list">
          {artists.length === 0 ? (
            <p className="Artists-empty">{t("No artists yet.")}</p>
          ) : (
            artists.map((artist) => (
              <ArtistsBox
                key={artist.id}
                fullName={artist.fullName}
                profileImage={artist.profileImage}
                specialization={artist.specialization}
                bio={artist.bio}
                artworks={artist.artworks ?? []}
              />
            ))
          )}
        </section>
      </main>

    </div>
  );
}

export default Artists;