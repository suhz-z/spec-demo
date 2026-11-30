"use client";

import Link from "next/link";
import { useCallback, useRef, useState, type CSSProperties } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { AssetSitePlan, type SitePlot } from "@/components/inventory/asset-site-plan";

import { FlowPageHead } from "./flow-chrome";
import {
  FLOW_STEPS,
  SITE,
  flowCrumbs,
  getPlot,
  getShowcasePricing,
  plotPrimaryAction,
  type Plot,
} from "./flow-data";
import { FlowPlanStage, FlowShell } from "./flow-shell";

function PanelDetails({ plot }: { plot: Plot }) {
  const next = plotPrimaryAction(plot);
  const pricing = getShowcasePricing();
  return (
    <div className="panel-detail target-panel">
      <div className="villa-title">
        <h2>{plot.name}</h2>
      </div>
      <span className="status available">
        <i className="status-dot" aria-hidden="true" />
        Available
      </span>
      <div className="details">
        <div className="detail-row">
          <span>Area</span>
          <b>{pricing.areaLabel}</b>
        </div>
        <div className="detail-row">
          <span>Rate</span>
          <b>{pricing.rateLabel}</b>
        </div>
        <div className="detail-row">
          <span>Total value</span>
          <b>{pricing.totalLabel}</b>
        </div>
      </div>
      <Button asChild className="sg-cta panel-cta">
        <Link href={next.href}>
          <span>{next.label}</span>
          <span aria-hidden="true">→</span>
        </Link>
      </Button>
    </div>
  );
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const INITIAL_ZOOM = 2;
const ZOOM_STEP = 0.25;

export function PlotPicker() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadedCount, setLoadedCount] = useState<number | null>(null);
  const [zoomScale, setZoomScale] = useState(INITIAL_ZOOM);
  const viewportRef = useRef<HTMLDivElement>(null);

  const selected = getPlot(selectedId);

  const changeZoom = (delta: number) => {
    setZoomScale((scale) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale + delta)));
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === viewportRef.current) {
        await document.exitFullscreen();
      } else {
        await viewportRef.current?.requestFullscreen();
      }
    } catch {
      // Fullscreen is optional; the in-card zoom and scrolling still work.
    }
  };

  const handleSelect = useCallback((plot: SitePlot) => {
    setSelectedId(plot.id);
  }, []);

  const handlePlots = useCallback((plots: SitePlot[]) => {
    setLoadedCount(plots.length);
  }, []);

  return (
    <FlowShell step={FLOW_STEPS.plots} crumbs={flowCrumbs("", undefined)}>
      <FlowPageHead backHref="/" backLabel="Back to home" title="Select a plot" />

      <div className={`flow-plan-layout${selected ? " flow-plan-layout--selected" : ""}`}>
        <div className="flow-plan-main">
          <div className="flow-plan-toolbar">
            <span className="flow-plan-summary">
              {loadedCount === null ? "Loading survey plan…" : `${loadedCount} plots`}
            </span>
          </div>
          <FlowPlanStage>
            <div className="flow-plan-viewport" ref={viewportRef} tabIndex={0}>
              <div
                className="flow-plan-zoom-content"
                style={{ "--plan-zoom": zoomScale } as CSSProperties}
              >
                <AssetSitePlan
                  selectedPlotId={selected?.id}
                  onSelect={handleSelect}
                  onPreview={() => {}}
                  onPlots={handlePlots}
                />
              </div>
            </div>
            <div className="plot-summary-zoom flow-plan-zoom" aria-label="Map zoom controls">
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoomScale <= MIN_ZOOM}
                onClick={() => changeZoom(-ZOOM_STEP)}
              >
                −
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoomScale >= MAX_ZOOM}
                onClick={() => changeZoom(ZOOM_STEP)}
              >
                +
              </button>
              <button
                type="button"
                aria-label="View map fullscreen"
                title="View fullscreen"
                onClick={() => void toggleFullscreen()}
              >
                ⛶
              </button>
            </div>
          </FlowPlanStage>
          <div className="flow-plan-note">
            <span>Source: {SITE.sourceLabel} · not to scale</span>
          </div>
        </div>

        {selected ? (
          <Card className="flow-side-panel" aria-live="polite">
            <PanelDetails plot={selected} />
          </Card>
        ) : null}
      </div>
    </FlowShell>
  );
}
