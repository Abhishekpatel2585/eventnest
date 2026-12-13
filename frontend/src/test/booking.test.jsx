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

const EVENTS = [
  {
    id: 1,
    code: "AMD-GARBA-26",
    name: "Sabarmati Navratri Night",
    venue: "GMDC Ground, Ahmedabad",
    category: "concert",
    start_time: "2027-10-15T14:00:00Z",
    ticket_price: "799.00",
    seats_available: 10,
  },
  {
    id: 2,
    code: "VAD-FEST-26",
    name: "Vadodara Sold Out Show",
    venue: "Laxmi Vilas Grounds, Vadodara",
    category: "concert",
    start_time: "2027-11-10T14:00:00Z",
    ticket_price: "499.00",
    seats_available: 0,
  },
  {
    id: 3,
    code: "RAJ-PAST-24",
    name: "Rajkot Past Match",
    venue: "SCA Stadium, Rajkot",
    category: "sports",
    start_time: "2020-01-10T10:00:00Z",
    ticket_price: "300.00",
    seats_available: 25,
  },
];

function renderDashboard() {
  localStorage.setItem("eventnest_token", "valid-jwt");
  localStorage.setItem(
    "eventnest_user",
    JSON.stringify({ id: 1, username: "abhishek", email: "a@example.com", role: "user" })
  );
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>
  );
}

describe("Event Booking Modal, Live Totals, and Disabled States", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  it("disables booking button for sold-out and already-started events", async () => {
    apiClient.get.mockResolvedValueOnce({ data: EVENTS });

    renderDashboard();
    expect(await screen.findByText("Sabarmati Navratri Night")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /^book$/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /sold out/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /started/i })).toBeDisabled();
  });

  it("opens booking dialog, updates live total with quantity, and submits booking", async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: [EVENTS[0]] });
    apiClient.post.mockResolvedValueOnce({
      data: {
        id: 101,
        event: 1,
        tickets: 3,
        unit_price: "799.00",
        total_price: "2397.00",
        status: "confirmed",
      },
    });

    renderDashboard();
    await user.click(await screen.findByRole("button", { name: /^book$/i }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getAllByText(/₹799\.00/).length).toBeGreaterThanOrEqual(1);

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "3");

    expect(screen.getByTestId("live-total")).toHaveTextContent("₹2397.00");

    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/api/events/1/book", { tickets: 3 });
    });

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/7 seats available/i)).toBeInTheDocument();
  });

  it("displays API error cleanly when booking fails", async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: [EVENTS[0]] });
    apiClient.post.mockRejectedValueOnce({
      response: { data: { detail: "Not enough seats available." } },
    });

    renderDashboard();
    await user.click(await screen.findByRole("button", { name: /^book$/i }));
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/not enough seats available/i);
    expect(screen.getByText(/10 seats available/i)).toBeInTheDocument();
  });
});
