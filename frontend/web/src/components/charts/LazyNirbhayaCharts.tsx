import React, { Suspense } from 'react';
import { ChunkErrorBoundary, WidgetLoadingFallback } from '@/components/ui/AsyncBoundaries';
import type { RouteRadarDimension } from '@/components/charts/NirbhayaCharts';

const RouteComparisonRadarLazy = React.lazy(() =>
  import('@/components/charts/NirbhayaCharts').then((m) => ({ default: m.RouteComparisonRadar }))
);
const CaseLifecycleFunnelLazy = React.lazy(() =>
  import('@/components/charts/NirbhayaCharts').then((m) => ({ default: m.CaseLifecycleFunnel }))
);
const CivicActivityAreaChartLazy = React.lazy(() =>
  import('@/components/charts/NirbhayaCharts').then((m) => ({ default: m.CivicActivityAreaChart }))
);
const JourneyTimelineLineChartLazy = React.lazy(() =>
  import('@/components/charts/NirbhayaCharts').then((m) => ({ default: m.JourneyTimelineLineChart }))
);
const ContributionHeatmapLazy = React.lazy(() =>
  import('@/components/charts/NirbhayaCharts').then((m) => ({ default: m.ContributionHeatmap }))
);
const StatusDonutChartLazy = React.lazy(() =>
  import('@/components/charts/NirbhayaCharts').then((m) => ({ default: m.StatusDonutChart }))
);
const WardStackedBarChartLazy = React.lazy(() =>
  import('@/components/charts/NirbhayaCharts').then((m) => ({ default: m.WardStackedBarChart }))
);

export function RouteComparisonRadar(props: {
  data?: RouteRadarDimension[];
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  return (
    <ChunkErrorBoundary label="Route Comparison Radar">
      <Suspense fallback={<WidgetLoadingFallback label="Loading route radar…" />}>
        <RouteComparisonRadarLazy {...props} />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

export function CaseLifecycleFunnel() {
  return (
    <ChunkErrorBoundary label="Case Lifecycle Funnel">
      <Suspense fallback={<WidgetLoadingFallback label="Loading case funnel…" />}>
        <CaseLifecycleFunnelLazy />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

export function CivicActivityAreaChart() {
  return (
    <ChunkErrorBoundary label="Civic Activity Chart">
      <Suspense fallback={<WidgetLoadingFallback label="Loading civic activity chart…" />}>
        <CivicActivityAreaChartLazy />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

export function JourneyTimelineLineChart() {
  return (
    <ChunkErrorBoundary label="Journey Timeline Chart">
      <Suspense fallback={<WidgetLoadingFallback label="Loading journey timeline…" />}>
        <JourneyTimelineLineChartLazy />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

export function ContributionHeatmap() {
  return (
    <ChunkErrorBoundary label="Contribution Heatmap">
      <Suspense fallback={<WidgetLoadingFallback label="Loading contribution heatmap…" heightClass="h-[240px]" />}>
        <ContributionHeatmapLazy />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

export function StatusDonutChart(props: { byStatus: Record<string, number> }) {
  return (
    <ChunkErrorBoundary label="Status Distribution Chart">
      <Suspense fallback={<WidgetLoadingFallback label="Loading status chart…" />}>
        <StatusDonutChartLazy {...props} />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

export function WardStackedBarChart() {
  return (
    <ChunkErrorBoundary label="Ward Breakdown Chart">
      <Suspense fallback={<WidgetLoadingFallback label="Loading ward breakdown…" />}>
        <WardStackedBarChartLazy />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

const NearbyEvidenceRadarLazy = React.lazy(() =>
  import('./NirbhayaCharts').then((module) => ({ default: module.NearbyEvidenceRadar }))
);
const EvaluationEvidenceChartsLazy = React.lazy(() =>
  import('./NirbhayaCharts').then((module) => ({ default: module.EvaluationEvidenceCharts }))
);

export function NearbyEvidenceRadar(props: React.ComponentProps<typeof NearbyEvidenceRadarLazy>) {
  return <ChunkErrorBoundary label="Nearby evidence radar">
    <Suspense fallback={<WidgetLoadingFallback label="Loading nearby evidence…" />}>
      <NearbyEvidenceRadarLazy {...props} />
    </Suspense>
  </ChunkErrorBoundary>;
}

export function EvaluationEvidenceCharts(props: React.ComponentProps<typeof EvaluationEvidenceChartsLazy>) {
  return <ChunkErrorBoundary label="Evaluation evidence charts">
    <Suspense fallback={<WidgetLoadingFallback label="Loading evaluation charts…" />}>
      <EvaluationEvidenceChartsLazy {...props} />
    </Suspense>
  </ChunkErrorBoundary>;
}
