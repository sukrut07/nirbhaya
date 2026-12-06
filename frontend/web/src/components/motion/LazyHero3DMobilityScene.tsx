import React, { Suspense } from 'react';
import { HeroVectorFallback } from '@/components/brand/NirbhayaBrand';
import { ChunkErrorBoundary } from '@/components/ui/AsyncBoundaries';

const Hero3DMobilitySceneLazy = React.lazy(() =>
  import('@/components/motion/Hero3DMobilityScene').then((m) => ({ default: m.Hero3DMobilityScene }))
);

export function Hero3DMobilityScene(props: { heightClass?: string; compact?: boolean }) {
  return (
    <ChunkErrorBoundary fallback={<HeroVectorFallback />} label="3D Mobility Scene">
      <Suspense fallback={<HeroVectorFallback />}>
        <Hero3DMobilitySceneLazy {...props} />
      </Suspense>
    </ChunkErrorBoundary>
  );
}
