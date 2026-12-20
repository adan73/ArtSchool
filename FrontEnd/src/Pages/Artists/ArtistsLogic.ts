export interface Artwork {
  id: number;
  artName: string;
  artImage: string;
  artDate: string;
  description: string;
}

export interface ArtistsPost {
  id: number;
  fullName: string;
  profileImage: string;
  specialization: string;
  bio: string;
  createdAt: string;
  artworks: Artwork[];
}

export function artistImageUrl(url: string | null | undefined): string {
  if (!url) return "";

  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  return `${url.startsWith("/") ? "" : "/"}${url}`;
}

export async function getArtists(signal?: AbortSignal): Promise<ArtistsPost[]> {
  const response = await fetch("/api/Artists", {
    credentials: "include", signal,
  });

  if (!response.ok) {
    throw new Error("Failed to load artists");
  }

  const data: ArtistsPost[] = await response.json();

  return data.map((artist) => ({
    id: artist.id,
    fullName: artist.fullName,
    profileImage: artistImageUrl(artist.profileImage),
    specialization: artist.specialization,
    bio: artist.bio,
    createdAt: artist.createdAt,
    artworks: (artist.artworks ?? []).map((artwork) => ({
      ...artwork,
      artImage: artistImageUrl(artwork.artImage),
    })),
  }));
}