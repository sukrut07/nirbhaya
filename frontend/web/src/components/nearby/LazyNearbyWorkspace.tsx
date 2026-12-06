import React from 'react';

export const NearbyWorkspace = React.lazy(() =>
  import('./NearbyWorkspace').then((m) => ({ default: m.NearbyWorkspace }))
);
