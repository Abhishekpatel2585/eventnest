import { useEffect, useState } from "react";
import apiClient from "../api/client";

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    apiClient.get("/api/bookings/me").then((res) => setBookings(res.data || [])).catch(() => {});
  }, []);

  return (
    <section>
      <h1 className="text-2xl font-bold text-zinc-900">My Bookings</h1>
      <p className="mt-1 text-sm text-zinc-600">{bookings.length} bookings</p>
    </section>
  );
}
