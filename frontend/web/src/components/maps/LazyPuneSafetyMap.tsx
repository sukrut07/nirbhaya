import React, { Suspense } from 'react';
import { ChunkErrorBoundary, WidgetLoadingFallback } from '@/components/ui/AsyncBoundaries';
import type { MapPlacePoint } from '@/lib/routeGeometry';

const PuneSafetyMapLazy = React.lazy(() =>
  import('@/components/maps/PuneSafetyMap').then((mod) => ({ default: mod.PuneSafetyMap }))
);

export function PuneSafetyMap(props: {
  heightClass?: string;
  extraReports?: MapPlacePoint[];
  extraEvents?: MapPlacePoint[];
  compact?: boolean;
  nearbyCenter?: [number, number] | null;
  directoryPoints?: MapPlacePoint[];
  sampleDirectory?: boolean;
}) {
  return (
    <ChunkErrorBoundary label="Interactive Safety Map">
      <Suspense fallback={<WidgetLoadingFallback label="Loading interactive map…" heightClass={props.heightClass} />}>
        <PuneSafetyMapLazy {...props} />
      </Suspense>
    </ChunkErrorBoundary>
  );
}
