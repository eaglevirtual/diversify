import React from 'react';
import { hydrateRoot } from 'react-dom/client';
import { InvoiceCoverageApp, type TangemDemoFeatures } from './App';

declare global {
  interface Window {
    __INITIAL_CAP__?: string | null;
    __TANGEM_FEATURES__?: TangemDemoFeatures;
  }
}

const el = document.getElementById('root');
if (el) {
  hydrateRoot(
    el,
    <InvoiceCoverageApp
      initialCap={window.__INITIAL_CAP__ ?? null}
      features={window.__TANGEM_FEATURES__ ?? {}}
    />,
  );
}
