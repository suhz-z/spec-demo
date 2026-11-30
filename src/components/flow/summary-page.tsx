"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { SitePlot } from "@/components/inventory/asset-site-plan";

import { FlowPageHead } from "./flow-chrome";
import {
  FLOW_STEPS,
  SITE,
  flowCrumbs,
  formatRupees,
  formatSqFt,
  getDemoPlotPricing,
  getPlot,
  type Plot,
} from "./flow-data";
import { FlowShell } from "./flow-shell";
import { PlotLocationPlan } from "./plot-location-plan";

function splitValue(label: string): [string, string] {
  const separator = label.indexOf(" ");
  return separator === -1 ? [label, ""] : [label.slice(0, separator), label.slice(separator + 1)];
}

const MIN_ZOOM = 0.8;
const INITIAL_ZOOM = 1.7;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.1;
const PAN_STEP = 40;

export function SummaryPage({ plot }: { plot: Plot }) {
  const [selectedId, setSelectedId] = useState(plot.id);
  const [zoomScale, setZoomScale] = useState(INITIAL_ZOOM);
  const [panY, setPanY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startPanY: number;
  } | null>(null);
  const didDragRef = useRef(false);
  const selectedPlot = getPlot(selectedId) ?? plot;
  const pricing = getDemoPlotPricing(selectedPlot.id);
  const [areaValue, areaUnit] = splitValue(selectedPlot.area);
  const [sqFtValue, sqFtUnit] = splitValue(formatSqFt(selectedPlot.areaSqFt));
  const [roadValue] = splitValue(SITE.roadAreaLabel);

  const selectPlot = (selected: SitePlot) => setSelectedId(selected.id);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === mapRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    // A native listener is needed because React's wheel listener is passive,
    // so preventDefault there cannot stop the surrounding grid from scrolling.
    // Wheel zoom stays two-way; the on-screen controls only zoom in.
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const zoomDelta = event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
      setZoomScale((scale) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale + zoomDelta)));
    };
    map.addEventListener("wheel", handleWheel, { passive: false });
    return () => map.removeEventListener("wheel", handleWheel);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === mapRef.current) {
        await document.exitFullscreen();
      } else {
        await mapRef.current?.requestFullscreen();
      }
    } catch {
      setIsFullscreen(false);
    }
  };

  const handlePanStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as Element).closest(".plot-summary-zoom")) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startPanY: panY,
    };
    didDragRef.current = false;
    setIsDragging(true);
    const target = event.target as Element & {
      setPointerCapture?: (pointerId: number) => void;
    };
    target.setPointerCapture?.(event.pointerId);
  };

  const handlePanMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaY = event.clientY - drag.startY;
    if (Math.abs(deltaY) > 4) didDragRef.current = true;
    if (didDragRef.current) {
      setPanY(drag.startPanY + deltaY);
      event.preventDefault();
    }
  };

  const handlePanEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
  };

  return (
    <FlowShell step={FLOW_STEPS.summary} crumbs={flowCrumbs("summary", selectedPlot.id)}>
      <FlowPageHead
        backHref={selectedPlot.hasFloorPlan ? `/plots/${selectedPlot.id}/floor-plan` : "/plots"}
        backLabel={selectedPlot.hasFloorPlan ? "Back to floor plan" : "Back to site plan"}
        title={selectedPlot.name}
      />

      <div className="flow-summary-grid">
        <Card className="flow-summary-card" aria-label="Selected plot details">
          <div className="flow-plan-toolbar">
            <span className="flow-plan-summary">{`Plot ${selectedPlot.id} · site plan`}</span>
          </div>
          <div
            ref={mapRef}
            className={`flow-summary-plan${isDragging ? " flow-summary-plan--dragging" : ""}`}
            style={{ "--plan-pan-y": `${panY}px` } as CSSProperties}
            onPointerDown={handlePanStart}
            onPointerMove={handlePanMove}
            onPointerUp={handlePanEnd}
            onPointerCancel={handlePanEnd}
            onClickCapture={(event) => {
              if (!didDragRef.current) return;
              event.preventDefault();
              event.stopPropagation();
              didDragRef.current = false;
            }}
          >
            <PlotLocationPlan
              plotId={selectedPlot.id}
              zoomScale={zoomScale}
              onSelect={selectPlot}
            />
            <div className="plot-summary-zoom" aria-label="Map controls">
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoomScale <= MIN_ZOOM}
                onClick={() => setZoomScale((scale) => Math.max(MIN_ZOOM, scale - ZOOM_STEP))}
              >
                −
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoomScale >= MAX_ZOOM}
                onClick={() => setZoomScale((scale) => Math.min(MAX_ZOOM, scale + ZOOM_STEP))}
              >
                +
              </button>
              <button
                type="button"
                aria-label="Pan up"
                onClick={() => setPanY((y) => y - PAN_STEP)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="Pan down"
                onClick={() => setPanY((y) => y + PAN_STEP)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={isFullscreen ? "Exit fullscreen map" : "View map fullscreen"}
                title={isFullscreen ? "Exit fullscreen" : "View fullscreen"}
                onClick={() => void toggleFullscreen()}
              >
                {isFullscreen ? "⤢" : "⛶"}
              </button>
            </div>
          </div>
        </Card>

        <Card className="flow-payment-card" role="region" aria-labelledby="summary-plot-title">
          <div className="price-intro">
            <div className="price-title-row">
              <h2 id="summary-plot-title" className="price-title">
                {selectedPlot.name}
              </h2>
              <strong>{formatRupees(pricing.propertyPrice)}</strong>
            </div>
          </div>
          <div className="price-facts">
            <div className="price-fact">
              <b>{areaValue}</b>
              <span>{areaUnit}</span>
            </div>
            <div className="price-fact">
              <b>{sqFtValue}</b>
              <span>{sqFtUnit}</span>
            </div>
            <div className="price-fact">
              <b>{roadValue}</b>
              <span>cent site-wide</span>
            </div>
          </div>
          <div className="price-breakdown">
            <div className="detail-row">
              <span>Booking advance</span>
              <b>{formatRupees(pricing.bookingAdvance)}</b>
            </div>
            <div className="detail-row">
              <span>Taxes &amp; charges</span>
              <b>{formatRupees(pricing.taxesAndCharges)}</b>
            </div>
            <div className="detail-row">
              <span>Remaining balance</span>
              <b>{formatRupees(pricing.remainingBalance)}</b>
            </div>
          </div>
          <div className="pay-total">
            <span>Final payable amount</span>
            <b>{formatRupees(pricing.totalPayable)}</b>
          </div>
          <Button asChild className="sg-cta booking-primary">
            <Link href={`/plots/${selectedPlot.id}/details`}>
              Proceed to booking <span aria-hidden="true">↗</span>
            </Link>
          </Button>
        </Card>
      </div>
    </FlowShell>
  );
}
