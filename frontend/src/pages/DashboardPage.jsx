import { useEffect, useState } from "react";
import apiClient from "../api/client";

export default function DashboardPage() {
  const [events, setEvents] = useState([]);

  useEffect(() => {
    apiClient.get("/api/events").then((res) => setEvents(res.data || [])).catch(() => {});
  }, []);

  return (
    <section>
      <h1 className="text-2xl font-bold text-zinc-900">Upcoming Events</h1>
      <p className="mt-1 text-sm text-zinc-600">{events.length} events loaded</p>
    </section>
  );
}
