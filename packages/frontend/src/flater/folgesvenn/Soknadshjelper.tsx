import { useEffect, useState } from 'react';
import type { Kilde, Kjentopplysning, Oversikt, Tjenestevurdering } from '../../../../oversikt-api/src/typer.ts';
import { medDemo } from '../api.ts';
import { dato, Kort } from '../FlateRamme.tsx';
import flate from '../flate.module.css';
import { hrefMedBase } from '../ManglerSamtykke.tsx';
import { STATUSTEKST } from '../veiviser.ts';
import { alleSteg, LEA, Statusmerke, useTjenester } from './deler.tsx';
import styles from './folgesvenn.module.css';

const TJENESTE = 'hjelpestonad';
const NOKKEL = 'folgesvenn-demo-hjelpestonad';

interface Utkast {
  tilsyn: string;
  tid: string;
}

const kildetekst = (kilde: Kilde) => [kilde.virksomhet, kilde.system].filter(Boolean).join(', ');

const tekst = (verdi: unknown) => (typeof verdi === 'string' ? verdi : undefined);

/**
 * Feltene i søknaden som det offentlige allerede vet, med kilde for hver. Bygd av opplysningene Følgesvenn
 * får se med samtykket, og av etatens egen vurdering når den finnes.
 */
const forhandsutfylt = (oversikt: Oversikt, vurdering: Tjenestevurdering | null | undefined): Kjentopplysning[] => {
  const { aktor, hjemmel } = oversikt.tilgang;
  const finn = (domene: string) => oversikt.opplysninger.find((opplysning) => opplysning.domene === domene);
  const felt: Kjentopplysning[] = [
    {
      opplysning: 'Barnet',
      verdi: `${aktor.navn}${aktor.fodselsdato ? `, født ${dato(aktor.fodselsdato)}` : ''}`,
      kilde: kildetekst(hjemmel.kilde),
    },
  ];
  const foreldre = oversikt.involverte?.filter((person) => person.gruppe === 'Foreldre').map((person) => person.navn);
  if (foreldre?.length) {
    felt.push({
      opplysning: 'Foreldreansvar',
      verdi: foreldre.join(' og '),
      kilde: kildetekst(hjemmel.kilde),
    });
  }
  const legeerklaering = finn('helse.legeerklaering');
  if (legeerklaering) {
    const { utstedtAv, utstedt, gyldigTil, brukesI } = legeerklaering.data as {
      utstedtAv?: string;
      utstedt?: string;
      gyldigTil?: string;
      brukesI?: string[];
    };
    felt.push({
      opplysning: 'Legeerklæring',
      verdi: [
        utstedtAv,
        utstedt && `utstedt ${dato(utstedt)}`,
        gyldigTil && `gyldig til ${dato(gyldigTil)}`,
        brukesI?.length && `allerede brukt i ${brukesI.length} søknader hos Nav`,
      ]
        .filter(Boolean)
        .join(', '),
      kilde: kildetekst(legeerklaering.kilde),
    });
  }
  const timer = finn('helse.timeavtaler');
  if (timer) {
    felt.push({
      opplysning: 'Behandling',
      verdi: `Følges av spesialisthelsetjenesten. ${timer.beskrivelse ?? timer.hovedverdi}`,
      kilde: kildetekst(timer.kilde),
    });
  }
  const reiser = finn('helse.pasientreiser');
  const liste = (reiser?.data.reiser as { dato?: string }[] | undefined) ?? [];
  if (reiser && liste.length) {
    felt.push({
      opplysning: 'Reiser til behandling',
      verdi: `${liste.length} reiser til sykehuset siden ${dato(liste[0]?.dato)}, med ledsager`,
      kilde: kildetekst(reiser.kilde),
    });
  }
  for (const opplysning of oversikt.opplysninger.filter((kandidat) => kandidat.domene === 'helse.kommunale-vedtak')) {
    felt.push({
      opplysning: `Vedtak fra kommunen: ${opplysning.tittel.toLowerCase()}`,
      verdi: [opplysning.beskrivelse, opplysning.hovedverdi].filter(Boolean).join(' '),
      kilde: kildetekst(opplysning.kilde),
    });
  }
  const plan = finn('helse.individuell-plan');
  if (plan) {
    felt.push({
      opplysning: 'Individuell plan',
      verdi: [tekst(plan.data.ansvarlig), plan.beskrivelse].filter(Boolean).join('. '),
      kilde: kildetekst(plan.kilde),
    });
  }
  const ytelser = finn('helse.ytelser');
  if (ytelser?.punkter?.length) {
    felt.push({
      opplysning: 'Andre ytelser fra Nav',
      verdi: ytelser.punkter
        .filter((punkt) => !punkt.tekst.toLowerCase().includes('hjelpestønad'))
        .map((punkt) =>
          punkt.status === 'venter' || punkt.status === 'til-behandling'
            ? `${punkt.tekst} (${STATUSTEKST[punkt.status].toLowerCase()})`
            : punkt.tekst,
        )
        .join(', '),
      kilde: kildetekst(ytelser.kilde),
    });
  }
  // Etatens egen vurdering vinner der den sier noe om det samme.
  for (const kjent of vurdering?.kjenteOpplysninger ?? []) {
    const indeks = felt.findIndex((kandidat) => kandidat.opplysning === kjent.opplysning);
    if (indeks >= 0) {
      felt[indeks] = kjent;
    } else {
      felt.push(kjent);
    }
  }
  return felt;
};

const lesUtkast = (): Utkast => {
  try {
    return { tilsyn: '', tid: '', ...JSON.parse(window.localStorage.getItem(NOKKEL) ?? '{}') };
  } catch {
    return { tilsyn: '', tid: '' };
  }
};

export const Soknadshjelper = ({ oversikt }: { oversikt: Oversikt }) => {
  const [{ tjeneste, vurdering, vurderingHentet }] = useTjenester([TJENESTE]);
  const [utkast, setUtkast] = useState<Utkast>(lesUtkast);
  const [kopiert, setKopiert] = useState(false);
  const steg = alleSteg(oversikt).find((kandidat) => kandidat.tjenesteId === TJENESTE);
  const felt = forhandsutfylt(oversikt, vurdering);

  useEffect(() => {
    window.localStorage.setItem(NOKKEL, JSON.stringify(utkast));
  }, [utkast]);

  const kopier = async () => {
    const linjer = [
      `Søknad om ${tjeneste?.tittel.toLowerCase() ?? 'hjelpestønad'}`,
      '',
      ...felt.map((kjent) => `${kjent.opplysning}: ${kjent.verdi} (kilde: ${kjent.kilde})`),
      '',
      'Tilsyn og pleie utover det som er vanlig for alderen:',
      utkast.tilsyn || '(ikke fylt ut)',
      '',
      'Tid vi bruker i uka:',
      utkast.tid || '(ikke fylt ut)',
    ];
    await navigator.clipboard.writeText(linjer.join('\n'));
    setKopiert(true);
  };

  return (
    <>
      <header>
        <h2 className={styles.seksjonstittel}>Søknadshjelp: {tjeneste?.tittel ?? 'Hjelpestønad'}</h2>
        {tjeneste && (
          <p className={styles.ingress}>
            {tjeneste.beskrivelse} {tjeneste.resultat}
          </p>
        )}
      </header>

      {steg && steg.status !== 'ikke-startet' && (
        <div className={styles.banner}>
          <p>
            <Statusmerke status={steg.status} /> Nav har allerede søknaden om hjelpestønad for Lea. Bruk hjelpen hvis
            Nav ber om mer, eller når dere skal søke om forhøyet hjelpestønad.
          </p>
        </div>
      )}

      <Kort tittel="Det det offentlige allerede vet">
        <p className={flate.dempet}>
          {vurdering
            ? 'Nav har delt hva de vet. Det står først der det gjelder det samme.'
            : vurderingHentet
              ? 'Nav har ikke delt en vurdering av hjelpestønad for Lea. Feltene er fylt ut fra det dere har samtykket til at Følgesvenn kan se.'
              : 'Henter Navs vurdering …'}
        </p>
        <table className={styles.tabell}>
          <thead>
            <tr>
              <th>Opplysning</th>
              <th>Fylt ut</th>
              <th>Kilde</th>
            </tr>
          </thead>
          <tbody>
            {felt.map((kjent) => (
              <tr key={kjent.opplysning}>
                <th scope="row">{kjent.opplysning}</th>
                <td>{kjent.verdi}</td>
                <td>
                  <span className={styles.kilde}>{kjent.kilde}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={flate.dempet}>
          Er noe feil? Rett det hos kilden, så blir det riktig også i neste søknad. Følgesvenn retter ikke opplysninger
          fra det offentlige.
        </p>
      </Kort>

      <Kort
        tittel="Det bare dere kan fortelle"
        handling={
          <>
            <button type="button" className={flate.knapp} onClick={kopier}>
              Kopier søknadsteksten
            </button>
            <a
              className={flate.knappSekundar}
              href={hrefMedBase(medDemo(`/oversikt/aktor/${encodeURIComponent(LEA)}`))}
            >
              Se Leas sak i Min oversikt
            </a>
            {kopiert && (
              <span role="status" className={flate.dempet}>
                Kopiert.
              </span>
            )}
          </>
        }
      >
        <p>
          Nav vurderer om Lea trenger mer tilsyn og pleie enn andre barn på samme alder. Det står ikke i noe register,
          så det må dere skrive selv. Utkastet lagres bare på denne enheten.
        </p>
        <div className={styles.felt}>
          <label htmlFor="tilsyn">
            Hvilket tilsyn og hvilken pleie trenger Lea som andre barn på 5 år ikke trenger?
          </label>
          <span className={flate.dempet}>
            For eksempel nattevåk, medisiner, stell, følge til behandling eller at noen alltid må være i nærheten.
          </span>
          <textarea
            id="tilsyn"
            value={utkast.tilsyn}
            onChange={(hendelse) => setUtkast({ ...utkast, tilsyn: hendelse.target.value })}
          />
        </div>
        <div className={styles.felt}>
          <label htmlFor="tid">Omtrent hvor mange timer i uka bruker dere på dette?</label>
          <textarea
            id="tid"
            value={utkast.tid}
            onChange={(hendelse) => setUtkast({ ...utkast, tid: hendelse.target.value })}
          />
        </div>
        <p className={flate.dempet}>
          Følgesvenn sender ikke søknaden. Dere sender den selv til Nav, og når Nav har svart, ser dere det her og i Min
          oversikt.
        </p>
      </Kort>
    </>
  );
};
