import { render, screen, waitFor } from "@testing-library/react";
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

const SAMPLE_EVENTS = [
  {
    id: 1,
    code: "AMD-GARBA-26",
    name: "Sabarmati Navratri Night",
    venue: "GMDC Ground, Ahmedabad",
    category: "concert",
    start_time: "2027-10-15T14:00:00Z", // 7:30 PM IST
    ticket_price: "799.00",
    seats_available: 120,
  },
  {
    id: 2,
    code: "SURAT-TECH-26",
    name: "Gujarat Cloud Summit",
    venue: "SIECC Sarsana, Surat",
    category: "conference",
    start_time: "2027-11-02T04:30:00Z", // 10:00 AM IST
    ticket_price: "1499.00",
    seats_available: 45,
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

describe("Upcoming Events Dashboard and Search Filters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("displays upcoming events with IST time, code, venue, price, and seats", async () => {
    apiClient.get.mockResolvedValueOnce({ data: SAMPLE_EVENTS });

    renderDashboard();

    expect(await screen.findByText("Sabarmati Navratri Night")).toBeInTheDocument();
    expect(screen.getByText("AMD-GARBA-26")).toBeInTheDocument();
    expect(screen.getByText("GMDC Ground, Ahmedabad")).toBeInTheDocument();
    expect(screen.getByText(/₹799\.00/)).toBeInTheDocument();
    expect(screen.getByText(/120 seats/i)).toBeInTheDocument();
    expect(screen.getByText(/15 Oct 2027, 07:30 pm IST/i)).toBeInTheDocument();
  });

  it("shows loading state and handles API error cleanly", async () => {
    apiClient.get.mockRejectedValueOnce(new Error("Network down"));

    renderDashboard();

    expect(await screen.findByRole("alert")).toHaveTextContent(/failed to load upcoming events/i);
  });

  it("searches events with combined filters and resets back to full list", async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockResolvedValueOnce({ data: SAMPLE_EVENTS })
      .mockResolvedValueOnce({ data: [SAMPLE_EVENTS[1]] })
      .mockResolvedValueOnce({ data: SAMPLE_EVENTS });

    renderDashboard();
    expect(await screen.findByText("Sabarmati Navratri Night")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), "Cloud");
    await user.type(screen.getByLabelText(/venue/i), "Surat");
    await user.selectOptions(screen.getByLabelText(/category/i), "conference");
    await user.type(screen.getByLabelText(/min price/i), "500");
    await user.type(screen.getByLabelText(/max price/i), "2000");
    await user.click(screen.getByRole("button", { name: /search/i }));

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith("/api/events/search", {
        params: {
          name: "Cloud",
          venue: "Surat",
          category: "conference",
          min_price: "500",
          max_price: "2000",
        },
      });
    });

    expect(await screen.findByText("Gujarat Cloud Summit")).toBeInTheDocument();
    expect(screen.queryByText("Sabarmati Navratri Night")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /reset/i }));
    expect(await screen.findByText("Sabarmati Navratri Night")).toBeInTheDocument();
  });
});
