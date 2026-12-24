import {
  Alert,
  Badge,
  Button,
  ButtonGroup,
  DashboardHeader,
  Flex,
  Heading,
  List,
  ListItem,
  PageBase,
  Section,
  Typography,
} from '@altinn/altinn-components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useParams } from 'react-router';
import type { Katalogfelt, Utfall, Vilkar } from '../../../../oversikt-api/src/typer.ts';
import { gruppesvar, vilkarsgrupper } from '../../../../oversikt-api/src/vilkar.ts';
import { useTjeneste, useTjenestevurdering } from '../../api/oversikt.ts';
import { usePageTitle } from '../../hooks/usePageTitle.ts';
import { aktorSti, medMock, statusBadge } from './felles.ts';
import { HandlingKnapp } from './HandlingKnapp.tsx';
import { Kommunevariasjon } from './Kommunevariasjon.tsx';
import styles from './oversikt.module.css';
import { Katalogdetaljer, Kontaktpunkt, KravHjemler, Tjenestekilde } from './Tjenestekilde.tsx';

const dekningsfarge: Record<Katalogfelt['dekning'], 'success' | 'warning' | 'danger' | 'neutral'> = {
  ja: 'success',
  sjelden: 'warning',
  nei: 'danger',
  'utenfor-katalogen': 'neutral',
};

const utfallsfarge: Record<Utfall, 'success' | 'warning' | 'danger' | 'neutral'> = {
  oppfylt: 'success',
  kanskje: 'warning',
  'ikke-oppfylt': 'danger',
  'ikke-vurdert': 'neutral',
};

const vilkarsfarge: Record<Vilkar['oppfylt'], 'success' | 'warning' | 'danger'> = {
  ja: 'success',
  ukjent: 'warning',
  nei: 'danger',
};

/** En tjeneste slik innbyggeren ser den, og hvilke av feltene som finnes i tjenestekatalogen i dag. */
export const TjenesteSide = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();
  const params = useParams();
  const tjenesteId = decodeURIComponent(params.tjenesteId ?? '');
  const aktorId = params.aktorId ? decodeURIComponent(params.aktorId) : undefined;
  const { data: tjeneste, isLoading, isError } = useTjeneste(tjenesteId);
  const { data: vurdering } = useTjenestevurdering(aktorId, tjenesteId);
  const [visKatalog, setVisKatalog] = useState(false);
  usePageTitle({ baseTitle: tjeneste?.tittel ?? t('oversikt.tjenester') });

  if (isError) {
    return (
      <PageBase>
        <Alert variant="danger" heading={t('oversikt.feil.tittel')} message={t('oversikt.feil.tekst')} />
      </PageBase>
    );
  }
  if (isLoading || !tjeneste) {
    return (
      <PageBase>
        <DashboardHeader loading />
      </PageBase>
    );
  }

  return (
    <PageBase>
      {aktorId && (
        <Flex>
          <Button variant="ghost" size="sm" onClick={() => navigate(medMock(aktorSti(aktorId), search))}>
            {t('oversikt.tilbake', { navn: vurdering?.aktor.navn ?? t('oversikt.tittel') })}
          </Button>
        </Flex>
      )}
      <DashboardHeader title={tjeneste.tittel} description={tjeneste.beskrivelse}>
        <Typography variant="subtle" size="sm">
          {t('oversikt.ansvarlig')}: {tjeneste.ansvarlig}
        </Typography>
      </DashboardHeader>
      <Tjenestekilde tjeneste={tjeneste} />

      {tjeneste.katalogdekning?.length ? (
        <ButtonGroup size="sm">
          <Button
            variant={visKatalog ? 'tinted' : 'solid'}
            aria-pressed={!visKatalog}
            onClick={() => setVisKatalog(false)}
          >
            {t('oversikt.tjeneste.for_innbygger')}
          </Button>
          <Button
            variant={visKatalog ? 'solid' : 'tinted'}
            aria-pressed={visKatalog}
            onClick={() => setVisKatalog(true)}
          >
            {t('oversikt.tjeneste.fra_katalogen')}
          </Button>
        </ButtonGroup>
      ) : null}

      {visKatalog ? (
        <Section spacing={4}>
          <Heading as="h2" size="lg">
            {t('oversikt.tjeneste.katalog_tittel')}
          </Heading>
          <Typography>{t('oversikt.tjeneste.katalog_ingress')}</Typography>
          <Alert variant="info" heading={t('oversikt.tjeneste.katalog_status')} />
          <table className={`ds-table ${styles.tabell}`} data-border="true">
            <thead>
              <tr>
                <th>{t('oversikt.tjeneste.visning')}</th>
                <th>{t('oversikt.tjeneste.felt')}</th>
                <th>{t('oversikt.tjeneste.dekning')}</th>
              </tr>
            </thead>
            <tbody>
              {(tjeneste.katalogdekning ?? []).map((felt) => (
                <tr key={felt.visning}>
                  <td>{felt.visning}</td>
                  <td>{felt.felt}</td>
                  <td>
                    <Badge
                      label={t(`oversikt.dekning.${felt.dekning}`)}
                      color={dekningsfarge[felt.dekning]}
                      variant="tinted"
                      size="sm"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      ) : (
        <Flex direction="col" spacing={6}>
          {vurdering && (
            <Section spacing={4}>
              <Flex justify="between" align="center" spacing="sm" className={styles.wrap}>
                <Heading as="h2" size="lg">
                  {t('oversikt.tjeneste.gjelder', { navn: vurdering.aktor.navn.split(' ')[0] })}
                </Heading>
                <Badge {...statusBadge(vurdering.status, t)} />
              </Flex>
              <Typography>{vurdering.sammendrag}</Typography>
              {vurdering.utfall && (
                <Flex align="center" spacing="sm" className={styles.wrap}>
                  <Badge
                    label={t(`oversikt.utfall.${vurdering.utfall}`)}
                    color={utfallsfarge[vurdering.utfall]}
                    variant="base"
                    size="sm"
                  />
                  {vurdering.vilkar?.length ? (
                    <Typography size="sm">
                      {t('oversikt.vilkar.telling', {
                        oppfylt: vilkarsgrupper(vurdering.vilkar).filter((gruppe) => gruppesvar(gruppe) === 'ja')
                          .length,
                        antall: vilkarsgrupper(vurdering.vilkar).length,
                      })}
                    </Typography>
                  ) : null}
                </Flex>
              )}
              {vurdering.grunnlag && (
                <Typography variant="subtle" size="sm">
                  {t(`oversikt.grunnlag.${vurdering.grunnlag.type}`, { eier: vurdering.grunnlag.regeleier })}
                </Typography>
              )}
              <Kommunevariasjon tjenesteId={tjeneste.id} vurdert={Boolean(vurdering.utfall)} />
              {vurdering.vilkar?.length ? (
                <>
                  <Heading as="h3" size="sm">
                    {t('oversikt.vilkar.tittel')}
                  </Heading>
                  <table className={`ds-table ${styles.tabell}`} data-border="true">
                    <thead>
                      <tr>
                        <th>{t('oversikt.vilkar.vilkar')}</th>
                        <th>{t('oversikt.vilkar.oppfylt')}</th>
                        <th>{t('oversikt.vilkar.bygger_pa')}</th>
                        <th>{t('oversikt.vilkar.hjemmel')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vurdering.vilkar.map((vilkar) => (
                        <tr key={vilkar.tekst}>
                          <td>
                            {vilkar.tekst}
                            {vilkar.alternativ && (
                              <Typography variant="subtle" size="xs">
                                {t('oversikt.vilkar.alternativ')}
                              </Typography>
                            )}
                          </td>
                          <td>
                            <Badge
                              label={t(`oversikt.vilkar.svar.${vilkar.oppfylt}`)}
                              color={vilkarsfarge[vilkar.oppfylt]}
                              variant="tinted"
                              size="sm"
                            />
                          </td>
                          <td>{vilkar.opplysning}</td>
                          <td>
                            {vilkar.hjemmel?.uri ? (
                              <a href={vilkar.hjemmel.uri} target="_blank" rel="noreferrer">
                                {vilkar.hjemmel.tekst}
                              </a>
                            ) : (
                              vilkar.hjemmel?.tekst
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              ) : null}
              {vurdering.mangler?.length ? (
                <>
                  <Heading as="h3" size="sm">
                    {t('oversikt.mangler.tittel')}
                  </Heading>
                  <List>
                    {vurdering.mangler.map((mangel) => (
                      <ListItem
                        key={mangel.opplysning}
                        id={mangel.opplysning}
                        title={mangel.opplysning}
                        description={[mangel.hvorfor, mangel.hvordan].filter(Boolean).join(' ')}
                      />
                    ))}
                  </List>
                </>
              ) : null}
              {vurdering.kjenteOpplysninger?.length ? (
                <>
                  <Heading as="h3" size="sm">
                    {t('oversikt.tjeneste.kjent')}
                  </Heading>
                  <table className={`ds-table ${styles.tabell}`} data-border="true">
                    <thead>
                      <tr>
                        <th>{t('oversikt.tjeneste.opplysning')}</th>
                        <th>{t('oversikt.tjeneste.verdi')}</th>
                        <th>{t('oversikt.kilde')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vurdering.kjenteOpplysninger.map((kjent) => (
                        <tr key={kjent.opplysning}>
                          <td>{kjent.opplysning}</td>
                          <td>{kjent.verdi}</td>
                          <td>{kjent.kilde}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              ) : null}
              {vurdering.merknad && (
                <Alert
                  variant={vurdering.merknad.alvorlighet === 'advarsel' ? 'warning' : 'info'}
                  heading={vurdering.merknad.tekst}
                >
                  <ButtonGroup wrap size="sm">
                    {(vurdering.handlinger ?? []).map((handling) => (
                      <HandlingKnapp key={handling.tittel} handling={handling} aktorId={aktorId} />
                    ))}
                  </ButtonGroup>
                </Alert>
              )}
            </Section>
          )}
          {!vurdering && <Kommunevariasjon tjenesteId={tjeneste.id} />}
          {tjeneste.krav?.length ? (
            <Section spacing={4}>
              <Heading as="h2" size="lg">
                {t('oversikt.tjeneste.krav')}
              </Heading>
              {tjeneste.krav.some((krav) => krav.hjemler?.length) ? (
                <table className={`ds-table ${styles.tabell}`} data-border="true">
                  <thead>
                    <tr>
                      <th>{t('oversikt.vilkar.vilkar')}</th>
                      <th>{t('oversikt.vilkar.hjemmel')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tjeneste.krav.map((krav) => (
                      <tr key={krav.uri ?? krav.tittel}>
                        <td>
                          <strong>{krav.tittel}</strong>
                          {krav.beskrivelse && <Typography size="sm">{krav.beskrivelse}</Typography>}
                        </td>
                        <td>
                          <KravHjemler regler={krav.hjemler} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <List>
                  {tjeneste.krav.map((krav) => (
                    <ListItem key={krav.tittel} id={krav.tittel} title={krav.tittel} description={krav.beskrivelse} />
                  ))}
                </List>
              )}
            </Section>
          ) : null}
          {tjeneste.resultat && (
            <Section spacing={2}>
              <Heading as="h2" size="lg">
                {t('oversikt.tjeneste.resultat')}
              </Heading>
              <Typography>{tjeneste.resultat}</Typography>
            </Section>
          )}
          <Katalogdetaljer tjeneste={tjeneste} />
          {tjeneste.relaterte?.length ? (
            <Section spacing={4}>
              <Heading as="h2" size="lg">
                {t('oversikt.tjeneste.relaterte')}
              </Heading>
              <List>
                {tjeneste.relaterte.map((relatert) => (
                  <ListItem
                    key={relatert.tittel}
                    id={relatert.tittel}
                    title={relatert.tittel}
                    description={relatert.relasjon}
                  />
                ))}
              </List>
            </Section>
          ) : null}
          {tjeneste.kontaktpunkt && (
            <Typography variant="subtle" size="sm">
              {t('oversikt.tjeneste.kontakt')}: <Kontaktpunkt tekst={tjeneste.kontaktpunkt} />
            </Typography>
          )}
        </Flex>
      )}
    </PageBase>
  );
};
