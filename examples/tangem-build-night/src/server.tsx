import React from 'react';
import { renderToString } from 'react-dom/server';
import { InvoiceCoverageApp, type TangemDemoFeatures } from './App';

export function renderApp(initialCap: string | null, features: TangemDemoFeatures = {}): string {
  return renderToString(<InvoiceCoverageApp initialCap={initialCap} features={features} />);
}
