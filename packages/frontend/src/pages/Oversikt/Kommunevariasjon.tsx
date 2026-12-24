import { Alert, Badge, Flex, Typography } from '@altinn/altinn-components';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useKommunevariasjon } from '../../api/kommune.ts';
import { PageRoutes } from '../routes.ts';
import { medMock } from './felles.ts';
import { nivafarge, Regellenke } from './Kommune.tsx';
import styles from './oversikt.module.css';

/**
 * «Vilkårene kan variere i Lykke kommune» på tjenestesiden, når tjenesten svarer til en kommunal master som regel-ide
 * har merket som lokal. Med `vurdert` sier den også at vurderingen bygger på de nasjonale vilkårene.
 */
export const Kommunevariasjon = ({ tjenesteId, vurdert }: { tjenesteId: string; vurdert?: boolean }) => {
  const { t } = useTranslation();
  const { search } = useLocation();
  const { bilde, variasjon } = useKommunevariasjon(tjenesteId);
  if (!bilde || !variasjon) {
    return null;
  }
  const { master, lokaleRegler } = variasjon;
  const hva = master.lokalt_skjonn ?? master.hjemmel_lokal_forskrift;
  return (
    <Alert variant="warning" heading={t('oversikt.kommune.varierer', { kommune: bilde.navn })}>
      <Flex direction="col" spacing={2} align="start">
        <Flex spacing="xs" align="center" className={styles.wrap}>
          <Badge
            label={t(`oversikt.kommune.niva.${master.niva}`)}
            color={nivafarge[master.niva]}
            variant="tinted"
            size="sm"
          />
          <Typography size="sm">{master.tittel}</Typography>
        </Flex>
        {hva && <Typography size="sm">{t('oversikt.kommune.hva_varierer', { hva })}</Typography>}
        {vurdert && (
          <Typography size="sm">{t('oversikt.kommune.vurdering_nasjonal', { kommune: bilde.navn })}</Typography>
        )}
        {lokaleRegler.length > 0 ? (
          <ul className={styles.lenkeliste}>
            {lokaleRegler.slice(0, 3).map((regel) => (
              <Regellenke key={`${regel.tittel}-${regel.kilde_url}`} regel={regel} />
            ))}
          </ul>
        ) : (
          <Typography size="sm">{t('oversikt.kommune.ingen_lokale_regler', { kommune: bilde.navn })}</Typography>
        )}
        <Typography variant="subtle" size="xs">
          {t('oversikt.kommune.forslag_kort')}{' '}
          <Link to={`${medMock(PageRoutes.oversiktKommune, search)}#master-${master.id}`}>
            {t('oversikt.kommune.se_alle', { kommune: bilde.navn })}
          </Link>
        </Typography>
      </Flex>
    </Alert>
  );
};
