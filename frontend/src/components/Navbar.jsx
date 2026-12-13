import { Calendar, LogOut, ShieldCheck, Ticket } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? "bg-orange-600 text-white shadow-sm"
        : "text-zinc-700 hover:bg-orange-50 hover:text-orange-700"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-orange-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-zinc-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
            <Ticket className="h-5 w-5" />
          </span>
          <span>
            Event<span className="text-orange-600">Nest</span>
          </span>
        </Link>

        {isAuthenticated ? (
          <nav className="flex flex-wrap items-center gap-2" aria-label="Main navigation">
            <NavLink to="/" end className={navLinkClass}>
              <Calendar className="h-4 w-4" />
              Events
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              <Ticket className="h-4 w-4" />
              My Bookings
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                <ShieldCheck className="h-4 w-4" />
                Admin
              </NavLink>
            )}
            <span className="hidden rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-800 sm:inline-flex">
              {user.username} ({user.role})
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </nav>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-orange-50 hover:text-orange-700"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-orange-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-orange-700"
            >
              Register
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
