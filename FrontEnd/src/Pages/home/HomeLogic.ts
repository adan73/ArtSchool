
import { useEffect, useState } from "react";

const API_URL = "http://localhost:8080";


export interface Artwork {
  id: number;
  artName: string;
  artImage: string;
  artDate: string | null;
  description: string | null;
  createdAt: string | null;
}

export interface Artist {
  id: number;
  fullName: string;
  profileImage: string;
  specialization: string;
  bio: string;
  createdAt: string | null;
  artworks: Artwork[];
}

export interface News {
  id: number;
  title: string;
  details: string;
  createdAt: string | null;
  images: {
    id: number;
    imageUrl: string;
    imageOrder: number;
  }[];
}

export interface Event {
  id: number;
  title: string;
  details: string;
  createdAt: string | null;
  images: {
    id: number;
    imageUrl: string;
    imageOrder: number;
  }[];
}

export interface ShopProduct {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  createdAt: string | null;
}

function sortNewest<T extends {
  id: number;
  createdAt: string | null;
}>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const dateA = a.createdAt
      ? new Date(a.createdAt).getTime()
      : 0;

    const dateB = b.createdAt
      ? new Date(b.createdAt).getTime()
      : 0;

    return dateB - dateA || b.id - a.id;
  });
}

function useHomeLogic() {
  const [imageOpen, setImageOpen] = useState(false);

  const [artists, setArtists] = useState<Artist[]>([]);
  const [featuredArtwork, setFeaturedArtwork] =
    useState<(Artwork & { artistName: string }) | null>(null);

  const [latestNews, setLatestNews] =
    useState<News | null>(null);

  const [latestEvent, setLatestEvent] =
    useState<Event | null>(null);

  const [shopProducts, setShopProducts] =
    useState<ShopProduct[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const openImage = () => setImageOpen(true);
  const closeImage = () => setImageOpen(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchData<T>(endpoint: string): Promise<T> {
      const response = await fetch(`${API_URL}${endpoint}`, {
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Failed to load ${endpoint}`);
      }

      return response.json() as Promise<T>;
    }

    async function loadHomepage() {
      setLoading(true);
      setError(null);

      const results = await Promise.allSettled([
        fetchData<Artist[]>("/api/Artists"),
        fetchData<News[]>("/api/news"),
        fetchData<Event[]>("/api/events"),
        fetchData<ShopProduct[]>("/api/shop/latest"),
      ]);

      if (controller.signal.aborted) return;

      const [artistsResult, newsResult, eventsResult, shopResult] =
        results;

      const errors: string[] = [];

      if (artistsResult.status === "fulfilled") {
        const artistList = artistsResult.value;
        setArtists(artistList);

        const allArtworks = artistList.flatMap((artist) =>
          (artist.artworks ?? []).map((artwork) => ({
            ...artwork,
            artistName: artist.fullName,
          }))
        );

        setFeaturedArtwork(
          sortNewest(allArtworks)[0] ?? null
        );
      } else {
        errors.push("artists");
      }

      if (newsResult.status === "fulfilled") {
        setLatestNews(
          sortNewest(newsResult.value)[0] ?? null
        );
      } else {
        errors.push("news");
      }

      if (eventsResult.status === "fulfilled") {
        setLatestEvent(
          sortNewest(eventsResult.value)[0] ?? null
        );
      } else {
        errors.push("events");
      }

      if (shopResult.status === "fulfilled") {
        setShopProducts(shopResult.value.slice(0, 4));
      } else {
        errors.push("shop");
      }

      if (errors.length > 0) {
        setError(
          `Could not load: ${errors.join(", ")}`
        );
      }

      setLoading(false);
    }

    loadHomepage();

    return () => controller.abort();
  }, []);

  return {
    imageOpen,
    openImage,
    closeImage,
    artists,
    featuredArtwork,
    latestNews,
    latestEvent,
    shopProducts,
    loading,
    error,
  };
}

export default useHomeLogic;
