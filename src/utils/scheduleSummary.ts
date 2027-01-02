import { round2, type MonthlyPayoutRow } from './maternityCalculator';

export interface ScheduleRowsTotals {
  days: number;
  resignedDays: number;
  gross: number;
  pit: number;
  topUp: number;
  net: number;
}

export function sumScheduleRows(rows: MonthlyPayoutRow[]): ScheduleRowsTotals {
  const totals = rows.reduce<ScheduleRowsTotals>(
    (acc, row) => ({
      days: acc.days + row.days,
      resignedDays: acc.resignedDays + (row.resignedDays ?? 0),
      gross: acc.gross + row.gross,
      pit: acc.pit + row.pit,
      topUp: acc.topUp + row.topUp,
      net: acc.net + row.net,
    }),
    { days: 0, resignedDays: 0, gross: 0, pit: 0, topUp: 0, net: 0 }
  );

  return {
    days: totals.days,
    resignedDays: totals.resignedDays,
    gross: round2(totals.gross),
    pit: round2(totals.pit),
    topUp: round2(totals.topUp),
    net: round2(totals.net),
  };
}
