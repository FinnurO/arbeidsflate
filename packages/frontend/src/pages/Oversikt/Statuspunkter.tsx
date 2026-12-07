import { Typography } from '@altinn/altinn-components';
import {
  CheckmarkCircleFillIcon,
  CircleIcon,
  ExclamationmarkTriangleFillIcon,
  HourglassTopFilledIcon,
  XMarkOctagonFillIcon,
} from '@navikt/aksel-icons';
import { useTranslation } from 'react-i18next';
import type { Status } from '../../../../oversikt-api/src/typer.ts';
import { fristtekst, sorterEtterHast, statuskategori } from './felles.ts';
import styles from './oversikt.module.css';

const ikoner = {
  ferdig: CheckmarkCircleFillIcon,
  venter: HourglassTopFilledIcon,
  avslatt: XMarkOctagonFillIcon,
  handling: ExclamationmarkTriangleFillIcon,
  'ikke-startet': CircleIcon,
} as const;

/** Et lite ikon for en status, med statusen som tekst for skjermlesere. */
export const Statusikon = ({ status }: { status: Status }) => {
  const { t } = useTranslation();
  const kategori = statuskategori(status);
  const Ikon = ikoner[kategori];
  return <Ikon className={styles[`ikon-${kategori}`]} title={t(`oversikt.status.${status}`)} fontSize="1.25rem" />;
};

export interface Statuspunkt {
  tekst: string;
  status: Status;
  frist?: string;
}

/** Delstatus i et opplysningskort, f.eks. hver ytelse fra Nav, sortert etter hast. */
export const Statuspunkter = ({ punkter }: { punkter: Statuspunkt[] }) => {
  const { t } = useTranslation();
  return (
    <ul className={styles.punkter}>
      {sorterEtterHast(punkter, (punkt) => punkt).map((punkt) => (
        <li key={punkt.tekst}>
          <Statusikon status={punkt.status} />
          <span>
            <Typography as="span" size="sm">
              {punkt.tekst}
            </Typography>
            {punkt.frist && (
              <Typography as="span" size="xs" variant="subtle" className={styles.blokk}>
                {fristtekst(punkt.frist, t)}
              </Typography>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
};
