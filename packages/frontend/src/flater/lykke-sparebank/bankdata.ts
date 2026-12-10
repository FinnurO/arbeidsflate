import type { AktorId, Kalenderhendelse, Kalenderhendelsetype } from '../../../../oversikt-api/src/typer.ts';

// Lykke Sparebanks egne data (packages/oversikt-api/data/privat/lykke-sparebank.json). De eies av banken.
// Byggesaken, tilskuddene og bedriftens frister hentes fra Oversikt-API-et, og bare med samtykke.

export const KLIENT = 'lykke-sparebank';

export interface Konto {
  id: string;
  navn: string;
  nummer: string;
  saldo: number;
  merknad?: string;
}

export interface Belopspost {
  post: string;
  belop: number;
}

export interface Tilskuddspost {
  /** Samme som ordning i bolig.stotte hos kilden. */
  ordning: string;
  tittel: string;
  giver: string;
  forventet: number;
  oppgittAv?: string;
  /** Steget i byggesaken hos kilden. */
  steg?: string;
}

/** Hvor banken finner dokumentet hos kilden: et steg, en opplysning eller en støtteordning. */
export interface Dokumentkilde {
  steg?: string;
  opplysning?: string;
  ordning?: string;
}

export interface Dokument {
  dokument: string;
  kilde?: Dokumentkilde;
  /** Hvorfor det må sendes selv med samtykke. */
  hvorfor?: string;
}

export interface Milepael {
  id: string;
  type: Kalenderhendelsetype;
  tittel: string;
  /** Mangler når datoen avhenger av et vedtak som ikke har kommet. */
  start?: string;
  slutt?: string;
  heldag: boolean;
  sted?: string;
  beskrivelse?: string;
  betingelse?: string;
  /** Steget i byggesaken som utløser milepælen. */
  steg?: string;
}

export interface Avsetning {
  /** Id-en til fristen i kalenderen fra Oversikt-API-et. */
  hendelse: string;
  belop: number;
  tekst: string;
  grunnlag: string;
}

export interface Bankoversikt {
  kunde: { navn: string; radgiver: string };
  kontoer: { privat: Konto[]; bedrift: Konto[] };
  byggelan: {
    eiendom: AktorId;
    eiendomsnavn: string;
    status: string;
    sokt: string;
    kostnader: Belopspost[];
    egenkapital: Belopspost[];
    ikkeRegnetMed?: string;
    tilskudd: Tilskuddspost[];
    dokumenter: Dokument[];
  };
  milepaeler: Milepael[];
  bedrift: { aktor: AktorId; navn: string; avsetninger: Avsetning[] };
}

/** Milepælene med dato, som Kalenderhendelse for Min oversikt. */
export const milepaelerSomHendelser = (data: Bankoversikt, aktor: AktorId): Kalenderhendelse[] =>
  data.milepaeler.flatMap((milepael) =>
    milepael.start
      ? [
          {
            id: `${KLIENT}.${milepael.id}`,
            privat: { klient: KLIENT, gjelder: data.byggelan.eiendomsnavn },
            aktor,
            aktorNavn: data.byggelan.eiendomsnavn,
            type: milepael.type,
            tittel: milepael.tittel,
            start: milepael.start,
            heldag: milepael.heldag,
            ...(milepael.slutt && { slutt: milepael.slutt }),
            ...(milepael.sted && { sted: milepael.sted }),
            ...((milepael.beskrivelse || milepael.betingelse) && {
              beskrivelse: [milepael.betingelse && `${milepael.betingelse}.`, milepael.beskrivelse]
                .filter(Boolean)
                .join(' '),
            }),
            kilde: { virksomhet: 'Lykke Sparebank', system: 'Nettbanken' },
          },
        ]
      : [],
  );
