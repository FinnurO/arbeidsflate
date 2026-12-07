import { Avatar, Badge, Typography } from '@altinn/altinn-components';
import { useTranslation } from 'react-i18next';
import type { Involvert } from '../../../../oversikt-api/src/typer.ts';
import { HandlingKnapp } from './HandlingKnapp.tsx';
import styles from './oversikt.module.css';

const tilstandsfarge = { ferdig: 'success', venter: 'warning', info: 'neutral' } as const;

/**
 * Personene rundt aktøren. Sidekolonnen er smal, så navn og beskrivelse får hele bredden,
 * og merke og handling legges under i stedet for ved siden av.
 */
export const Involverte = ({ involverte, aktorId }: { involverte: Involvert[]; aktorId: string }) => {
  const { t } = useTranslation();
  return (
    <ul className={styles.involverte}>
      {involverte.map((involvert) => (
        <li key={involvert.navn} id={`involvert-${involvert.navn}`}>
          <Avatar
            name={involvert.navn}
            type={involvert.type === 'organisasjon' ? 'company' : 'person'}
            size="md"
            customLabel={involvert.initialer}
          />
          <div className={styles.involvertTekst}>
            <Typography size="sm">
              <strong>{involvert.erDeg ? `${involvert.navn} (${t('oversikt.deg')})` : involvert.navn}</strong>
            </Typography>
            {involvert.beskrivelse && (
              <Typography size="xs" variant="subtle">
                {involvert.beskrivelse}
              </Typography>
            )}
            {(involvert.tilstand || involvert.handling) && (
              <div className={styles.involvertHandling}>
                {involvert.tilstand && (
                  <Badge
                    label={involvert.tilstand.tekst}
                    color={tilstandsfarge[involvert.tilstand.type]}
                    variant="tinted"
                    size="sm"
                  />
                )}
                {involvert.handling && (
                  <HandlingKnapp handling={involvert.handling} aktorId={aktorId} variant="ghost" />
                )}
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
};
