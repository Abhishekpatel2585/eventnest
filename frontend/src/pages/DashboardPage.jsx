import { AlertCircle, Calendar, CheckCircle2, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import apiClient from "../api/client";
import BookModal from "../components/BookModal";
import EventCard from "../components/EventCard";
import EventFilters from "../components/EventFilters";

const INITIAL_FILTERS = {
  name: "",
  venue: "",
  category: "",
  start_date: "",
  end_date: "",
  min_price: "",
  max_price: "",
};

function buildSearchParams(filters) {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    const trimmed = typeof value === "string" ? value.trim() : value;
    if (trimmed !== "" && trimmed !== null && trimmed !== undefined) {
      params[key] = trimmed;
    }
  });
  return params;
}

export default function DashboardPage() {
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");

  const fetchAllEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.get("/api/events");
      setEvents(Array.isArray(data) ? data : []);
    } catch {
      setError("Failed to load upcoming events. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllEvents();
  }, [fetchAllEvents]);

  const handleSearch = async () => {
    const params = buildSearchParams(filters);
    if (Object.keys(params).length === 0) {
      await fetchAllEvents();
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.get("/api/events/search", { params });
      setEvents(Array.isArray(data) ? data : []);
    } catch {
      setError("Failed to search events. Please check your filters.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setFilters(INITIAL_FILTERS);
    await fetchAllEvents();
  };

  const handleBooked = (eventId, qty, booking) => {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, seats_available: Math.max(0, ev.seats_available - qty) } : ev
      )
    );
    setSuccessMessage(
      `Booking confirmed for ${qty} ticket(s) — total ₹${Number(booking?.total_price ?? 0).toFixed(2)}.`
    );
    setSelectedEvent(null);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">Upcoming Events</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Discover concerts, tech summits, sports, and theatre across Gujarat (times shown in IST).
          </p>
        </div>
        <div className="inline-flex w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-orange-50 px-3.5 py-1.5 text-xs font-semibold text-orange-800">
          <Calendar className="h-4 w-4 text-orange-600" />
          <span>{events.length} upcoming</span>
        </div>
      </div>

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onSearch={handleSearch}
        onReset={handleReset}
        loading={loading}
      />

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-zinc-600">
          <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
          <span>Loading upcoming events...</span>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-orange-200 bg-white p-10 text-center">
          <p className="text-base font-semibold text-zinc-800">No upcoming events match your search.</p>
          <p className="mt-1 text-sm text-zinc-500">Try clearing filters or check back soon.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBookClick={setSelectedEvent} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBooked}
        />
      )}
    </section>
  );
}
