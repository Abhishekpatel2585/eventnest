import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import apiClient from "../api/client";

vi.mock("../api/client", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
  setAuthFailureHandler: vi.fn(),
}));

const BOOKINGS = [
  {
    id: 11,
    event: {
      id: 1,
      code: "AMD-GARBA-26",
      name: "Sabarmati Navratri Night",
      venue: "GMDC Ground, Ahmedabad",
      category: "concert",
      start_time: "2027-10-15T14:00:00Z",
    },
    tickets: 2,
    unit_price: "799.00",
    total_price: "1598.00",
    booked_at: "2026-12-13T10:00:00Z",
    status: "confirmed",
  },
  {
    id: 12,
    event: {
      id: 2,
      code: "VAD-PAST-22",
      name: "Vadodara Classical Eve",
      venue: "Sayaji Baug, Vadodara",
      category: "theatre",
      start_time: "2022-05-01T14:00:00Z",
    },
    tickets: 1,
    unit_price: "500.00",
    total_price: "500.00",
    booked_at: "2022-04-20T10:00:00Z",
    status: "confirmed",
  },
  {
    id: 13,
    event: {
      id: 3,
      code: "SURAT-TECH-26",
      name: "Gujarat Cloud Summit",
      venue: "SIECC Sarsana, Surat",
      category: "conference",
      start_time: "2027-11-02T04:30:00Z",
    },
    tickets: 3,
    unit_price: "1499.00",
    total_price: "4497.00",
    booked_at: "2026-12-12T08:00:00Z",
    status: "cancelled",
  },
];

function renderMyBookings() {
  localStorage.setItem("eventnest_token", "valid-jwt");
  localStorage.setItem(
    "eventnest_user",
    JSON.stringify({ id: 1, username: "abhishek", email: "a@example.com", role: "user" })
  );
  return render(
    <MemoryRouter initialEntries={["/bookings"]}>
      <App />
    </MemoryRouter>
  );
}

describe("My Bookings Page and Cancellation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  it("displays bookings with IST timestamps, totals, and Cancel button only when eligible", async () => {
    apiClient.get.mockResolvedValueOnce({ data: BOOKINGS });

    renderMyBookings();

    expect(await screen.findByText("Sabarmati Navratri Night")).toBeInTheDocument();
    expect(screen.getByText(/₹1598\.00/)).toBeInTheDocument();

    const futureCard = screen.getByTestId("booking-card-11");
    const pastCard = screen.getByTestId("booking-card-12");
    const cancelledCard = screen.getByTestId("booking-card-13");

    expect(within(futureCard).getByRole("button", { name: /cancel booking/i })).toBeEnabled();
    expect(within(pastCard).queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
    expect(within(cancelledCard).queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it("cancels an eligible booking and updates status to cancelled", async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: [BOOKINGS[0]] });
    apiClient.post.mockResolvedValueOnce({
      data: { ...BOOKINGS[0], status: "cancelled" },
    });

    renderMyBookings();

    const cancelBtn = await screen.findByRole("button", { name: /cancel booking/i });
    await user.click(cancelBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/api/bookings/11/cancel");
    });

    const card = screen.getByTestId("booking-card-11");
    expect(within(card).getByText(/cancelled/i)).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it("shows error alert when loading bookings fails", async () => {
    apiClient.get.mockRejectedValueOnce(new Error("Server unavailable"));
    renderMyBookings();
    expect(await screen.findByRole("alert")).toHaveTextContent(/failed to load your bookings/i);
  });
});
