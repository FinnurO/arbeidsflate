import { type FormEvent, useEffect, useState } from 'react';
import { DEMODATO, dato, Kort } from '../FlateRamme.tsx';
import flate from '../flate.module.css';
import styles from './etterpa.module.css';

const NOKKEL = 'etterpa-demo-utlegg';

interface Utleggspost {
  id: string;
  /** date */
  dato: string;
  hva: string;
  belop: number;
  betaltAv: string;
}

const les = (): Utleggspost[] => {
  try {
    return JSON.parse(window.localStorage.getItem(NOKKEL) ?? '[]') as Utleggspost[];
  } catch {
    return [];
  }
};

const kroner = (belop: number) =>
  belop.toLocaleString('nb-NO', { style: 'currency', currency: 'NOK', maximumFractionDigits: 0 });

const iDag = () => DEMODATO.toISOString().slice(0, 10);

/** Utlegg arvingene har hatt for boet, ført lokalt. Ingenting sendes noe sted. */
export const Utlegg = () => {
  const [poster, setPoster] = useState<Utleggspost[]>(les);
  const [ny, setNy] = useState({ dato: iDag(), hva: '', belop: '', betaltAv: '' });

  useEffect(() => {
    window.localStorage.setItem(NOKKEL, JSON.stringify(poster));
  }, [poster]);

  const belop = Number(ny.belop.replace(/\s/g, '').replace(',', '.'));
  const kanLagres = ny.hva.trim() && ny.betaltAv.trim() && belop > 0;

  const leggTil = (hendelse: FormEvent) => {
    hendelse.preventDefault();
    if (!kanLagres) {
      return;
    }
    setPoster([
      ...poster,
      { id: Date.now().toString(36), dato: ny.dato, hva: ny.hva.trim(), belop, betaltAv: ny.betaltAv.trim() },
    ]);
    setNy({ ...ny, hva: '', belop: '' });
  };

  const perPerson = new Map<string, number>();
  for (const post of poster) {
    perPerson.set(post.betaltAv, (perPerson.get(post.betaltAv) ?? 0) + post.belop);
  }

  return (
    <Kort tittel="Utlegg boet skal dekke">
      <p>
        Før opp det du og de andre arvingene har lagt ut for boet, for eksempel gravferden, blomster eller strøm i
        boligen. Da er det lettere å gjøre opp når boet skiftes.
      </p>
      <p className={flate.dempet}>
        Dette er ikke et boregnskap. Det er en huskeliste som bare lagres på denne enheten. Ta vare på kvitteringene.
      </p>
      <form className={styles.skjema} onSubmit={leggTil}>
        <div>
          <label htmlFor="utlegg-dato">Dato</label>
          <input
            id="utlegg-dato"
            type="date"
            value={ny.dato}
            onChange={(hendelse) => setNy({ ...ny, dato: hendelse.target.value })}
          />
        </div>
        <div>
          <label htmlFor="utlegg-hva">Hva</label>
          <input id="utlegg-hva" value={ny.hva} onChange={(hendelse) => setNy({ ...ny, hva: hendelse.target.value })} />
        </div>
        <div>
          <label htmlFor="utlegg-belop">Beløp i kroner</label>
          <input
            id="utlegg-belop"
            inputMode="decimal"
            value={ny.belop}
            onChange={(hendelse) => setNy({ ...ny, belop: hendelse.target.value })}
          />
        </div>
        <div>
          <label htmlFor="utlegg-betalt">Betalt av</label>
          <input
            id="utlegg-betalt"
            value={ny.betaltAv}
            onChange={(hendelse) => setNy({ ...ny, betaltAv: hendelse.target.value })}
          />
        </div>
        <div>
          <button type="submit" className={flate.knapp} disabled={!kanLagres}>
            Legg til
          </button>
        </div>
      </form>
      {poster.length > 0 && (
        <table className={styles.tabell}>
          <thead>
            <tr>
              <th>Dato</th>
              <th>Hva</th>
              <th>Betalt av</th>
              <th className={styles.tall}>Beløp</th>
              <th>
                <span className={flate.dempet}>Fjern</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {poster.map((post) => (
              <tr key={post.id}>
                <td>{dato(post.dato)}</td>
                <td>{post.hva}</td>
                <td>{post.betaltAv}</td>
                <td className={styles.tall}>{kroner(post.belop)}</td>
                <td>
                  <button
                    type="button"
                    className={styles.lenkeknapp}
                    onClick={() => setPoster(poster.filter((annen) => annen.id !== post.id))}
                  >
                    Fjern
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {[...perPerson].map(([navn, sum]) => (
              <tr key={navn}>
                <td />
                <td colSpan={2}>Lagt ut av {navn}</td>
                <td className={styles.tall}>{kroner(sum)}</td>
                <td />
              </tr>
            ))}
            <tr>
              <td />
              <th colSpan={2}>Til sammen</th>
              <th className={styles.tall}>{kroner(poster.reduce((sum, post) => sum + post.belop, 0))}</th>
              <td />
            </tr>
          </tfoot>
        </table>
      )}
    </Kort>
  );
};
