import React, { Suspense } from 'react';
import { RestaurantsView } from '@/components/storefront/RestaurantsView';
import { SkeletonBlock } from '@/components/ui/primitives';

export default function RestaurantsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-[1280px] p-8"><SkeletonBlock className="h-96" /></div>}>
      <RestaurantsView />
    </Suspense>
  );
}
