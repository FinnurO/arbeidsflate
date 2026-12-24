import { lazy, Suspense } from 'react';

// «Min oversikt» lastes ved behov, så innboksen ikke blir tyngre å starte.
const OversiktHjemPage = lazy(() =>
  import('./OversiktHjem.tsx').then(({ OversiktHjem }) => ({ default: OversiktHjem })),
);
const AktorOversiktPage = lazy(() =>
  import('./AktorOversikt.tsx').then(({ AktorOversikt }) => ({ default: AktorOversikt })),
);
const KalenderSidePage = lazy(() => import('./Kalender.tsx').then(({ KalenderSide }) => ({ default: KalenderSide })));
const TjenesteSidePage = lazy(() =>
  import('./TjenesteSide.tsx').then(({ TjenesteSide }) => ({ default: TjenesteSide })),
);

export const OversiktHjemRoute = () => (
  <Suspense fallback={null}>
    <OversiktHjemPage />
  </Suspense>
);

export const AktorOversiktRoute = () => (
  <Suspense fallback={null}>
    <AktorOversiktPage />
  </Suspense>
);

export const TjenesteSideRoute = () => (
  <Suspense fallback={null}>
    <TjenesteSidePage />
  </Suspense>
);

const KommuneSidePage = lazy(() => import('./Kommune.tsx').then(({ KommuneSide }) => ({ default: KommuneSide })));

export const KommuneSideRoute = () => (
  <Suspense fallback={null}>
    <KommuneSidePage />
  </Suspense>
);

export const KalenderSideRoute = () => (
  <Suspense fallback={null}>
    <KalenderSidePage />
  </Suspense>
);

const SamtykkeSidePage = lazy(() => import('./Samtykke.tsx').then(({ SamtykkeSide }) => ({ default: SamtykkeSide })));
const DelingSidePage = lazy(() => import('./Samtykke.tsx').then(({ DelingSide }) => ({ default: DelingSide })));
// Demoappene (andre arbeidsflater) ligger utenfor Altinn-rammen.
const FlaterPage = lazy(() =>
  import('../../flater/FlaterIndeks.tsx').then(({ FlaterIndeks }) => ({ default: FlaterIndeks })),
);
const FlatePage = lazy(() => import('../../flater/FlaterIndeks.tsx').then(({ FlateSide }) => ({ default: FlateSide })));

export const SamtykkeSideRoute = () => (
  <Suspense fallback={null}>
    <SamtykkeSidePage />
  </Suspense>
);

export const DelingSideRoute = () => (
  <Suspense fallback={null}>
    <DelingSidePage />
  </Suspense>
);

export const FlaterRoute = () => (
  <Suspense fallback={null}>
    <FlaterPage />
  </Suspense>
);

export const FlateRoute = () => (
  <Suspense fallback={null}>
    <FlatePage />
  </Suspense>
);
