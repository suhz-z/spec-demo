import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FlowProvider } from "./flow-provider";
import { PlotPicker } from "./plot-picker";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  window.scrollTo = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      text: async () =>
        readFileSync(resolve(process.cwd(), "public/moolaparambu-site-plan.svg"), "utf8"),
    })),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("PlotPicker", () => {
  it("uses real site-plan data and continues from a plot to its summary", async () => {
    render(
      <FlowProvider>
        <PlotPicker />
      </FlowProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: /select a plot/i })).toBeInTheDocument();
    expect(await screen.findByText("6 plots")).toBeInTheDocument();

    const plotThree = await screen.findByRole("button", { name: /Plot 3, 16.10 cent/i });
    fireEvent.click(plotThree);

    expect(screen.getByRole("heading", { level: 2, name: "Plot 3" })).toBeInTheDocument();
    expect(screen.getByText("11.50 cents")).toBeInTheDocument();
    expect(screen.getByText("₹6,50,000")).toBeInTheDocument();
    expect(screen.getByText("₹74,75,000")).toBeInTheDocument();
    expect(screen.queryByText(/view floor plan/i)).not.toBeInTheDocument();

    const action = screen.getByRole("link", { name: /view summary/i });
    expect(action).toHaveAttribute("href", "/plots/3/summary");
  });

  it("zooms with the mouse wheel and offers the summary map controls", () => {
    const { container } = render(
      <FlowProvider>
        <PlotPicker />
      </FlowProvider>,
    );
    const viewport = container.querySelector<HTMLElement>(".flow-plan-viewport");
    const zoomContent = container.querySelector<HTMLElement>(".flow-plan-zoom-content");
    if (!viewport || !zoomContent) throw new Error("plot map is missing");
    viewport.scrollBy = vi.fn();

    expect(screen.getByRole("button", { name: "Pan up" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pan down" })).toBeInTheDocument();

    fireEvent.wheel(viewport, { deltaY: -120 });
    expect(Number(zoomContent.style.getPropertyValue("--plan-zoom"))).toBeCloseTo(1.25, 2);
    fireEvent.wheel(viewport, { deltaY: 120 });
    expect(Number(zoomContent.style.getPropertyValue("--plan-zoom"))).toBeCloseTo(1, 2);

    fireEvent.click(screen.getByRole("button", { name: "Pan up" }));
    expect(viewport.scrollBy).toHaveBeenCalledWith({ top: -40, behavior: "smooth" });
    fireEvent.click(screen.getByRole("button", { name: "Pan down" }));
    expect(viewport.scrollBy).toHaveBeenCalledWith({ top: 40, behavior: "smooth" });
  });

  it("pans the map with click-and-hold drag", async () => {
    const { container } = render(
      <FlowProvider>
        <PlotPicker />
      </FlowProvider>,
    );
    const viewport = container.querySelector<HTMLElement>(".flow-plan-viewport");
    if (!viewport) throw new Error("plot map is missing");
    viewport.scrollTop = 0;

    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 100, clientY: 140 });
    fireEvent.pointerUp(viewport, { pointerId: 1, clientX: 100, clientY: 140 });

    expect(viewport.scrollTop).toBe(60);
  });

  it("keeps plot details hidden until a plot is selected", async () => {
    render(
      <FlowProvider>
        <PlotPicker />
      </FlowProvider>,
    );

    const plotFive = await screen.findByRole("button", { name: /Plot 5, 16.10 cent/i });
    fireEvent.pointerOver(plotFive);

    expect(screen.getByText("Plot details")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Select a plot" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Plot 5" })).not.toBeInTheDocument();
  });
});
