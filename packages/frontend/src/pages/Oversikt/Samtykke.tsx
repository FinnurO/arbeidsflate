import {
  Alert,
  Badge,
  Button,
  ButtonGroup,
  DashboardHeader,
  Heading,
  PageBase,
  Section,
  Typography,
} from '@altinn/altinn-components';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import type { Klient, Omfang, Samtykkevisning } from '../../../../oversikt-api/src/typer.ts';
import {
  giSamtykke,
  trekkSamtykke,
  useDomenetyper,
  useKlienter,
  useSamtykker,
  useTilganger,
} from '../../api/oversikt.ts';
import { usePageTitle } from '../../hooks/usePageTitle.ts';
import { PageRoutes } from '../routes.ts';
import { formaterDato, medMock } from './felles.ts';
import styles from './oversikt.module.css';

const flatesti = (klient: Klient) => `${PageRoutes.flater}/${klient.id}`;

/** Leselige linjer for et omfang: livssituasjoner, opplysningstyper og kalender. */
const useOmfangstekst = () => {
  const { t } = useTranslation();
  const { data: domenetyper = [] } = useDomenetyper();
  return (omfang: Omfang) => {
    const domene = (id: string) =>
      domenetyper.find((type) => type.id === id)?.tittel ?? t(`oversikt.domene.${id}`, { defaultValue: id });
    return [
      ...(omfang.livssituasjoner ?? []).map((type) =>
        t('oversikt.samtykke.omfang_livssituasjon', {
          navn: t(`oversikt.livssituasjon.${type}`, { defaultValue: type }),
        }),
      ),
      ...(omfang.domener ?? []).map(domene),
      ...(omfang.kalender ? [t('oversikt.samtykke.omfang_kalender')] : []),
    ];
  };
};

const somListe = (verdi: string | null) => (verdi ? verdi.split(',').filter(Boolean) : undefined);

/**
 * /oversikt/samtykke: en privat flate ber om samtykke. Den innloggede ser hvem som spør, hva de vil se, hvorfor
 * og hvor lenge, og gir eller avslår. Samtykket gis alltid her, i den offentlige flaten.
 */
export const SamtykkeSide = () => {
  const { t } = useTranslation();
  const { search } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const parametre = new URLSearchParams(search);
  const { data: klienter, isLoading } = useKlienter();
  const { data: tilganger = [] } = useTilganger();
  const omfangstekst = useOmfangstekst();
  const [feil, setFeil] = useState<string>();
  const [sender, setSender] = useState(false);
  usePageTitle({ baseTitle: t('oversikt.samtykke.tittel') });

  const klient = klienter?.find((kandidat) => kandidat.id === parametre.get('klient'));
  const tilgang = tilganger.find((kandidat) => kandidat.aktor.id === parametre.get('aktor'));
  const retning = parametre.get('retning') === 'inn' ? 'inn' : 'ut';
  const omfang: Omfang = {
    livssituasjoner: somListe(parametre.get('livssituasjoner')),
    domener: somListe(parametre.get('domener')),
    kalender: parametre.get('kalender') === '1',
  };
  const formal = parametre.get('formal') ?? '';
  const utloper = parametre.get('utloper') ?? undefined;
  const tilbake = parametre.get('tilbake') ?? (klient ? flatesti(klient) : PageRoutes.oversiktDeling);
  const ga = (sti: string) => navigate(medMock(sti, search));

  if (isLoading) {
    return (
      <PageBase>
        <DashboardHeader loading />
      </PageBase>
    );
  }
  if (!klient || !tilgang || klient.grunnlag !== 'samtykke') {
    return (
      <PageBase>
        <Alert
          variant="danger"
          heading={t('oversikt.samtykke.ugyldig_tittel')}
          message={t('oversikt.samtykke.ugyldig_tekst')}
        />
      </PageBase>
    );
  }

  const godta = async () => {
    setSender(true);
    setFeil(undefined);
    try {
      await giSamtykke({ klient: klient.id, aktor: tilgang.aktor.id, omfang, formal, utloper, retning });
      await queryClient.invalidateQueries();
      ga(tilbake);
    } catch (error) {
      setFeil(error instanceof Error ? error.message : String(error));
      setSender(false);
    }
  };

  return (
    <PageBase>
      <DashboardHeader
        icon={{ name: klient.navn, type: 'company' }}
        title={t('oversikt.samtykke.ber_om', { klient: klient.navn })}
        description={klient.beskrivelse}
      />

      <Section spacing={3} className={styles.samtykkeboks}>
        {retning === 'ut' ? (
          <>
            <Heading as="h2" size="md">
              {t('oversikt.samtykke.hva_ut', { klient: klient.navn, aktor: tilgang.aktor.navn })}
            </Heading>
            <ul className={styles.samtykkeliste}>
              {omfangstekst(omfang).map((linje) => (
                <li key={linje}>
                  <Typography size="sm">{linje}</Typography>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <Heading as="h2" size="md">
              {t('oversikt.samtykke.hva_inn', { klient: klient.navn })}
            </Heading>
            <Typography size="sm">{t('oversikt.samtykke.inn_forklaring', { klient: klient.navn })}</Typography>
          </>
        )}

        <dl className={styles.samtykkefakta}>
          <dt>{t('oversikt.samtykke.formal')}</dt>
          <dd>{formal}</dd>
          <dt>{t('oversikt.samtykke.hvem')}</dt>
          <dd>
            {klient.virksomhet.virksomhet}
            {klient.eksempler?.length
              ? ` (${t('oversikt.samtykke.eksempel', { eksempler: klient.eksempler.map((eksempel) => eksempel.navn).join(', ') })})`
              : ''}
          </dd>
          <dt>{t('oversikt.samtykke.varighet')}</dt>
          <dd>
            {utloper
              ? t('oversikt.samtykke.til_dato', { dato: formaterDato(utloper) })
              : t('oversikt.samtykke.til_du_trekker')}
          </dd>
          {tilgang.rolle !== 'selv' && (
            <>
              <dt>{t('oversikt.samtykke.paa_vegne')}</dt>
              <dd>{`${tilgang.aktor.navn} · ${tilgang.rolletekst ?? tilgang.rolle}`}</dd>
            </>
          )}
        </dl>

        {retning === 'ut' && (
          <Alert
            variant="info"
            heading={t('oversikt.samtykke.ser_ikke_tittel')}
            message={t('oversikt.samtykke.ser_ikke')}
          />
        )}
        {feil && <Alert variant="danger" heading={t('oversikt.samtykke.feil')} message={feil} />}

        <ButtonGroup>
          <Button onClick={godta} disabled={sender}>
            {t('oversikt.samtykke.godta')}
          </Button>
          <Button variant="outline" onClick={() => ga(tilbake)}>
            {t('oversikt.samtykke.avbryt')}
          </Button>
        </ButtonGroup>
        <Typography size="xs" variant="subtle">
          {t('oversikt.samtykke.trekk_tilbake_info')}{' '}
          <Link to={medMock(PageRoutes.oversiktDeling, search)}>{t('oversikt.deling.tittel')}</Link>
        </Typography>
      </Section>
    </PageBase>
  );
};

const statusfarge = { aktiv: 'success', trukket: 'neutral', utlopt: 'neutral' } as const;

/** Ett samtykke: hvem, hva, hvorfor, hvor lenge, og knapper for å åpne flaten og trekke tilbake. */
const Samtykkekort = ({ samtykke, onTrekk }: { samtykke: Samtykkevisning; onTrekk?: () => void }) => {
  const { t } = useTranslation();
  const { search } = useLocation();
  const navigate = useNavigate();
  const omfangstekst = useOmfangstekst();
  const hva =
    samtykke.retning === 'inn'
      ? t('oversikt.deling.inn_hva', { klient: samtykke.klientinfo.navn })
      : `${samtykke.aktorNavn}: ${omfangstekst(samtykke.omfang).join(', ')}`;
  return (
    <li className={styles.samtykkekort}>
      <div className={styles.samtykkehode}>
        <Typography size="md">
          <strong>{samtykke.klientinfo.navn}</strong>
        </Typography>
        <Badge label={t(`oversikt.deling.status.${samtykke.status}`)} color={statusfarge[samtykke.status]} size="sm" />
      </div>
      <Typography size="sm">{hva}</Typography>
      <Typography size="xs" variant="subtle">
        {`${t('oversikt.samtykke.formal')}: ${samtykke.formal}`}
      </Typography>
      <Typography size="xs" variant="subtle">
        {[
          t('oversikt.deling.gitt', { dato: formaterDato(samtykke.gitt) }),
          samtykke.trukket && t('oversikt.deling.trukket', { dato: formaterDato(samtykke.trukket) }),
          !samtykke.trukket &&
            samtykke.utloper &&
            t(samtykke.status === 'utlopt' ? 'oversikt.deling.utlopt' : 'oversikt.deling.utloper', {
              dato: formaterDato(samtykke.utloper),
            }),
        ]
          .filter(Boolean)
          .join(' · ')}
      </Typography>
      <ButtonGroup size="sm">
        <Button variant="outline" size="sm" onClick={() => navigate(medMock(flatesti(samtykke.klientinfo), search))}>
          {t('oversikt.deling.apne', { klient: samtykke.klientinfo.navn })}
        </Button>
        {onTrekk && (
          <Button variant="ghost" size="sm" onClick={onTrekk}>
            {t('oversikt.deling.trekk')}
          </Button>
        )}
      </ButtonGroup>
    </li>
  );
};

/** Nøkkelen samtykkelageret i mocken bruker (src/mocks/oversikt/samtykkelager.ts). */
const DEMONOKKEL = '-demo-';

/** /oversikt/deling: hvem som ser opplysningene, med hjemmel eller samtykke, og historikken. */
export const DelingSide = () => {
  const { t } = useTranslation();
  const { search } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: samtykker = [], isLoading } = useSamtykker();
  const { data: klienter = [] } = useKlienter();
  usePageTitle({ baseTitle: t('oversikt.deling.tittel') });

  const trekk = async (id: string) => {
    await trekkSamtykke(id);
    await queryClient.invalidateQueries();
  };
  // Nullstiller samtykkene og det demoappene har lagret (avtaler, utkast, utlegg). Alle nøklene har «-demo-» i navnet.
  const nullstill = async () => {
    for (const nokkel of Object.keys(window.localStorage).filter((navn) => navn.includes(DEMONOKKEL))) {
      window.localStorage.removeItem(nokkel);
    }
    await queryClient.invalidateQueries();
  };

  const aktive = samtykker.filter((samtykke) => samtykke.status === 'aktiv');
  const ut = aktive.filter((samtykke) => samtykke.retning === 'ut');
  const inn = aktive.filter((samtykke) => samtykke.retning === 'inn');
  const historikk = samtykker.filter((samtykke) => samtykke.status !== 'aktiv');
  const offentlige = klienter.filter((klient) => klient.grunnlag === 'hjemmel');
  const ukoblede = klienter.filter(
    (klient) => klient.grunnlag === 'samtykke' && !aktive.some((samtykke) => samtykke.klient === klient.id),
  );

  return (
    <PageBase>
      <DashboardHeader
        icon={{ name: t('oversikt.deling.tittel'), type: 'person' }}
        title={t('oversikt.deling.tittel')}
        description={t('oversikt.deling.ingress')}
      />

      <Section spacing={3}>
        <Heading as="h2" size="lg">
          {t('oversikt.deling.private')}
        </Heading>
        <Typography size="sm" variant="subtle">
          {t('oversikt.deling.private_tekst')}
        </Typography>
        {isLoading ? null : ut.length ? (
          <ul className={styles.samtykker}>
            {ut.map((samtykke) => (
              <Samtykkekort key={samtykke.id} samtykke={samtykke} onTrekk={() => trekk(samtykke.id)} />
            ))}
          </ul>
        ) : (
          <Typography size="sm">{t('oversikt.deling.ingen')}</Typography>
        )}
      </Section>

      <Section spacing={3}>
        <Heading as="h2" size="lg">
          {t('oversikt.deling.inn')}
        </Heading>
        <Typography size="sm" variant="subtle">
          {t('oversikt.deling.inn_tekst')}
        </Typography>
        {inn.length ? (
          <ul className={styles.samtykker}>
            {inn.map((samtykke) => (
              <Samtykkekort key={samtykke.id} samtykke={samtykke} onTrekk={() => trekk(samtykke.id)} />
            ))}
          </ul>
        ) : (
          <Typography size="sm">{t('oversikt.deling.ingen_inn')}</Typography>
        )}
      </Section>

      <Section spacing={3}>
        <Heading as="h2" size="lg">
          {t('oversikt.deling.offentlige')}
        </Heading>
        <Typography size="sm" variant="subtle">
          {t('oversikt.deling.offentlige_tekst')}
        </Typography>
        <ul className={styles.samtykker}>
          {offentlige.map((klient) => (
            <li key={klient.id} className={styles.samtykkekort}>
              <Typography size="md">
                <strong>{klient.navn}</strong>
              </Typography>
              <Typography size="sm">{klient.hjemmel}</Typography>
              <ButtonGroup size="sm">
                <Button variant="outline" size="sm" onClick={() => navigate(medMock(flatesti(klient), search))}>
                  {t('oversikt.deling.apne', { klient: klient.navn })}
                </Button>
              </ButtonGroup>
            </li>
          ))}
        </ul>
      </Section>

      {ukoblede.length > 0 && (
        <Section spacing={3}>
          <Heading as="h2" size="lg">
            {t('oversikt.deling.kan_kobles')}
          </Heading>
          <ul className={styles.samtykker}>
            {ukoblede.map((klient) => (
              <li key={klient.id} className={styles.samtykkekort}>
                <Typography size="md">
                  <strong>{klient.navn}</strong>
                </Typography>
                <Typography size="sm">{klient.beskrivelse}</Typography>
                <ButtonGroup size="sm">
                  <Button variant="outline" size="sm" onClick={() => navigate(medMock(flatesti(klient), search))}>
                    {t('oversikt.deling.apne', { klient: klient.navn })}
                  </Button>
                </ButtonGroup>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {historikk.length > 0 && (
        <Section spacing={3}>
          <Heading as="h2" size="lg">
            {t('oversikt.deling.historikk')}
          </Heading>
          <ul className={styles.samtykker}>
            {historikk.map((samtykke) => (
              <Samtykkekort key={samtykke.id} samtykke={samtykke} />
            ))}
          </ul>
        </Section>
      )}

      <Section spacing={2}>
        <ButtonGroup size="sm">
          <Button variant="outline" size="sm" onClick={() => navigate(medMock(PageRoutes.flater, search))}>
            {t('oversikt.deling.alle_flater')}
          </Button>
          <Button variant="ghost" size="sm" onClick={nullstill}>
            {t('oversikt.deling.nullstill')}
          </Button>
        </ButtonGroup>
      </Section>
    </PageBase>
  );
};
