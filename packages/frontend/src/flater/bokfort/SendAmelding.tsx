import { useEffect, useState } from 'react';
import { medDemo } from '../api.ts';
import { DEMODATO, dato } from '../FlateRamme.tsx';
import flate from '../flate.module.css';
import { hrefMedBase } from '../ManglerSamtykke.tsx';
import styles from './bokfort.module.css';

const NOKKEL = 'bokfort-demo-a-melding-desember';

interface Kvittering {
  tidspunkt: string;
  referanse: string;
}

const lesKvittering = (): Kvittering | null => {
  try {
    const lagret = window.localStorage.getItem(NOKKEL);
    return lagret ? (JSON.parse(lagret) as Kvittering) : null;
  } catch {
    return null;
  }
};

/**
 * Simulerer at Bokført sender a-meldingen med systembrukeren. Ingenting sendes, og Oversikt-API-et endres ikke.
 * Kvitteringen lagres bare i nettleseren, så demoen kan vise hva som skjer etterpå.
 */
export const useAmelding = () => {
  const [kvittering, setKvittering] = useState<Kvittering | null>(lesKvittering);
  const [sender, setSender] = useState(false);

  useEffect(() => {
    if (!sender) {
      return;
    }
    const tidtaker = window.setTimeout(() => {
      const na = new Date();
      const tid = new Date(DEMODATO);
      tid.setHours(na.getHours(), na.getMinutes());
      const ny = { tidspunkt: tid.toISOString(), referanse: `AM-${na.getTime().toString(36).toUpperCase()}` };
      window.localStorage.setItem(NOKKEL, JSON.stringify(ny));
      setKvittering(ny);
      setSender(false);
    }, 1200);
    return () => window.clearTimeout(tidtaker);
  }, [sender]);

  const nullstill = () => {
    window.localStorage.removeItem(NOKKEL);
    setKvittering(null);
  };

  return { kvittering, sender, send: () => setSender(true), nullstill };
};

export const SendAmelding = ({ kvittering, sender, send, nullstill }: ReturnType<typeof useAmelding>) => {
  if (kvittering) {
    const klokka = new Date(kvittering.tidspunkt).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
    return (
      <div className={styles.kvittering} role="status">
        <p>
          <strong>Sendt.</strong> Skatteetaten tok imot a-meldingen for desember {dato(kvittering.tidspunkt)} kl.{' '}
          {klokka}. Referanse {kvittering.referanse}.
        </p>
        <p>
          Kvitteringen havner i Altinn-innboksen til Lykke Bistro AS, så daglig leder og regnskapsføreren ser hva som er
          sendt, også uten Bokført.
        </p>
        <p className={flate.dempet}>
          Dette er simulert. Ingenting er sendt, og verken innboksen eller Min oversikt er endret.
        </p>
        <div className={flate.korthandling}>
          <a className={flate.knappSekundar} href={hrefMedBase(medDemo('/'))}>
            Gå til Altinn-innboksen
          </a>
          <button type="button" className={flate.knappSekundar} onClick={nullstill}>
            Nullstill demoen
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={flate.korthandling}>
      <button type="button" className={flate.knapp} disabled={sender} onClick={send}>
        {sender ? 'Sender med systembrukeren …' : 'Send a-melding'}
      </button>
      <span className={flate.dempet}>Simulert. Ingenting sendes.</span>
    </div>
  );
};
