import {
  Alert,
  Badge,
  type BadgeProps,
  DashboardHeader,
  Flex,
  Heading,
  PageBase,
  Section,
  Typography,
} from '@altinn/altinn-components';
import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import type {
  Kommunebilde,
  Kommunemaster,
  Kommunetjeneste,
  Lokalregel,
  Presisjon,
  Skjemalenke,
  Variasjonsniva,
} from '../../../../oversikt-api/src/kommunetjenester.ts';
import { feltstatus } from '../../../../oversikt-api/src/kommunetjenester.ts';
import type { Tilgang } from '../../../../oversikt-api/src/typer.ts';
import { kommunekobling, useKommunetjenester, valgtKommune } from '../../api/kommune.ts';
import { useTilganger } from '../../api/oversikt.ts';
import { usePageTitle } from '../../hooks/usePageTitle.ts';
import { PageRoutes } from '../routes.ts';
import { medMock, tjenesteSti } from './felles.ts';
import styles from './oversikt.module.css';

/** Siden til regel-ide som viser alle kommunetjenestene, med målingene forklart. */
export const REGEL_IDE_KOMMUNETJENESTER = 'https://finnuro.github.io/regel-ide/kommunetjenester/';

export const nivafarge: Record<Variasjonsniva, BadgeProps['color']> = {
  nasjonalt_lik: 'neutral',
  lokalt_skjonn: 'info',
  lokal_forskrift_mulig: 'warning',
  lokal_forskrift_pakrevd: 'warning',
};

/** Åpner tjenestekortet med id-en og ruller dit. Brukes av lenkene i oversikten og fra tjenestesiden (#master-id). */
const visKort = (id: string) => {
  const kort = document.getElementById(id);
  if (kort instanceof HTMLDetailsElement) {
    kort.open = true;
    kort.scrollIntoView({ block: 'start' });
  }
};

const Kortlenke = ({ id, children }: { id: string; children: ReactNode }) => (
  <a
    href={`#${id}`}
    onClick={(hendelse) => {
      hendelse.preventDefault();
      visKort(id);
    }}
  >
    {children}
  </a>
);

const prosent = (presisjon?: Presisjon) => (presisjon ? Math.round(presisjon.presisjon * 100) : undefined);

/** Fornavnet til en person i familien, eller hele navnet for virksomheter og eiendommer. */
const kortnavn = (tilganger: Tilgang[], aktorId: string) => {
  const aktor = tilganger.find((tilgang) => tilgang.aktor.id === aktorId)?.aktor;
  if (!aktor) {
    return undefined;
  }
  return aktor.type === 'person' ? aktor.navn.split(' ')[0] : aktor.navn;
};

/** «Hjemmel: sikker», «Formål og resultat: usikker» osv., slik regel-ide har merket feltene i masteren. */
const Feltstatuser = ({ master }: { master: Kommunemaster }) => {
  const { t } = useTranslation();
  return (
    <Flex spacing="xs" className={styles.wrap}>
      {(['hjemmel', 'formal_resultat', 'niva'] as const).map((felt) => {
        const status = feltstatus(master, felt);
        return (
          <Badge
            key={felt}
            label={t(`oversikt.kommune.felt.${felt}`, { status: t(`oversikt.kommune.status.${status}`) })}
            color={status === 'sikker' ? 'success' : 'neutral'}
            variant="tinted"
            size="sm"
          />
        );
      })}
    </Flex>
  );
};

/** En lokal regel med lenke til kommunens egen side, og om regel-ide har målt den sikker. */
export const Regellenke = ({ regel }: { regel: Lokalregel }) => {
  const { t } = useTranslation();
  return (
    <li>
      <a href={regel.kilde_url} target="_blank" rel="noreferrer">
        {regel.tittel}
      </a>{' '}
      <Typography as="span" variant="subtle" size="xs">
        {[t(`oversikt.kommune.kildetype.${regel.kildetype}`, { defaultValue: regel.kildetype }), regel.dato]
          .filter(Boolean)
          .join(', ')}
      </Typography>{' '}
      <Badge
        label={t(`oversikt.kommune.regel.${regel.sikker ? 'sikker' : 'usikker'}`)}
        color={regel.sikker ? 'success' : 'neutral'}
        variant="tinted"
        size="sm"
      />
    </li>
  );
};

const Skjemaliste = ({ skjema }: { skjema: Skjemalenke[] }) => (
  <ul className={styles.lenkeliste}>
    {skjema.map((ett) => (
      <li key={ett.url}>
        <a href={ett.url} target="_blank" rel="noreferrer">
          {ett.navn}
        </a>
      </li>
    ))}
  </ul>
);

const Tjenestekort = ({
  tjeneste,
  bilde,
  tilganger,
}: {
  tjeneste: Kommunetjeneste;
  bilde: Kommunebilde;
  tilganger: Tilgang[];
}) => {
  const { t } = useTranslation();
  const { search } = useLocation();
  const { master } = tjeneste;
  const navn = tjeneste.gjelder.map((aktorId) => kortnavn(tilganger, aktorId)).filter(Boolean);
  const setning = (tekst: string) => (/[.!?)]$/.test(tekst) ? tekst : `${tekst}.`);
  const variasjon = [
    master.lokalt_skjonn,
    master.hjemmel_lokal_forskrift &&
      t('oversikt.kommune.forskrift_etter', {
        hjemmel: master.hjemmel_lokal_forskrift,
      }),
    master.lokal_pris && t('oversikt.kommune.lokal_pris', { hjemmel: master.lokal_pris.hjemmel }),
  ]
    .filter((tekst): tekst is string => Boolean(tekst))
    .map(setning);
  return (
    <details className={styles.kommunekort} id={`master-${master.id}`}>
      <summary>
        <span className={styles.kommunekortTittel}>{master.tittel}</span>
        <Flex spacing="xs" className={styles.wrap}>
          <Badge
            label={t(`oversikt.kommune.niva.${master.niva}`)}
            color={nivafarge[master.niva]}
            variant="tinted"
            size="sm"
          />
          {tjeneste.lokaleRegler.length > 0 && (
            <Badge
              label={t('oversikt.kommune.har_lokale_regler', { antall: tjeneste.lokaleRegler.length })}
              color="warning"
              variant="base"
              size="sm"
            />
          )}
          {!master.lovpalagt && (
            <Badge label={t('oversikt.kommune.ikke_lovpalagt')} color="neutral" variant="base" size="sm" />
          )}
          {navn.map((ett) => (
            <Badge key={ett} label={ett ?? ''} color="person" variant="tinted" size="sm" />
          ))}
        </Flex>
      </summary>
      <Flex direction="col" spacing={3} align="start">
        {tjeneste.hvorfor && <Typography size="sm">{tjeneste.hvorfor}</Typography>}
        <dl className={styles.kommunefakta}>
          <dt>{t('oversikt.kommune.formal')}</dt>
          <dd>{master.formal}</dd>
          <dt>{t('oversikt.kommune.resultat')}</dt>
          <dd>{master.resultat}</dd>
          <dt>{t('oversikt.kommune.hjemmel')}</dt>
          <dd>
            {master.hjemmel}
            {master.hjemler?.length ? (
              <>
                {` (${t('oversikt.kommune.lovdata')}: `}
                {master.hjemler.map((hjemmel, indeks) => (
                  <span key={hjemmel.eli}>
                    {indeks > 0 && ', '}
                    <a href={hjemmel.eli} target="_blank" rel="noreferrer">
                      {hjemmel.etikett}
                    </a>
                  </span>
                ))}
                )
              </>
            ) : null}
          </dd>
          {variasjon.length > 0 && (
            <>
              <dt>{t('oversikt.kommune.kan_variere')}</dt>
              <dd>{variasjon.join(' ')}</dd>
            </>
          )}
        </dl>
        <Feltstatuser master={master} />
        {tjeneste.lokaleRegler.length > 0 ? (
          <Flex direction="col" spacing={1} align="start">
            <Heading as="h4" size="xs">
              {t('oversikt.kommune.lokale_regler_i', { kommune: bilde.navn })}
            </Heading>
            <ul className={styles.lenkeliste}>
              {tjeneste.lokaleRegler.map((regel) => (
                <Regellenke key={`${regel.tittel}-${regel.kilde_url}`} regel={regel} />
              ))}
            </ul>
          </Flex>
        ) : (
          tjeneste.lokal && (
            <Typography variant="subtle" size="sm">
              {t('oversikt.kommune.ingen_lokale_regler', { kommune: bilde.navn })}
            </Typography>
          )
        )}
        {tjeneste.skjema.length > 0 && (
          <Flex direction="col" spacing={1} align="start">
            <Heading as="h4" size="xs">
              {t('oversikt.kommune.skjema')}
            </Heading>
            <Skjemaliste skjema={tjeneste.skjema} />
          </Flex>
        )}
        {tjeneste.tjenesteId && (
          <Link to={medMock(tjenesteSti(tjeneste.tjenesteId, tjeneste.gjelder[0]), search)}>
            {t('oversikt.kommune.se_i_oversikten')}
          </Link>
        )}
      </Flex>
    </details>
  );
};

const Malinger = ({ bilde }: { bilde: Kommunebilde }) => {
  const { t } = useTranslation();
  const rader: { felt: string; presisjon?: Presisjon }[] = [
    { felt: 'hjemmel', presisjon: bilde.maling.hjemmel },
    { felt: 'formal_resultat', presisjon: bilde.maling.formalResultat },
    { felt: 'niva', presisjon: bilde.maling.niva },
    { felt: 'skjema', presisjon: bilde.maling.skjema },
    { felt: 'lokale_regler', presisjon: bilde.maling.lokaleRegler },
  ];
  return (
    <table className={`ds-table ${styles.tabell}`} data-border="true" data-size="sm">
      <thead>
        <tr>
          <th>{t('oversikt.kommune.maling.felt')}</th>
          <th>{t('oversikt.kommune.maling.riktige')}</th>
          <th>{t('oversikt.kommune.maling.status')}</th>
        </tr>
      </thead>
      <tbody>
        {rader
          .filter((rad) => rad.presisjon)
          .map(({ felt, presisjon }) => (
            <tr key={felt}>
              <td>{t(`oversikt.kommune.maling.${felt}`)}</td>
              <td>
                {t('oversikt.kommune.maling.andel', {
                  riktige: presisjon?.riktige,
                  n: presisjon?.n,
                  prosent: prosent(presisjon),
                })}
              </td>
              <td>
                <Badge
                  label={t(`oversikt.kommune.maling.${presisjon?.over_terskel ? 'over' : 'under'}`)}
                  color={presisjon?.over_terskel ? 'success' : 'neutral'}
                  variant="tinted"
                  size="sm"
                />
              </td>
            </tr>
          ))}
      </tbody>
    </table>
  );
};

/** Kommunens lovpålagte tjenester for familien, hva som er likt overalt og lokalt, og tilleggstjenestene. */
export const KommuneSide = () => {
  const { t } = useTranslation();
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const kommunenummer = valgtKommune(search);
  const { data: bilde, isLoading, isError } = useKommunetjenester(kommunenummer);
  const { data: tilganger = [] } = useTilganger();
  usePageTitle({ baseTitle: bilde?.navn ?? t('oversikt.kommune.tittel') });
  useEffect(() => {
    if (bilde && hash.startsWith('#master-')) {
      visKort(decodeURIComponent(hash.slice(1)));
    }
  }, [bilde, hash]);

  const velgKommune = (nummer: string) => {
    const sti = medMock(PageRoutes.oversiktKommune, search);
    const skille = sti.includes('?') ? '&' : '?';
    navigate(nummer === kommunekobling.kommune.eksempelkommune ? sti : `${sti}${skille}kommune=${nummer}`);
  };

  if (isError) {
    return (
      <PageBase>
        <Alert variant="danger" heading={t('oversikt.kommune.feil')}>
          <a href={REGEL_IDE_KOMMUNETJENESTER} target="_blank" rel="noreferrer">
            {t('oversikt.kommune.kilde_lenke')}
          </a>
        </Alert>
      </PageBase>
    );
  }
  if (isLoading || !bilde) {
    return (
      <PageBase>
        <DashboardHeader loading />
      </PageBase>
    );
  }

  const lokale = bilde.tjenester.filter((tjeneste) => tjeneste.lokal);
  const like = bilde.tjenester.filter((tjeneste) => !tjeneste.lokal);
  const medRegler = lokale.filter((tjeneste) => tjeneste.lokaleRegler.length > 0);
  const utenRegler = lokale.filter((tjeneste) => tjeneste.lokaleRegler.length === 0);
  const omrader = [...new Set(bilde.tjenester.map((tjeneste) => tjeneste.master.omrade))];

  return (
    <PageBase>
      <DashboardHeader
        icon={{ name: bilde.navn, type: 'company' }}
        title={bilde.navn}
        description={t('oversikt.kommune.ingress')}
      />

      <Alert variant="info" heading={t('oversikt.kommune.forslag_tittel')}>
        <Flex direction="col" spacing={2} align="start">
          <Typography size="sm">
            {t('oversikt.kommune.forslag_tekst', {
              riktige: bilde.maling.hjemmel?.riktige,
              n: bilde.maling.hjemmel?.n,
            })}
          </Typography>
          <details className={styles.forklaring}>
            <summary>{t('oversikt.kommune.maling.vis')}</summary>
            <Malinger bilde={bilde} />
          </details>
          <Typography size="sm">
            {t('oversikt.kilde')}:{' '}
            <a href={REGEL_IDE_KOMMUNETJENESTER} target="_blank" rel="noreferrer">
              {t('oversikt.kommune.kilde_lenke')}
            </a>
            , <a href="https://data.norge.no/nlod/no/2.0">NLOD 2.0</a>
          </Typography>
          {bilde.eksempelFra && (
            <Typography variant="subtle" size="sm">
              {t('oversikt.kommune.eksempel', { kommune: bilde.navn, fra: bilde.eksempelFra })}
            </Typography>
          )}
          <label className={styles.kommunevalg}>
            <Typography as="span" size="sm">
              {t('oversikt.kommune.velg')}
            </Typography>
            <select value={bilde.kommunenummer} onChange={(hendelse) => velgKommune(hendelse.target.value)}>
              {bilde.kommuner.map((kommune) => (
                <option key={kommune.kommunenummer} value={kommune.kommunenummer}>
                  {kommune.kommunenummer === kommunekobling.kommune.eksempelkommune
                    ? `${kommunekobling.kommune.navn} (${kommune.navn})`
                    : kommune.navn}
                </option>
              ))}
            </select>
          </label>
        </Flex>
      </Alert>

      <Section spacing={4}>
        <Heading as="h2" size="lg">
          {t('oversikt.kommune.likt_og_lokalt')}
        </Heading>
        <Typography>
          {t('oversikt.kommune.likt_og_lokalt_tekst', {
            antall: bilde.tjenester.length,
            like: like.length,
            lokale: lokale.length,
            medRegler: medRegler.length,
            kommune: bilde.navn,
          })}
        </Typography>
        <div className={styles.toKolonner}>
          <Flex direction="col" spacing={2} align="start">
            <Heading as="h3" size="sm">
              {t('oversikt.kommune.lokalt_her', { kommune: bilde.navn })}
            </Heading>
            {medRegler.length === 0 && (
              <Typography size="sm">{t('oversikt.kommune.ingen_lokale', { kommune: bilde.navn })}</Typography>
            )}
            <ul className={styles.lenkeliste}>
              {medRegler.map((tjeneste) => (
                <li key={tjeneste.master.id}>
                  <Kortlenke id={`master-${tjeneste.master.id}`}>
                    <strong>{tjeneste.master.tittel}</strong>
                  </Kortlenke>
                  <ul className={styles.lenkeliste}>
                    {tjeneste.lokaleRegler.slice(0, 2).map((regel) => (
                      <Regellenke key={`${regel.tittel}-${regel.kilde_url}`} regel={regel} />
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            {utenRegler.length > 0 && (
              <Typography variant="subtle" size="sm">
                {t('oversikt.kommune.kan_variere_uten', {
                  tjenester: utenRegler.map((tjeneste) => tjeneste.master.tittel).join(', '),
                })}
              </Typography>
            )}
          </Flex>
          <Flex direction="col" spacing={2} align="start">
            <Heading as="h3" size="sm">
              {t('oversikt.kommune.likt_overalt')}
            </Heading>
            <ul className={styles.lenkeliste}>
              {like.map((tjeneste) => (
                <li key={tjeneste.master.id}>
                  <Kortlenke id={`master-${tjeneste.master.id}`}>{tjeneste.master.tittel}</Kortlenke>
                </li>
              ))}
            </ul>
          </Flex>
        </div>
      </Section>

      <Section spacing={4}>
        <Heading as="h2" size="lg">
          {t('oversikt.kommune.tjenester')}
        </Heading>
        <Typography>{t('oversikt.kommune.tjenester_tekst')}</Typography>
        {omrader.map((omrade) => (
          <Flex key={omrade} direction="col" spacing={2}>
            <Heading as="h3" size="sm">
              {omrade}
            </Heading>
            {bilde.tjenester
              .filter((tjeneste) => tjeneste.master.omrade === omrade)
              .map((tjeneste) => (
                <Tjenestekort key={tjeneste.master.id} tjeneste={tjeneste} bilde={bilde} tilganger={tilganger} />
              ))}
          </Flex>
        ))}
      </Section>

      <Section spacing={4}>
        <Heading as="h2" size="lg">
          {t('oversikt.kommune.tillegg')}
        </Heading>
        <Typography>{t('oversikt.kommune.tillegg_tekst', { kommune: bilde.navn })}</Typography>
        {bilde.tillegg.length === 0 && <Typography size="sm">{t('oversikt.kommune.ingen_tillegg')}</Typography>}
        <ul className={styles.tilleggsliste}>
          {bilde.tillegg.map((tillegg) => {
            const navn = tillegg.gjelder.map((aktorId) => kortnavn(tilganger, aktorId)).filter(Boolean);
            return (
              <li key={tillegg.type.id} className={styles.samtykkekort}>
                <div className={styles.samtykkehode}>
                  <strong>{tillegg.type.tittel}</strong>
                  <Badge label={tillegg.type.merke} color="neutral" variant="base" size="sm" />
                </div>
                {navn.length > 0 && (
                  <Typography size="sm">{t('oversikt.kommune.kan_passe', { navn: navn.join(' og ') })}</Typography>
                )}
                <Skjemaliste skjema={tillegg.skjema} />
              </li>
            );
          })}
        </ul>
      </Section>
    </PageBase>
  );
};
