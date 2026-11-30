"use client";

import { AssetSitePlan } from "@/components/inventory/asset-site-plan";
import type { SitePlot } from "@/components/inventory/asset-site-plan";

const ignore = () => {};

/**
 * Site-plan figure for the summary screen. The whole plan fits the viewport on
 * load with the selected parcel highlighted; visitors zoom in with the map
 * controls and then pan vertically to see the rest of it.
 */
export function PlotLocationPlan({
  plotId,
  zoomScale,
  onSelect,
}: {
  plotId: string;
  zoomScale: number;
  onSelect: (plot: SitePlot) => void;
}) {
  return (
    <AssetSitePlan
      fitContainer
      selectedPlotId={plotId}
      zoomScale={zoomScale}
      label={`Moolaparambu site plan with Plot ${plotId} highlighted`}
      onSelect={onSelect}
      onPreview={ignore}
      onPlots={ignore}
    />
  );
}
