import { useEffect, useState } from "react";

import { defaults, type Settings } from "./HomeSettings";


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


function selected<T extends { id: number }>(items: T[], ids: number[], fallback: T[]) {
  const matches = ids.flatMap(id => items.filter(item => item.id === id));
  return matches.length ? matches : fallback;
}

function useHomeLogic() {
  const [imageOpen, setImageOpen] = useState(false);
  const [settings, setSettings] = useState<Settings>(defaults);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [news, setNews] = useState<News[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    async function load<T>(path: string, update: (data: T) => void) {
      try {
        const response = await fetch("/api/" + path, { signal: controller.signal });
        if (!response.ok) throw new Error();
        if (response.status !== 204) update(await response.json());
      } catch {
        if (!controller.signal.aborted) setErrors(old => [...old, path]);
      }
    }
    Promise.all([
      load<Settings>("home", setSettings),
      load<Artist[]>("Artists", setArtists),
      load<News[]>("news", items => setNews(sortNewest(items))),
      load<Event[]>("events", items => setEvents(sortNewest(items))),
      load<ShopProduct[]>("shop", items => setProducts(sortNewest(items))),
    ]).then(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, []);

  const paintings = sortNewest(artists.flatMap(artist =>
    (artist.artworks ?? []).filter(a => a.artImage).map(a => ({ ...a, artistName: artist.fullName }))
  ));
  return {
    settings, setSettings, loading, errors,
    catalog: { paintings, artists, news, events, products },
    imageOpen, openImage: () => setImageOpen(true), closeImage: () => setImageOpen(false),
    artists: selected(artists, settings.artists, artists),
    featuredArtwork: settings.classImage ? undefined : paintings.find(a => a.id === settings.painting),
    latestNews: news.find(n => n.id === settings.news) ?? news[0],
    latestEvent: events.find(e => e.id === settings.event) ?? events[0],
    shopProducts: selected(products, settings.products, products.slice(0, 4)),
  };
}

export default useHomeLogic;