import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getPlot, type Plot } from "./flow-data";
import { SummaryPage } from "./summary-page";

const plot3: Plot = (() => {
  const found = getPlot("3");
  if (!found) throw new Error("Plot 3 is missing from the source plan");
  return found;
})();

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

function renderSummary() {
  const view = render(<SummaryPage plot={plot3} />);
  const map = view.container.querySelector<HTMLElement>(".flow-summary-plan");
  if (!map) throw new Error("summary map is missing");
  return { ...view, map };
}

describe("SummaryPage", () => {
  it("highlights the chosen plot on the source site plan", async () => {
    const { container } = renderSummary();

    expect(screen.getByRole("heading", { level: 1, name: "Plot 3" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Plot 3" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Plot 3" })).toBeInTheDocument();
    expect(screen.getByText("₹48,30,000")).toBeInTheDocument();
    expect(screen.getByText("₹50,71,500")).toBeInTheDocument();
    expect(container.querySelectorAll(".price-fact")).toHaveLength(3);
    expect(screen.queryByText("SELECTED PLOT · SITE PLAN")).not.toBeInTheDocument();
    expect(screen.queryByText("Check the facts before continuing")).not.toBeInTheDocument();
    expect(screen.queryByText(/source drawing/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /proceed to booking/i })).toHaveAttribute(
      "href",
      "/plots/3/details",
    );
    expect(screen.getByRole("link", { name: /back to site plan/i })).toHaveAttribute(
      "href",
      "/plots",
    );

    await waitFor(() => {
      expect(container.querySelector('[data-plot="3"]')).toHaveClass("selected");
    });
    expect(container.querySelectorAll("[data-plot].selected")).toHaveLength(1);
    expect(
      screen.getByRole("img", { name: /site plan with Plot 3 highlighted/i }),
    ).toBeInTheDocument();
  });

  it("opens the whole site plan at an increased zoom, without centering on the chosen plot", async () => {
    const { container } = renderSummary();

    await waitFor(() => {
      const plan = container.querySelector(".sg-demo-plan > svg");
      expect(plan).toHaveAttribute("viewBox", "100 215 370 430");
      expect(plan).toHaveAttribute("preserveAspectRatio", "xMidYMin meet");
      expect(container.querySelector<HTMLElement>(".sg-demo-plan")).toHaveStyle({
        "--plan-zoom": "1.7",
      });
    });
  });

  it("offers zoom, vertical pan and fullscreen controls", () => {
    renderSummary();

    expect(screen.getByRole("button", { name: "Zoom out" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pan up" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pan down" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View map fullscreen" })).toBeInTheDocument();
  });

  it("zooms out with the minimize button", () => {
    const { container } = renderSummary();
    const plan = container.querySelector<HTMLElement>(".sg-demo-plan");
    if (!plan) throw new Error("site plan is missing");

    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(Number(plan.style.getPropertyValue("--plan-zoom"))).toBeCloseTo(1.6, 2);
  });

  it("pans with the buttons and with vertical drags only", () => {
    const { map } = renderSummary();

    fireEvent.click(screen.getByRole("button", { name: "Pan up" }));
    expect(map.style.getPropertyValue("--plan-pan-y")).toBe("-40px");
    fireEvent.click(screen.getByRole("button", { name: "Pan down" }));
    expect(map.style.getPropertyValue("--plan-pan-y")).toBe("0px");

    fireEvent.pointerDown(map, { button: 0, pointerId: 1, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(map, { pointerId: 1, clientX: 300, clientY: 260 });
    fireEvent.pointerUp(map, { pointerId: 1, clientX: 300, clientY: 260 });

    expect(map.style.getPropertyValue("--plan-pan-y")).toBe("60px");
    expect(map.style.getPropertyValue("--plan-pan-x")).toBe("");
  });

  it("keeps wheel zoom two-way", () => {
    const { container, map } = renderSummary();
    const plan = container.querySelector<HTMLElement>(".sg-demo-plan");
    if (!plan) throw new Error("site plan is missing");

    fireEvent.wheel(map, { deltaY: 120 });
    expect(Number(plan.style.getPropertyValue("--plan-zoom"))).toBeCloseTo(1.6, 2);
    fireEvent.wheel(map, { deltaY: -120 });
    expect(Number(plan.style.getPropertyValue("--plan-zoom"))).toBeCloseTo(1.7, 2);
  });
});
