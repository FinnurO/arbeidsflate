import {
  Button,
  ButtonGroup,
  DashboardHeader,
  Flex,
  Heading,
  PageBase,
  Section,
  Typography,
} from '@altinn/altinn-components';
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon } from '@navikt/aksel-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { tilIcs } from '../../../../oversikt-api/src/kalender.ts';
import type { Kalenderhendelse } from '../../../../oversikt-api/src/typer.ts';
import { kalenderUrl, useKalender, useKlienter, usePrivateHendelser, useTilganger } from '../../api/oversikt.ts';
import { usePageTitle } from '../../hooks/usePageTitle.ts';
import { PageRoutes } from '../routes.ts';
import {
  dagerTil,
  formaterDato,
  formaterKlokkeslett,
  grupperEtter,
  handlingSti,
  harKlokkeslett,
  medMock,
  na,
  nedtelling,
  storForbokstav,
} from './felles.ts';
import { HandlingKnapp } from './HandlingKnapp.tsx';
import styles from './oversikt.module.css';

/** Én farge per aktør, i samme rekkefølge som aktørvelgeren. */
const farger = ['#0062ba', '#18794e', '#b45309', '#c0265a', '#5b3aa4', '#4a5568', '#c2410c', '#0e7490'];

const datonokkel = (dato: Date) =>
  `${dato.getFullYear()}-${String(dato.getMonth() + 1).padStart(2, '0')}-${String(dato.getDate()).padStart(2, '0')}`;

/** Lokal kalenderdag for en hendelse. Heldagshendelser er en ren dato og skal ikke flyttes av tidssonen. */
const hendelsesdag = (hendelse: Kalenderhendelse) =>
  hendelse.heldag ? hendelse.start.slice(0, 10) : datonokkel(new Date(hendelse.start));

const filnavn = (tekst: string) =>
  `${tekst
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[æ]/g, 'ae')
    .replace(/[ø]/g, 'o')
    .replace(/[å]/g, 'a')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}.ics`;

/** Laster ned en .ics-fil laget i nettleseren, så det virker også i den statiske demoen. */
const lastNed = (hendelser: Kalenderhendelse[], navn: string) => {
  const blob = new Blob([tilIcs(hendelser, navn)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const lenke = document.createElement('a');
  lenke.href = url;
  lenke.download = filnavn(navn);
  document.body.append(lenke);
  lenke.click();
  lenke.remove();
  URL.revokeObjectURL(url);
};

const kommende = (hendelser: Kalenderhendelse[]) =>
  hendelser.filter((hendelse) => dagerTil(hendelse.start) >= 0).sort((a, b) => a.start.localeCompare(b.start));

/** Private avtaler fra tjenester den innloggede har koblet til, får en egen, dempet farge. */
const PRIVATFARGE = '#8a8f98';
/** Verdien av aktor-filteret som viser bare private avtaler. */
const PRIVAT = 'privat';

const useAktorfarger = () => {
  const { data: tilganger = [] } = useTilganger();
  return (aktorId: string) => {
    const indeks = tilganger.findIndex((tilgang) => tilgang.aktor.id === aktorId);
    return farger[(indeks < 0 ? 0 : indeks) % farger.length];
  };
};

const fargeFor = (farge: (aktorId: string) => string) => (hendelse: Kalenderhendelse) =>
  hendelse.privat ? PRIVATFARGE : farge(hendelse.aktor);

/**
 * Oversiktens hendelser, og når alle vises, også de private avtalene brukeren har valgt å se her.
 * De private hentes fra kilden hver gang og blandes bare inn i visningen.
 */
const useHendelser = (aktorId?: string) => {
  const { data: offentlige = [] } = useKalender(aktorId);
  const { data: private_ = [] } = usePrivateHendelser();
  return aktorId ? offentlige : [...offentlige, ...private_].sort((a, b) => a.start.localeCompare(b.start));
};

const Datorad = ({ hendelse, visAktor }: { hendelse: Kalenderhendelse; visAktor: boolean }) => {
  const { t } = useTranslation();
  const { data: klienter = [] } = useKlienter();
  const privatKilde = hendelse.privat
    ? (klienter.find((klient) => klient.id === hendelse.privat?.klient)?.navn ?? hendelse.privat.klient)
    : undefined;
  const dato = new Date(hendelse.heldag ? `${hendelse.start.slice(0, 10)}T12:00:00` : hendelse.start);
  const dager = dagerTil(hendelse.start);
  const nar = [
    // Private avtaler har ingen offentlig type. «Møte» passer dårlig på en vakt eller en fotballtrening.
    privatKilde ? undefined : t(`oversikt.kalender.type.${hendelse.type}`),
    // En frist «kl. 23:59» betyr bare «innen dagen er omme».
    !hendelse.heldag && harKlokkeslett(hendelse.start) && formaterKlokkeslett(hendelse.start) !== '23:59'
      ? `kl. ${formaterKlokkeslett(hendelse.start)}`
      : undefined,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <li className={styles.dato} id={`hendelse-${hendelse.id}`}>
      <div className={styles.datoblokk} data-type={hendelse.type} aria-hidden>
        <strong>{dato.getDate()}</strong>
        <span>{dato.toLocaleDateString('nb-NO', { month: 'short' }).replace('.', '')}</span>
      </div>
      <div className={styles.datoTekst}>
        <Typography size="sm">
          <strong>{hendelse.tittel}</strong>
        </Typography>
        <Typography size="xs" variant="subtle">
          {[
            visAktor ? (hendelse.privat?.gjelder ?? hendelse.aktorNavn) : undefined,
            nar,
            hendelse.sted && !hendelse.tittel.includes(hendelse.sted) ? hendelse.sted : undefined,
          ]
            .filter(Boolean)
            .join(' · ')}
          <span className="ds-sr-only"> {formaterDato(hendelse.start)}</span>
        </Typography>
        {privatKilde && (
          <Typography size="xs" variant="subtle" className={styles.privat}>
            {t('oversikt.kalender.privat', { klient: privatKilde })}
          </Typography>
        )}
        <Typography size="xs" className={dager <= 3 ? styles.haster : undefined}>
          {storForbokstav(nedtelling(hendelse.start, t))}
        </Typography>
        <div className={styles.datoHandlinger}>
          {hendelse.handling && <HandlingKnapp handling={hendelse.handling} aktorId={hendelse.aktor} variant="ghost" />}
          <Button variant="ghost" size="sm" onClick={() => lastNed([hendelse], hendelse.tittel)}>
            <DownloadIcon aria-hidden />
            {t('oversikt.kalender.legg_til')}
          </Button>
        </div>
      </div>
    </li>
  );
};

/** De nærmeste datoene for én aktør, eller for alle når aktorId mangler. Til sidekolonnen. */
export const KommendeDatoer = ({ aktorId, antall = 4 }: { aktorId?: string; antall?: number }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();
  const hendelser = useHendelser(aktorId);
  const neste = kommende(hendelser);
  if (neste.length === 0) {
    return null;
  }
  return (
    <Section spacing={3}>
      <Heading as="h2" size="md">
        {t('oversikt.kalender.kommende')}
      </Heading>
      <ul className={styles.datoer}>
        {neste.slice(0, antall).map((hendelse) => (
          <Datorad key={hendelse.id} hendelse={hendelse} visAktor={!aktorId} />
        ))}
      </ul>
      <Flex spacing="xs" className={styles.wrap}>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const sti = medMock(PageRoutes.oversiktKalender, search);
            const skille = sti.includes('?') ? '&' : '?';
            navigate(aktorId ? `${sti}${skille}aktor=${encodeURIComponent(aktorId)}` : sti);
          }}
        >
          {t('oversikt.kalender.apne')}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => lastNed(neste, aktorId ? (neste[0]?.aktorNavn ?? 'Min oversikt') : 'Min oversikt')}
        >
          <DownloadIcon aria-hidden />
          {t('oversikt.kalender.last_ned_alle')}
        </Button>
      </Flex>
    </Section>
  );
};

const ukedager = ['man', 'tir', 'ons', 'tor', 'fre', 'lør', 'søn'];

/**
 * Månedsrutenett med hendelsene farget etter aktør. Uke starter mandag. Rutenettet er en visuell
 * oversikt; skjermlesere og tastatur bruker listen over kommende datoer, som har det samme.
 */
const Maned = ({
  hendelser,
  maned,
  farge,
  velg,
}: {
  hendelser: Kalenderhendelse[];
  maned: Date;
  farge: (hendelse: Kalenderhendelse) => string;
  velg: (hendelse: Kalenderhendelse) => void;
}) => {
  const forste = new Date(maned.getFullYear(), maned.getMonth(), 1);
  const start = new Date(forste);
  start.setDate(1 - ((forste.getDay() + 6) % 7));
  const dager = Array.from(
    { length: 42 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );
  const synlige = dager[35].getMonth() === maned.getMonth() ? dager : dager.slice(0, 35);
  const perDag = grupperEtter(hendelser, hendelsesdag);
  const idag = datonokkel(na());
  return (
    <div className={styles.maned} aria-hidden>
      {ukedager.map((dag) => (
        <div key={dag} className={styles.ukedag}>
          {dag}
        </div>
      ))}
      {synlige.map((dag) => {
        const nokkel = datonokkel(dag);
        return (
          <div
            key={nokkel}
            className={styles.dag}
            data-utenfor={dag.getMonth() !== maned.getMonth()}
            data-idag={nokkel === idag}
          >
            <span className={styles.dagnummer}>{dag.getDate()}</span>
            {(perDag.get(nokkel) ?? []).map((hendelse) => (
              <button
                key={hendelse.id}
                type="button"
                tabIndex={-1}
                className={styles.hendelse}
                style={{ '--farge': farge(hendelse) } as React.CSSProperties}
                data-privat={Boolean(hendelse.privat)}
                title={`${hendelse.privat?.gjelder ?? hendelse.aktorNavn}: ${hendelse.tittel}`}
                onClick={() => velg(hendelse)}
              >
                {!hendelse.heldag && harKlokkeslett(hendelse.start) ? `${formaterKlokkeslett(hendelse.start)} ` : ''}
                {hendelse.tittel}
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
};

/** Kalenderen for alle den innloggede handler for: månedsvisning, kommende datoer og kalenderfil. */
export const KalenderSide = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [parametre, setParametre] = useSearchParams();
  const valgt = parametre.get('aktor') ?? undefined;
  const { data: tilganger = [] } = useTilganger();
  const alle = useHendelser();
  const farge = useAktorfarger();
  const harPrivate = alle.some((hendelse) => hendelse.privat);
  const [maned, setManed] = useState(() => new Date(na().getFullYear(), na().getMonth(), 1));
  usePageTitle({ baseTitle: t('oversikt.kalender.tittel') });

  const hendelser = !valgt
    ? alle
    : valgt === PRIVAT
      ? alle.filter((hendelse) => hendelse.privat)
      : alle.filter((hendelse) => !hendelse.privat && hendelse.aktor === valgt);
  const neste = kommende(hendelser);
  const velgAktor = (aktorId?: string) => {
    const nye = new URLSearchParams(parametre);
    if (aktorId) {
      nye.set('aktor', aktorId);
    } else {
      nye.delete('aktor');
    }
    setParametre(nye);
  };
  const velg = (hendelse: Kalenderhendelse) => {
    const sti = hendelse.handling ? handlingSti(hendelse.handling, hendelse.aktor) : undefined;
    if (sti) {
      navigate(medMock(sti, search));
    } else {
      document.getElementById(`hendelse-${hendelse.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };
  const flytt = (maneder: number) =>
    setManed((forrige) => new Date(forrige.getFullYear(), forrige.getMonth() + maneder, 1));
  const valgtNavn = tilganger.find((tilgang) => tilgang.aktor.id === valgt)?.aktor.navn;

  return (
    <PageBase>
      <DashboardHeader
        icon={{ name: t('oversikt.kalender.tittel'), type: 'person' }}
        title={t('oversikt.kalender.tittel')}
        description={t('oversikt.kalender.ingress')}
      />

      <nav aria-label={t('oversikt.velg_aktor')}>
        <ButtonGroup wrap size="sm">
          <Button variant={valgt ? 'outline' : 'solid'} aria-pressed={!valgt} onClick={() => velgAktor()}>
            {t('oversikt.kalender.alle')}
          </Button>
          {tilganger.map((tilgang) => (
            <Button
              key={tilgang.aktor.id}
              variant={tilgang.aktor.id === valgt ? 'solid' : 'outline'}
              aria-pressed={tilgang.aktor.id === valgt}
              onClick={() => velgAktor(tilgang.aktor.id)}
            >
              <span
                aria-hidden
                style={{ width: '0.6rem', height: '0.6rem', borderRadius: '50%', background: farge(tilgang.aktor.id) }}
              />
              {tilgang.rolle === 'selv' ? t('oversikt.meg_selv') : tilgang.aktor.navn}
            </Button>
          ))}
          {harPrivate && (
            <Button
              variant={valgt === PRIVAT ? 'solid' : 'outline'}
              aria-pressed={valgt === PRIVAT}
              onClick={() => velgAktor(PRIVAT)}
            >
              <span
                aria-hidden
                style={{ width: '0.6rem', height: '0.6rem', borderRadius: '50%', background: PRIVATFARGE }}
              />
              {t('oversikt.kalender.privat_filter')}
            </Button>
          )}
        </ButtonGroup>
      </nav>

      <Section spacing={3}>
        <Flex justify="between" align="center" spacing="sm" className={styles.wrap}>
          <Heading as="h2" size="lg">
            {storForbokstav(maned.toLocaleDateString('nb-NO', { month: 'long', year: 'numeric' }))}
          </Heading>
          <ButtonGroup size="sm">
            <Button variant="outline" onClick={() => flytt(-1)} aria-label={t('oversikt.kalender.forrige')}>
              <ChevronLeftIcon aria-hidden />
            </Button>
            <Button variant="outline" onClick={() => setManed(new Date(na().getFullYear(), na().getMonth(), 1))}>
              {t('oversikt.kalender.i_dag')}
            </Button>
            <Button variant="outline" onClick={() => flytt(1)} aria-label={t('oversikt.kalender.neste')}>
              <ChevronRightIcon aria-hidden />
            </Button>
          </ButtonGroup>
        </Flex>
        <Maned hendelser={hendelser} maned={maned} farge={fargeFor(farge)} velg={velg} />
      </Section>

      <div className={styles.kolonner}>
        <Section spacing={3}>
          <Heading as="h2" size="lg">
            {t('oversikt.kalender.kommende')}
          </Heading>
          {neste.length === 0 ? (
            <Typography variant="subtle">{t('oversikt.kalender.ingen')}</Typography>
          ) : (
            [...grupperEtter(neste, (hendelse) => hendelse.start.slice(0, 7))].map(([nokkel, iManeden]) => (
              <Flex key={nokkel} direction="col" spacing="sm">
                <Heading as="h3" size="sm">
                  {storForbokstav(
                    new Date(`${nokkel}-15T12:00:00`).toLocaleDateString('nb-NO', { month: 'long', year: 'numeric' }),
                  )}
                </Heading>
                <ul className={styles.datoer}>
                  {iManeden.map((hendelse) => (
                    <Datorad key={hendelse.id} hendelse={hendelse} visAktor={!valgt || valgt === PRIVAT} />
                  ))}
                </ul>
              </Flex>
            ))
          )}
        </Section>

        <Flex as="aside" direction="col" spacing={4}>
          <Section spacing={3}>
            <Heading as="h2" size="md">
              {t('oversikt.kalender.abonner')}
            </Heading>
            <Typography size="sm">{t('oversikt.kalender.abonner_tekst')}</Typography>
            <Typography size="xs" variant="subtle" className={styles.involvertTekst}>
              <code>{kalenderUrl(valgt === PRIVAT ? undefined : valgt, 'ics')}</code>
            </Typography>
            <div>
              <Button variant="outline" size="sm" onClick={() => lastNed(neste, valgtNavn ?? 'Min oversikt')}>
                <DownloadIcon aria-hidden />
                {t('oversikt.kalender.last_ned_alle')}
              </Button>
            </div>
          </Section>
          <Section spacing={2}>
            <Heading as="h2" size="md">
              {t('oversikt.kalender.forklaring')}
            </Heading>
            <div className={styles.forklaringer}>
              {tilganger.map((tilgang) => (
                <span key={tilgang.aktor.id} style={{ '--farge': farge(tilgang.aktor.id) } as React.CSSProperties}>
                  <i />
                  {tilgang.rolle === 'selv' ? t('oversikt.meg_selv') : tilgang.aktor.navn}
                </span>
              ))}
              {harPrivate && (
                <span style={{ '--farge': PRIVATFARGE } as React.CSSProperties}>
                  <i />
                  {t('oversikt.kalender.privat_filter')}
                </span>
              )}
            </div>
          </Section>
        </Flex>
      </div>
    </PageBase>
  );
};
