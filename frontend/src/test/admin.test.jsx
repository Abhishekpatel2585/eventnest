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

const SAMPLE_EVENT = {
  id: 1,
  code: "AMD-GARBA-26",
  name: "Sabarmati Navratri Night",
  venue: "GMDC Ground, Ahmedabad",
  category: "concert",
  start_time: "2027-10-15T14:00:00Z",
  ticket_price: "799.00",
  seats_available: 120,
};

function renderWithUser(role = "admin", route = "/admin") {
  localStorage.setItem("eventnest_token", "jwt-token");
  localStorage.setItem(
    "eventnest_user",
    JSON.stringify({ id: 1, username: role === "admin" ? "admin_user" : "normal_user", email: "u@example.com", role })
  );
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>
  );
}

describe("Admin Events Management UI", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  it("blocks non-admin users from /admin and hides Admin navigation link", async () => {
    apiClient.get.mockResolvedValueOnce({ data: [] });
    renderWithUser("user", "/admin");

    expect(await screen.findByRole("heading", { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^admin$/i })).not.toBeInTheDocument();
  });

  it("allows admin to create an event", async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: [] });
    apiClient.post.mockResolvedValueOnce({
      data: {
        id: 2,
        code: "VAD-THEATRE-26",
        name: "Vadodara Drama Gala",
        venue: "Tagore Hall, Vadodara",
        category: "theatre",
        start_time: "2027-12-01T13:30:00Z",
        ticket_price: "600.00",
        seats_available: 80,
      },
    });

    renderWithUser("admin", "/admin");
    expect(await screen.findByRole("heading", { name: /manage events/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), "vad-theatre-26");
    await user.type(screen.getByLabelText(/event name/i), "Vadodara Drama Gala");
    await user.type(screen.getByLabelText(/venue/i), "Tagore Hall, Vadodara");
    await user.selectOptions(screen.getByLabelText(/category/i), "theatre");
    await user.type(screen.getByLabelText(/start date & time/i), "2027-12-01T19:00");
    await user.type(screen.getByLabelText(/ticket price/i), "600");
    await user.type(screen.getByLabelText(/initial seats/i), "80");
    await user.click(screen.getByRole("button", { name: /create event/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        "/api/events",
        expect.objectContaining({
          code: "VAD-THEATRE-26",
          name: "Vadodara Drama Gala",
          venue: "Tagore Hall, Vadodara",
          category: "theatre",
          seats_available: 80,
        })
      );
    });
    expect(await screen.findByText("Vadodara Drama Gala")).toBeInTheDocument();
  });

  it("allows admin to edit an event, add seats, and handle 409 delete conflict", async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: [SAMPLE_EVENT] });
    apiClient.put.mockResolvedValueOnce({
      data: { ...SAMPLE_EVENT, name: "Sabarmati Mega Garba" },
    });
    apiClient.post.mockResolvedValueOnce({
      data: { ...SAMPLE_EVENT, name: "Sabarmati Mega Garba", seats_available: 170 },
    });
    apiClient.delete.mockRejectedValueOnce({
      response: { status: 409, data: { detail: "Cannot delete event with existing bookings." } },
    });

    renderWithUser("admin", "/admin");
    const row = await screen.findByTestId("admin-event-1");

    await user.click(within(row).getByRole("button", { name: /edit/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Sabarmati Mega Garba");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(apiClient.put).toHaveBeenCalledWith(
        "/api/events/1",
        expect.objectContaining({ name: "Sabarmati Mega Garba" })
      );
    });
    expect(await screen.findByText("Sabarmati Mega Garba")).toBeInTheDocument();

    const seatsInput = within(screen.getByTestId("admin-event-1")).getByLabelText(/add seats/i);
    await user.type(seatsInput, "50");
    await user.click(within(screen.getByTestId("admin-event-1")).getByRole("button", { name: /^add$/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/api/events/1/add-seats", { seats: 50 });
    });
    expect(await screen.findByText(/170 seats/i)).toBeInTheDocument();

    await user.click(within(screen.getByTestId("admin-event-1")).getByRole("button", { name: /delete/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot delete event with existing bookings/i);
  });
});
