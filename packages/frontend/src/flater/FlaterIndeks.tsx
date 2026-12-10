import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router';
import { PageRoutes } from '../pages/routes.ts';
import { flateSti, medDemo, useKlienter } from './api.ts';
import styles from './flate.module.css';
import { finnFlate, flater } from './register.ts';

/** /flater: alle demoappene, offentlige og private, med hva de får se og hvorfor. */
export const FlaterIndeks = () => {
  const { data: klienter = [] } = useKlienter();
  const grupper = [
    {
      tittel: 'Offentlige flater',
      tekst:
        'De får se det hjemmelen deres dekker: sine egne saker og de opplysningene de har ansvar for. De trenger ikke samtykke, men ser heller ikke mer.',
      type: 'offentlig',
    },
    {
      tittel: 'Private flater',
      tekst:
        'De ser ingenting før du har samtykket i Min oversikt, og bare det du har samtykket til. Noen deler også private avtaler tilbake, som bare du ser i Min oversikt.',
      type: 'privat',
    },
  ];
  return (
    <div className={styles.flate}>
      <aside className={styles.skisse}>
        <span>
          <strong>Skisser</strong> – ikke ekte tjenester. Alle bruker det samme Oversikt-API-et som Min oversikt.
        </span>
        <span className={styles.skisselenker}>
          <Link to={medDemo(PageRoutes.oversikt)}>Tilbake til Min oversikt</Link>
        </span>
      </aside>
      <div className={styles.indeks}>
        <header>
          <h1>Samme data, mange flater</h1>
          <p>
            Familien Rahimi Berg møter det offentlige mange steder, ikke bare i Altinn. Her er åtte andre flater som
            henter fra det samme API-et. Hver av dem ser bare sitt utsnitt. Under hver skisse står virkelige tjenester
            av samme slag, og hva de gjør i dag. Forskjellen er at skissene henter det det offentlige allerede vet, i
            stedet for at du skriver det inn.
          </p>
        </header>
        {grupper.map((gruppe) => (
          <section key={gruppe.type}>
            <h2>{gruppe.tittel}</h2>
            <p className={styles.dempet}>{gruppe.tekst}</p>
            <div className={styles.rutenett}>
              {flater
                .filter((flate) => klienter.find((klient) => klient.id === flate.id)?.type === gruppe.type)
                .map((flate) => {
                  const klient = klienter.find((kandidat) => kandidat.id === flate.id);
                  return (
                    <article
                      key={flate.id}
                      className={styles.indekskort}
                      style={{ '--flate-farge': flate.farge } as CSSProperties}
                    >
                      <h3>
                        <Link to={medDemo(flateSti(flate.id))}>{klient?.navn}</Link>
                      </h3>
                      <p>{flate.viser}</p>
                      {klient?.eksempler?.length ? (
                        <div className={styles.idag}>
                          <h4>Finnes i dag</h4>
                          <ul>
                            {klient.eksempler.map((eksempel) => (
                              <li key={eksempel.navn}>
                                {eksempel.url ? (
                                  <a href={eksempel.url} target="_blank" rel="noreferrer">
                                    {eksempel.navn}
                                  </a>
                                ) : (
                                  <strong>{eksempel.navn}</strong>
                                )}
                                : {eksempel.hva}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      <Link className={styles.knappSekundar} to={medDemo(flateSti(flate.id))}>
                        Åpne skissen
                      </Link>
                    </article>
                  );
                })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

/** /flater/:flate */
export const FlateSide = () => {
  const { flate: id } = useParams();
  const flate = finnFlate(id);
  if (!flate) {
    return <FlaterIndeks />;
  }
  const Komponent = flate.komponent;
  return <Komponent />;
};
