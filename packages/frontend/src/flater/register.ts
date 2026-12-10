import { type ComponentType, lazy } from 'react';

// Demoappene: andre arbeidsflater som bruker Oversikt-API-et. Id-en er den samme som klient-id-en i
// packages/oversikt-api/data/klienter.json. Hver app ligger i sin egen mappe og eksporterer default.

export interface Flate {
  id: string;
  /** Hovedfargen i flatens egen profil. Nøytrale farger, ingen ekte logoer. */
  farge: string;
  /** Tekstfarge på hovedfargen. */
  kontrast: string;
  /** Hva demoappen viser fram, i én setning. */
  viser: string;
  komponent: ComponentType;
}

const last = (importer: () => Promise<{ default: ComponentType }>) => lazy(importer);

export const flater: Flate[] = [
  {
    id: 'helseportalen',
    farge: '#0b5e6b',
    kontrast: '#ffffff',
    viser: 'En offentlig flate med hjemmel: bare helseopplysninger, og bare steg helsetjenesten selv har ansvar for.',
    komponent: last(() => import('./helseportalen/index.tsx')),
  },
  {
    id: 'nav',
    farge: '#3a3f4b',
    kontrast: '#ffffff',
    viser: 'En etat som ser sine egne saker for hele familien, men ikke det som skjer hos sykehuset eller kommunen.',
    komponent: last(() => import('./nav/index.tsx')),
  },
  {
    id: 'lykke-kommune',
    farge: '#1f5130',
    kontrast: '#ffffff',
    viser: 'Kommunens innbyggerportal: vedtak, skole, byggesak og tilskudd, samlet for husstanden.',
    komponent: last(() => import('./lykke-kommune/index.tsx')),
  },
  {
    id: 'familietavla',
    farge: '#7a3e9d',
    kontrast: '#ffffff',
    viser: 'En privat familiekalender som viser offentlige datoer med samtykke, og deler de private avtalene tilbake.',
    komponent: last(() => import('./familietavla/index.tsx')),
  },
  {
    id: 'lykke-sparebank',
    farge: '#0a3d91',
    kontrast: '#ffffff',
    viser: 'En bank som følger byggesaken og bedriftens frister med samtykke, i stedet for å be om papirer.',
    komponent: last(() => import('./lykke-sparebank/index.tsx')),
  },
  {
    id: 'bokfort',
    farge: '#9a4a00',
    kontrast: '#ffffff',
    viser: 'Et regnskapssystem som sender via systembruker og viser alle bedriftens frister mot det offentlige.',
    komponent: last(() => import('./bokfort/index.tsx')),
  },
  {
    id: 'folgesvenn',
    farge: '#2f6f62',
    kontrast: '#ffffff',
    viser: 'En veiviser for foreldre til syke barn som vet hvor dere er i løpet, uten at dere skriver det inn.',
    komponent: last(() => import('./folgesvenn/index.tsx')),
  },
  {
    id: 'etterpa',
    farge: '#4b4453',
    kontrast: '#ffffff',
    viser: 'En veiviser for etterlatte som henter fristene og dødsboet i stedet for at du skriver dem inn.',
    komponent: last(() => import('./etterpa/index.tsx')),
  },
];

export const finnFlate = (id: string | undefined) => flater.find((flate) => flate.id === id);
