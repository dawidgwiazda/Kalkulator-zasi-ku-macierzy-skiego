import type { MonthlyPayoutRow } from './maternityCalculator';

export interface ScheduleRowsTotals {
  days: number;
  gross: number;
  pit: number;
  topUp: number;
  net: number;
}

export function sumScheduleRows(rows: MonthlyPayoutRow[]): ScheduleRowsTotals {
  return rows.reduce<ScheduleRowsTotals>(
    (acc, row) => ({
      days: acc.days + row.days,
      gross: acc.gross + row.gross,
      pit: acc.pit + row.pit,
      topUp: acc.topUp + row.topUp,
      net: acc.net + row.net,
    }),
    { days: 0, gross: 0, pit: 0, topUp: 0, net: 0 }
  );
}
