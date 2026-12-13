import { RotateCcw, Search } from "lucide-react";

const CATEGORIES = ["concert", "conference", "sports", "theatre"];

export default function EventFilters({ filters, onChange, onSearch, onReset, loading }) {
  const handleField = (field) => (e) => {
    onChange({ ...filters, [field]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-orange-100 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-name" className="mb-1 block text-xs font-medium text-zinc-600">
            Event Name
          </label>
          <input
            id="filter-name"
            type="text"
            value={filters.name}
            onChange={handleField("name")}
            placeholder="Navratri, Summit..."
            className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
          />
        </div>

        <div>
          <label htmlFor="filter-venue" className="mb-1 block text-xs font-medium text-zinc-600">
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={filters.venue}
            onChange={handleField("venue")}
            placeholder="Ahmedabad, Surat..."
            className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
          />
        </div>

        <div>
          <label htmlFor="filter-category" className="mb-1 block text-xs font-medium text-zinc-600">
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={handleField("category")}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-min-price" className="mb-1 block text-xs font-medium text-zinc-600">
              Min Price
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              value={filters.min_price}
              onChange={handleField("min_price")}
              placeholder="0"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="mb-1 block text-xs font-medium text-zinc-600">
              Max Price
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              value={filters.max_price}
              onChange={handleField("max_price")}
              placeholder="5000"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-start-date" className="mb-1 block text-xs font-medium text-zinc-600">
            From Date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={filters.start_date}
            onChange={handleField("start_date")}
            className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
          />
        </div>

        <div>
          <label htmlFor="filter-end-date" className="mb-1 block text-xs font-medium text-zinc-600">
            To Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={filters.end_date}
            onChange={handleField("end_date")}
            className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            Search
          </button>
          <button
            type="button"
            onClick={onReset}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-orange-50 hover:text-orange-700 disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        </div>
      </div>
    </form>
  );
}
