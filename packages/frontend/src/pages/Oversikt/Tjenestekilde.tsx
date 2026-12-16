import { Badge, Flex, Heading, Section, Typography } from '@altinn/altinn-components';
import { useTranslation } from 'react-i18next';
import type { Myndighet, Rettsregel, Tjeneste } from '../../../../oversikt-api/src/typer.ts';
import styles from './oversikt.module.css';

const NLOD = 'http://publications.europa.eu/resource/authority/licence/NLOD_2_0';

/** Lisensen som navn og lenke til lisensteksten. NLOD 2.0 har en lesbar side hos Digdir. */
export const lisens = (uri?: string) =>
  uri === NLOD
    ? { navn: 'NLOD 2.0', href: 'https://data.norge.no/nlod/no/2.0' }
    : uri
      ? { navn: uri, href: uri }
      : undefined;

const erLenke = (tekst?: string) => Boolean(tekst && /^https?:\/\//.test(tekst));

export const Lovlenke = ({ regel }: { regel: Rettsregel }) =>
  regel.uri ? (
    <a href={regel.uri} target="_blank" rel="noreferrer" title={regel.eId}>
      {regel.tekst}
    </a>
  ) : (
    regel.tekst
  );

const Lovlenker = ({ regler }: { regler?: Rettsregel[] }) => (
  <>
    {(regler ?? []).map((regel, indeks) => (
      <span key={`${regel.tekst}-${regel.eId ?? indeks}`}>
        {indeks > 0 && ', '}
        <Lovlenke regel={regel} />
      </span>
    ))}
  </>
);

/** «Kilde: åpen tjenestekatalog (regel-ide), NLOD 2.0» for katalogtjenester, «Lokal oppføring» for de andre. */
export const Tjenestekilde = ({ tjeneste }: { tjeneste: Tjeneste }) => {
  const { t } = useTranslation();
  const { opphav } = tjeneste;
  if (opphav?.type === 'katalog') {
    const lisensen = lisens(opphav.lisens);
    return (
      <Flex direction="col" spacing={1}>
        <Typography size="sm">
          {t('oversikt.kilde')}:{' '}
          <a href={tjeneste.katalogUri ?? opphav.katalog} target="_blank" rel="noreferrer">
            {t('oversikt.tjeneste.apen_katalog')}
          </a>
          {lisensen && (
            <>
              ,{' '}
              <a href={lisensen.href} target="_blank" rel="noreferrer">
                {lisensen.navn}
              </a>
            </>
          )}
        </Typography>
        {opphav.hentet && (
          <Typography variant="subtle" size="xs">
            {t('oversikt.tjeneste.katalog_hentet', {
              versjon: opphav.versjon ?? '–',
              hentet: new Date(opphav.hentet).toLocaleDateString('nb-NO'),
            })}
          </Typography>
        )}
      </Flex>
    );
  }
  return (
    <Flex align="center" spacing="sm" className={styles.wrap}>
      <Badge label={t('oversikt.tjeneste.lokal')} color="neutral" variant="tinted" size="sm" />
      <Typography variant="subtle" size="sm">
        {t('oversikt.tjeneste.lokal_forklaring')}
      </Typography>
    </Flex>
  );
};

const Myndighetstabell = ({ myndigheter }: { myndigheter: Myndighet[] }) => {
  const { t } = useTranslation();
  return (
    <table className={`ds-table ${styles.tabell}`} data-border="true">
      <thead>
        <tr>
          <th>{t('oversikt.tjeneste.virksomhet')}</th>
          <th>{t('oversikt.tjeneste.rolle')}</th>
          <th>{t('oversikt.vilkar.hjemmel')}</th>
        </tr>
      </thead>
      <tbody>
        {myndigheter.map((myndighet, indeks) => (
          <tr key={`${myndighet.uri ?? myndighet.navn}-${myndighet.type ?? ''}-${indeks}`}>
            <td>
              {myndighet.navn}
              {myndighet.orgnr && (
                <Typography variant="subtle" size="xs">
                  {t('oversikt.tjeneste.orgnr', { orgnr: myndighet.orgnr })}
                </Typography>
              )}
            </td>
            <td>{myndighet.gjelder}</td>
            <td>{myndighet.hjemmel && <Lovlenke regel={myndighet.hjemmel} />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

/** Det katalogen har i tillegg til navn og beskrivelse: hjemmel, ansvar, klage, kanaler og kjente hull. */
export const Katalogdetaljer = ({ tjeneste }: { tjeneste: Tjeneste }) => {
  const { t } = useTranslation();
  return (
    <>
      {tjeneste.hjemler?.length ? (
        <Section spacing={2}>
          <Heading as="h2" size="lg">
            {t('oversikt.tjeneste.hjemmel')}
          </Heading>
          <Typography>
            <Lovlenker regler={tjeneste.hjemler} />
          </Typography>
        </Section>
      ) : null}
      {tjeneste.kanaler?.length ? (
        <Section spacing={2}>
          <Heading as="h2" size="lg">
            {t('oversikt.tjeneste.kanaler')}
          </Heading>
          <ul>
            {tjeneste.kanaler.map((kanal, indeks) => (
              <li key={`${kanal.url ?? kanal.kanal}-${indeks}`}>
                {kanal.tittel && <strong>{kanal.tittel}: </strong>}
                {kanal.url ? (
                  <a href={kanal.url} target="_blank" rel="noreferrer">
                    {kanal.kanal ?? kanal.url}
                  </a>
                ) : (
                  kanal.kanal
                )}
                {kanal.hjemler?.length ? (
                  <Typography variant="subtle" size="xs">
                    <Lovlenker regler={kanal.hjemler} />
                  </Typography>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {tjeneste.ansvarlige?.length ? (
        <Section spacing={2}>
          <Heading as="h2" size="lg">
            {t('oversikt.tjeneste.ansvar')}
          </Heading>
          <Myndighetstabell myndigheter={tjeneste.ansvarlige} />
        </Section>
      ) : null}
      {tjeneste.klageinstanser?.length ? (
        <Section spacing={2}>
          <Heading as="h2" size="lg">
            {t('oversikt.tjeneste.klage')}
          </Heading>
          <Myndighetstabell myndigheter={tjeneste.klageinstanser} />
        </Section>
      ) : null}
      {tjeneste.kjenteHull?.length ? (
        <Section spacing={2}>
          <Heading as="h2" size="sm">
            {t('oversikt.tjeneste.kjente_hull')}
          </Heading>
          <ul>
            {tjeneste.kjenteHull.map((hull) => (
              <li key={hull}>
                <Typography variant="subtle" size="sm">
                  {hull}
                </Typography>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </>
  );
};

/** Kontaktpunktet som lenke når katalogen gir en adresse, ellers som tekst. */
export const Kontaktpunkt = ({ tekst }: { tekst: string }) =>
  erLenke(tekst) ? (
    <a href={tekst} target="_blank" rel="noreferrer">
      {tekst}
    </a>
  ) : (
    tekst
  );

export const KravHjemler = Lovlenker;
