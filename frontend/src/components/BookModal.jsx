import { AlertCircle, Ticket, X } from "lucide-react";
import { useState } from "react";
import apiClient from "../api/client";
import { formatCurrency, formatIST } from "../utils/dateTime";

function extractError(err) {
  const data = err?.response?.data;
  if (!data) return "Could not complete booking. Please try again.";
  if (typeof data.detail === "string") return data.detail;
  const firstKey = Object.keys(data)[0];
  if (!firstKey) return "Booking failed.";
  const val = data[firstKey];
  return Array.isArray(val) ? val[0] : String(val);
}

export default function BookModal({ event, onClose, onBooked }) {
  const [ticketsInput, setTicketsInput] = useState("1");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const parsedQty = Number(ticketsInput);
  const validQty = Number.isInteger(parsedQty) && parsedQty >= 1;
  const liveTotal = validQty ? Number(event.ticket_price) * parsedQty : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validQty) {
      setError("Please enter a whole number of at least 1 ticket.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const { data } = await apiClient.post(`/api/events/${event.id}/book`, {
        tickets: parsedQty,
      });
      onBooked(event.id, parsedQty, data);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-modal-title"
        className="w-full max-w-md rounded-2xl border border-orange-100 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
              <Ticket className="h-5 w-5" />
            </span>
            <div>
              <h2 id="book-modal-title" className="text-lg font-bold text-zinc-900">
                {event.name}
              </h2>
              <p className="text-xs text-zinc-500">{formatIST(event.start_time)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 rounded-xl bg-orange-50/70 p-3 text-sm text-zinc-700">
          <div className="flex justify-between">
            <span>Unit Price</span>
            <span className="font-semibold">{formatCurrency(event.ticket_price)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span>Seats Available</span>
            <span className="font-semibold">{event.seats_available}</span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="book-tickets" className="mb-1 block text-sm font-medium text-zinc-700">
              Number of Tickets
            </label>
            <input
              id="book-tickets"
              type="number"
              min="1"
              step="1"
              max={event.seats_available}
              value={ticketsInput}
              onChange={(e) => setTicketsInput(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-zinc-200 px-4 py-3">
            <span className="text-sm font-medium text-zinc-600">Total Amount</span>
            <span data-testid="live-total" className="text-lg font-bold text-orange-600">
              {formatCurrency(liveTotal)}
            </span>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-700 disabled:opacity-60"
            >
              {submitting ? "Booking..." : "Confirm Booking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
