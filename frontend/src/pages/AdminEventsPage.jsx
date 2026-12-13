import { AlertCircle, CheckCircle2, Loader2, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import apiClient from "../api/client";
import { formatCurrency, formatIST, istInputToUtcIso, utcIsoToIstInput } from "../utils/dateTime";

const EMPTY_FORM = {
  code: "",
  name: "",
  venue: "",
  category: "concert",
  start_time: "",
  ticket_price: "",
  seats_available: "",
};

const CATEGORIES = ["concert", "conference", "sports", "theatre"];

function extractError(err) {
  const data = err?.response?.data;
  if (!data) return "Operation failed. Please check your inputs.";
  if (typeof data.detail === "string") return data.detail;
  const firstKey = Object.keys(data)[0];
  if (!firstKey) return "Operation failed.";
  const val = data[firstKey];
  return Array.isArray(val) ? `${firstKey}: ${val[0]}` : String(val);
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.get("/api/events");
      setEvents(Array.isArray(data) ? data : []);
    } catch {
      setError("Failed to load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const handleField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    setSubmitting(true);

    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      start_time: istInputToUtcIso(form.start_time),
      ticket_price: form.ticket_price,
    };
    if (editingId === null) {
      payload.seats_available = Number(form.seats_available);
    }

    try {
      if (editingId === null) {
        const { data } = await apiClient.post("/api/events", payload);
        setEvents((prev) => [...prev, data]);
        setStatusMsg(`Created event ${data.code}.`);
      } else {
        const { data } = await apiClient.put(`/api/events/${editingId}`, payload);
        setEvents((prev) => prev.map((ev) => (ev.id === editingId ? data : ev)));
        setStatusMsg(`Updated event ${data.code}.`);
      }
      resetForm();
    } catch (err) {
      setError(extractError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (ev) => {
    setEditingId(ev.id);
    setError("");
    setStatusMsg("");
    setForm({
      code: ev.code,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      start_time: utcIsoToIstInput(ev.start_time),
      ticket_price: String(ev.ticket_price),
      seats_available: String(ev.seats_available),
    });
  };

  const handleAddSeats = async (eventId) => {
    const raw = seatInputs[eventId] || "";
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats < 1) {
      setError("Enter a positive whole number of seats to add.");
      return;
    }
    setError("");
    setStatusMsg("");
    try {
      const { data } = await apiClient.post(`/api/events/${eventId}/add-seats`, { seats });
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? data : ev)));
      setSeatInputs((prev) => ({ ...prev, [eventId]: "" }));
      setStatusMsg(`Added ${seats} seats to ${data.code}.`);
    } catch (err) {
      setError(extractError(err));
    }
  };

  const handleDelete = async (eventId) => {
    setError("");
    setStatusMsg("");
    try {
      await apiClient.delete(`/api/events/${eventId}`);
      setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
      setStatusMsg("Event deleted.");
    } catch (err) {
      setError(extractError(err));
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">Manage Events</h1>
          <p className="text-sm text-zinc-600">Create, edit, delete events, and add seat inventory (IST).</p>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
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

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-orange-100 bg-white p-5 shadow-sm sm:p-6"
      >
        <h2 className="mb-4 text-lg font-bold text-zinc-900">
          {editingId === null ? "Create New Event" : "Edit Event"}
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="admin-code" className="mb-1 block text-xs font-medium text-zinc-700">
              Event Code
            </label>
            <input
              id="admin-code"
              type="text"
              required
              value={form.code}
              onChange={handleField("code")}
              placeholder="AMD-GARBA-26"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm uppercase outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>

          <div>
            <label htmlFor="admin-name" className="mb-1 block text-xs font-medium text-zinc-700">
              Event Name
            </label>
            <input
              id="admin-name"
              type="text"
              required
              value={form.name}
              onChange={handleField("name")}
              placeholder="Sabarmati Navratri Night"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>

          <div>
            <label htmlFor="admin-venue" className="mb-1 block text-xs font-medium text-zinc-700">
              Venue
            </label>
            <input
              id="admin-venue"
              type="text"
              required
              value={form.venue}
              onChange={handleField("venue")}
              placeholder="GMDC Ground, Ahmedabad"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>

          <div>
            <label htmlFor="admin-category" className="mb-1 block text-xs font-medium text-zinc-700">
              Category
            </label>
            <select
              id="admin-category"
              value={form.category}
              onChange={handleField("category")}
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-start" className="mb-1 block text-xs font-medium text-zinc-700">
              Start Date &amp; Time (IST)
            </label>
            <input
              id="admin-start"
              type="datetime-local"
              required
              value={form.start_time}
              onChange={handleField("start_time")}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>

          <div>
            <label htmlFor="admin-price" className="mb-1 block text-xs font-medium text-zinc-700">
              Ticket Price (INR)
            </label>
            <input
              id="admin-price"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.ticket_price}
              onChange={handleField("ticket_price")}
              placeholder="799.00"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>

          {editingId === null && (
            <div>
              <label htmlFor="admin-seats" className="mb-1 block text-xs font-medium text-zinc-700">
                Initial Seats
              </label>
              <input
                id="admin-seats"
                type="number"
                min="0"
                step="1"
                required
                value={form.seats_available}
                onChange={handleField("seats_available")}
                placeholder="100"
                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
              />
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-700 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {editingId === null ? "Create Event" : "Save Changes"}
          </button>
          {editingId !== null && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-zinc-600">
          <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
          <span>Loading events...</span>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <div
              key={ev.id}
              data-testid={`admin-event-${ev.id}`}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-orange-100 bg-white p-4 shadow-sm lg:flex-row lg:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-700">
                    {ev.code}
                  </span>
                  <span className="text-xs font-medium capitalize text-zinc-500">{ev.category}</span>
                </div>
                <h3 className="text-base font-bold text-zinc-900">{ev.name}</h3>
                <p className="text-xs text-zinc-600">
                  {ev.venue} • {formatIST(ev.start_time)} • {formatCurrency(ev.ticket_price)} •{" "}
                  <strong>{ev.seats_available} seats</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <label htmlFor={`add-seats-${ev.id}`} className="sr-only">
                    Add seats for {ev.name}
                  </label>
                  <input
                    id={`add-seats-${ev.id}`}
                    type="number"
                    min="1"
                    step="1"
                    value={seatInputs[ev.id] || ""}
                    onChange={(e) =>
                      setSeatInputs((prev) => ({ ...prev, [ev.id]: e.target.value }))
                    }
                    placeholder="+Seats"
                    className="w-24 rounded-xl border border-zinc-300 px-2.5 py-1.5 text-sm outline-none focus:border-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSeats(ev.id)}
                    className="rounded-xl bg-orange-100 px-3 py-1.5 text-sm font-semibold text-orange-800 hover:bg-orange-200"
                  >
                    Add
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => startEdit(ev)}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(ev.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
