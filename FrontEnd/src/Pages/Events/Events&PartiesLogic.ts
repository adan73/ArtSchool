export interface EventsPost {
  id: number;
  title: string;
  details: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  createdAt: string;
  images: string[];
}

interface EventsImageResponse {
  id: number;
  imageUrl: string;
  imageOrder: number;
}

interface EventsResponse {
  id: number;
  title: string;
  details: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  createdAt: string;
  images: EventsImageResponse[];
}

export async function getEvents(signal?: AbortSignal): Promise<EventsPost[]> {
  const response = await fetch("/api/events", {
    credentials: "include", signal,
  });

  if (!response.ok) {
    throw new Error("Failed to load events");
  }

  const data: EventsResponse[] = await response.json();

  return data.map((post) => ({
    id: post.id,
    title: post.title,
    details: post.details,
    eventDate: post.eventDate,
    startTime: post.startTime,
    endTime: post.endTime,
    createdAt: post.createdAt,
    images: [...(post.images ?? [])]
      .sort((a, b) => a.imageOrder - b.imageOrder)
      .map((image) =>
        image.imageUrl.startsWith("http")
          ? image.imageUrl
          : `${
              image.imageUrl.startsWith("/") ? "" : "/"
            }${image.imageUrl}`
      ),
  }));
}