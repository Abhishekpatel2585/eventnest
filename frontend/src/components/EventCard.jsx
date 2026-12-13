import { CalendarClock, MapPin, Tag, Users } from "lucide-react";
import { formatCurrency, formatIST, hasEventStarted } from "../utils/dateTime";

export default function EventCard({ event, onBookClick }) {
  const soldOut = event.seats_available <= 0;
  const started = hasEventStarted(event.start_time);
  const disabled = soldOut || started;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-orange-100 bg-white p-5 shadow-sm transition hover:border-orange-300 hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">
            {event.code}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium capitalize text-zinc-700">
            <Tag className="h-3 w-3 text-orange-600" />
            {event.category}
          </span>
        </div>

        <h2 className="text-lg font-bold text-zinc-900">{event.name}</h2>

        <div className="mt-3 space-y-2 text-sm text-zinc-600">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-orange-600" />
            <span>{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 text-orange-600" />
            <span>{formatIST(event.start_time)}</span>
          </p>
          <p className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-orange-600" />
            <span>{event.seats_available} seats available</span>
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-4">
        <div>
          <span className="block text-xs text-zinc-500">Ticket Price</span>
          <span className="text-lg font-bold text-zinc-900">
            {formatCurrency(event.ticket_price)}
          </span>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBookClick?.(event)}
          className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-600"
        >
          {started ? "Started" : soldOut ? "Sold Out" : "Book"}
        </button>
      </div>
    </article>
  );
}
