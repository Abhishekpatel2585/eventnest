import { AlertCircle, CalendarClock, Loader2, MapPin, Ticket, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import apiClient from "../api/client";
import { formatCurrency, formatIST, hasEventStarted } from "../utils/dateTime";

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.get("/api/bookings/me");
      setBookings(Array.isArray(data) ? data : []);
    } catch {
      setError("Failed to load your bookings. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    setError("");
    try {
      const { data } = await apiClient.post(`/api/bookings/${bookingId}/cancel`);
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? { ...item, ...data, status: "cancelled" } : item))
      );
    } catch (err) {
      const detail = err?.response?.data?.detail || "Unable to cancel this booking.";
      setError(detail);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">My Bookings</h1>
          <p className="mt-1 text-sm text-zinc-600">
            View your ticket history and cancel eligible bookings before event start (IST).
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-orange-50 px-3.5 py-1.5 text-xs font-semibold text-orange-800">
          <Ticket className="h-4 w-4 text-orange-600" />
          {bookings.length} total
        </span>
      </div>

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
          <span>Loading your bookings...</span>
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-orange-200 bg-white p-10 text-center">
          <p className="text-base font-semibold text-zinc-800">You have not booked any events yet.</p>
          <p className="mt-1 text-sm text-zinc-500">Explore upcoming events to reserve your seats.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const ev = booking.event || {};
            const isConfirmed = booking.status === "confirmed";
            const canCancel = isConfirmed && !hasEventStarted(ev.start_time);

            return (
              <article
                key={booking.id}
                data-testid={`booking-card-${booking.id}`}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-orange-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-700">
                      {ev.code}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        isConfirmed
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-zinc-900">{ev.name}</h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-600">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-orange-600" />
                      {ev.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="h-4 w-4 text-orange-600" />
                      Event: {formatIST(ev.start_time)}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-500">
                    Booked on {formatIST(booking.booked_at)} • {booking.tickets} ticket(s) ×{" "}
                    {formatCurrency(booking.unit_price)}
                  </p>
                </div>

                <div className="flex flex-row items-center justify-between gap-4 border-t border-zinc-100 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <span className="block text-xs text-zinc-500">Total Paid</span>
                    <span className="text-lg font-bold text-zinc-900">
                      {formatCurrency(booking.total_price)}
                    </span>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      {cancellingId === booking.id ? "Cancelling..." : "Cancel Booking"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
