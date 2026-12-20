import useCollection from "../../useCollection";
import LoadState from "../../LoadState";
import { useLocation } from "react-router-dom";
import { useTranslation } from "../../language";
import { useEffect } from "react";
import Navbar from "../components/Navbar/Navbar";
import ArtistsBox from "../components/ArtistsBox/ArtistsBox";
import { getArtists } from "./ArtistsLogic";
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
  const { hash } = useLocation();
  const t = useTranslation();
  const { items: artists, loading, error, retry } = useCollection(getArtists, !editMode);



  useEffect(() => {
    if (editMode || !artists.some(artist => "#artist-" + artist.id === hash)) return;
    const target = document.getElementById(hash.slice(1));
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }, [artists, hash, editMode]);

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
          {loading ? <LoadState /> : error ? <LoadState retry={retry} /> : artists.length === 0 ? (
            <p className="Artists-empty">{t("No artists yet.")}</p>
          ) : (
            artists.map((artist) => (
              <ArtistsBox
                key={artist.id}
                id={artist.id}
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