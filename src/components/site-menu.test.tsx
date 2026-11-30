import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SiteMenu } from "./site-menu";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

afterEach(() => vi.unstubAllGlobals());

describe("SiteMenu", () => {
  it("toggles the navigation panel from the three-line button", () => {
    const { container } = render(<SiteMenu />);
    const panel = container.querySelector("#site-menu");

    const trigger = screen.getByRole("button", { name: /open menu/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("hidden");

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(panel).not.toHaveAttribute("hidden");
    expect(screen.getByRole("link", { name: "Explore plots" })).toHaveAttribute("href", "/plots");
    expect(screen.getByRole("link", { name: /contact us/i })).toHaveAttribute(
      "href",
      "tel:+919000000000",
    );
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Design foundation" })).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("hidden");
  });

  it("puts sign out at the bottom of the menu with an icon", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ user: { email: "buyer@example.com" } }),
      })),
    );
    const { container } = render(<SiteMenu />);

    fireEvent.click(screen.getByRole("button", { name: /open menu/i }));
    const signOut = await screen.findByRole("button", { name: /sign out/i });
    const panel = container.querySelector("#site-menu");

    expect(panel?.lastElementChild).toContainElement(signOut);
    expect(signOut.querySelector("svg")).toBeInTheDocument();
  });
});
