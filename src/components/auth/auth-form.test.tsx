import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { navigateTo } from "@/lib/navigation";

import { AuthForm } from "./auth-form";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/navigation", () => ({ navigateTo: vi.fn() }));

const navigateMock = vi.mocked(navigateTo);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AuthForm inline validation", () => {
  it("shows and clears an email error while typing", () => {
    render(<AuthForm mode="signin" next="/" />);
    const email = screen.getByLabelText(/email address/i);

    fireEvent.change(email, { target: { value: "not-an-email" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
    expect(email).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(email, { target: { value: "buyer@example.com" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(email).not.toHaveAttribute("aria-invalid");
  });

  it("shows a password length error while signing up and clears it when fixed", () => {
    render(<AuthForm mode="signup" next="/" />);
    const password = screen.getByLabelText(/password/i);

    fireEvent.change(password, { target: { value: "short" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Use at least 10 characters.");

    fireEvent.change(password, { target: { value: "long-enough-password" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not submit invalid values", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<AuthForm mode="signin" next="/" />);

    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert").map((node) => node.textContent)).toEqual([
      "Enter your email address.",
      "Enter your password.",
    ]);
  });

  it("does a full navigation to the requested page after a successful sign-in", async () => {
    navigateMock.mockClear();
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ user: { email: "buyer@example.com" } }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AuthForm mode="signin" next="/plots/3/details" />);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "buyer@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "longpassword123" } });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith("/plots/3/details");
    });
  });

  it("maps invalid credentials to the password field", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: false,
      json: async () => ({ error: "invalid_credentials" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AuthForm mode="signin" next="/" />);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "buyer@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "wrongpassword" } });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("That email and password do not match.");
    });
    expect(screen.getByLabelText(/password/i)).toHaveAttribute("aria-invalid", "true");
  });

  it("maps a taken email to the email field", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: false,
      json: async () => ({ error: "email_taken" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AuthForm mode="signup" next="/" />);

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Asha Buyer" } });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "taken@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "longpassword123" } });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("An account already exists");
    });
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute("aria-invalid", "true");
  });
});
