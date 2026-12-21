
export interface NewsPost {
  id: number;
  title: string;
  details: string;
  createdAt: string;
  images: string[];
}

interface NewsImageResponse {
  id: number;
  imageUrl: string;
  imageOrder: number;
}

interface NewsResponse {
  id: number;
  title: string;
  details: string;
  createdAt: string;
  images: NewsImageResponse[];
}

interface NewsTime {
  id: number;
  createdAt: string | null;
  updatedAt?: string | null;
}

function savedAt(post: NewsTime) {
  return Date.parse(post.updatedAt || post.createdAt || "") || 0;
}

export function newestNewsFirst<T extends NewsTime>(posts: T[]): T[] {
  return [...posts].sort((a, b) => savedAt(b) - savedAt(a) || b.id - a.id);
}

export function homeNews<T extends { id: number }>(posts: T[], featuredId: number | null) {
  const latest = posts[0];
  const featured = posts.find(post => post.id === featuredId);
  return featured && featured !== latest ? [latest, featured] : posts.slice(0, 1);
}

const API = "/api/news";

function imageUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return `${
    path.startsWith("/") ? path : `/${path}`
  }`;
}

export async function getNews(signal?: AbortSignal): Promise<NewsPost[]> {
  const response = await fetch(API, {
    credentials: "include", cache: "no-store", signal,
  });

  if (!response.ok) {
    throw new Error("Failed to load news");
  }

  const data: NewsResponse[] = await response.json();

  return newestNewsFirst(data).map((post) => ({
    id: post.id,
    title: post.title,
    details: post.details,
    createdAt: post.createdAt,
    images: [...(post.images ?? [])]
      .sort((a, b) => a.imageOrder - b.imageOrder)
      .map((image) => imageUrl(image.imageUrl)),
  }));
}
