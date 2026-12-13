import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import apiClient from "../api/client";

vi.mock("../api/client", () => {
  const mockClient = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  };
  return {
    default: mockClient,
    setAuthFailureHandler: vi.fn(),
  };
});

function renderAt(route = "/") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>
  );
}

describe("Authentication, routing, refresh, expiry, and logout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("redirects unauthenticated deep links to /login", async () => {
    renderAt("/bookings");
    expect(await screen.findByRole("heading", { name: /sign in/i })).toBeInTheDocument();
  });

  it("logs in a user, persists session, and navigates to dashboard", async () => {
    const user = userEvent.setup();
    apiClient.post.mockResolvedValueOnce({
      data: {
        access: "jwt-access-token",
        refresh: "jwt-refresh-token",
        user: { id: 1, username: "abhishek", email: "a@example.com", role: "user" },
      },
    });
    apiClient.get.mockResolvedValueOnce({ data: [] });

    renderAt("/login");
    await user.type(screen.getByLabelText(/username/i), "abhishek");
    await user.type(screen.getByLabelText(/password/i), "Pass12345!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/api/auth/login", {
        username: "abhishek",
        password: "Pass12345!",
      });
    });

    expect(localStorage.getItem("eventnest_token")).toBe("jwt-access-token");
    expect(await screen.findByRole("heading", { name: /upcoming events/i })).toBeInTheDocument();
  });

  it("registers a new user and logs them into the dashboard", async () => {
    const user = userEvent.setup();
    apiClient.post.mockResolvedValueOnce({
      data: {
        access: "new-access",
        refresh: "new-refresh",
        user: { id: 2, username: "meera", email: "meera@example.com", role: "user" },
      },
    });
    apiClient.get.mockResolvedValueOnce({ data: [] });

    renderAt("/register");
    await user.type(screen.getByLabelText(/username/i), "meera");
    await user.type(screen.getByLabelText(/email/i), "meera@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "StrongPass123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/api/auth/register", {
        username: "meera",
        email: "meera@example.com",
        password: "StrongPass123!",
      });
    });
    expect(await screen.findByRole("heading", { name: /upcoming events/i })).toBeInTheDocument();
  });

  it("restores authenticated session across refresh on deep link and logs out cleanly", async () => {
    const user = userEvent.setup();
    localStorage.setItem("eventnest_token", "saved-jwt");
    localStorage.setItem(
      "eventnest_user",
      JSON.stringify({ id: 1, username: "abhishek", email: "a@example.com", role: "user" })
    );
    apiClient.get.mockResolvedValueOnce({ data: [] });

    renderAt("/bookings");
    expect(await screen.findByRole("heading", { name: /my bookings/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /logout/i }));
    expect(localStorage.getItem("eventnest_token")).toBeNull();
    expect(await screen.findByRole("heading", { name: /sign in/i })).toBeInTheDocument();
  });

  it("clears session and redirects to /login when token expires (401)", async () => {
    localStorage.setItem("eventnest_token", "expired-jwt");
    localStorage.setItem(
      "eventnest_user",
      JSON.stringify({ id: 1, username: "abhishek", email: "a@example.com", role: "user" })
    );
    const { setAuthFailureHandler } = await import("../api/client");
    apiClient.get.mockResolvedValueOnce({ data: [] });

    renderAt("/");
    expect(await screen.findByRole("heading", { name: /upcoming events/i })).toBeInTheDocument();

    const handler = setAuthFailureHandler.mock.calls.at(-1)[0];
    act(() => {
      handler();
    });

    expect(await screen.findByRole("heading", { name: /sign in/i })).toBeInTheDocument();
    expect(localStorage.getItem("eventnest_token")).toBeNull();
  });
});
