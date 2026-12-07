import { useTranslation } from 'react-i18next';
import brukere from '../../../../oversikt-api/data/brukere.json';
import { PageRoutes } from '../routes.ts';
import { DEMODATO, erDemo, formaterDato, storForbokstav } from './felles.ts';
import styles from './oversikt.module.css';

/**
 * Bare i demoen: hvilken dag demoen later som det er, og hvem som er logget inn.
 * Innloggingen styres av playwrightId, og mockene leser den ved oppstart. Derfor er byttet
 * en vanlig lenke som laster siden på nytt, og ikke en navigasjon i appen.
 */
export const Demobruker = () => {
  const { t } = useTranslation();
  if (!erDemo()) {
    return null;
  }
  const innlogget = new URLSearchParams(window.location.search).get('playwrightId');
  const rot = import.meta.env.BASE_URL.replace(/\/$/, '');
  return (
    <aside className={styles.demolinje} aria-label={t('oversikt.demo.tittel')}>
      <span>
        <strong>{t('oversikt.demo.tittel')}</strong> · {t('oversikt.demo.dato', { dato: formaterDato(DEMODATO) })}
      </span>
      <span>{t('oversikt.demo.logget_inn_som')}</span>
      <ul className={styles.demobrukere}>
        {brukere.map((bruker) => (
          <li key={bruker.id}>
            <a
              href={`${rot}${PageRoutes.oversikt}?mock=true&playwrightId=${encodeURIComponent(bruker.playwrightId)}`}
              aria-current={bruker.playwrightId === innlogget ? 'true' : undefined}
            >
              {storForbokstav(bruker.id)}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
};
