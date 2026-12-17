import { useTranslation } from "../../language";

import { useEffect, useState } from "react";
import Navbar from "../components/Navbar/Navbar";
import NewsBox from "../components/NewsBox/NewsBox";

import {
  getEvents,
  type EventsPost,
} from "./Events&PartiesLogic";

import EventsHost from "./EventsHost";
import "./Events&Parties.css";

type EventsProps = {
  editMode?: boolean;
  hostLayout?: boolean;
};

export default function Events({
  editMode = false,
  hostLayout = false,
}: EventsProps) {
  if (editMode) {
    return (
      <div className="events-page">
        <EventsHost />
      </div>
    );
  }

  return <EventsVisitor hostLayout={hostLayout} />;
}

function EventsVisitor({
  hostLayout,
}: {
  hostLayout: boolean;
}) {
  const t = useTranslation();
  const [events, setEvents] = useState<EventsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getEvents()
      .then(setEvents)
      .catch(() => setError("Failed to load events."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="events-page">
      {!hostLayout && <Navbar />}

      <main className="events-main">
        <section className="events-header">
          <h1>{t("Parties & Events")}</h1>

          <p>
            {t("See what's coming up — from creative parties and exhibitions to special events and unforgettable studio moments.")}
          </p>
        </section>

        <section className="events-list">
          {loading ? (
            <p className="events-empty">
              {t("Loading events...")}
            </p>
          ) : error ? (
            <p className="events-empty" role="alert">
              {t(error)}
            </p>
          ) : events.length === 0 ? (
            <p className="events-empty">
              {t("No events yet.")}
            </p>
          ) : (
            events.map((post) => (
              <NewsBox
                key={post.id}
                title={post.title}
                details={post.details}
                date={`${post.eventDate} • ${post.startTime?.slice(0, 5) ?? ""}–${post.endTime?.slice(0, 5) ?? ""}`}
                images={post.images}
              />
            ))
          )}
        </section>
      </main>

    </div>
  );
}
