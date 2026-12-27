import React, { useMemo, useState } from 'react';
import { MonthlyPayoutRow, SchedulePhase, formatPLN } from '../utils/maternityCalculator';

interface MonthlyScheduleTableProps {
  rows: MonthlyPayoutRow[];
  variantLabel: string;
  appliedMinimumTopUp: boolean;
}

type PhaseFilter = 'all' | 'maternity' | 'parental' | 'secondParent';

const PHASE_FILTERS: { key: PhaseFilter; label: string }[] = [
  { key: 'all', label: 'Cały okres' },
  { key: 'maternity', label: 'Macierzyński' },
  { key: 'parental', label: 'Rodzicielski' },
  { key: 'secondParent', label: '9 tyg. (2. rodzic)' },
];

export const MonthlyScheduleTable: React.FC<MonthlyScheduleTableProps> = ({
  rows,
  variantLabel,
  appliedMinimumTopUp,
}) => {
  const [filter, setFilter] = useState<PhaseFilter>('all');

  const hasSecondParent = useMemo(
    () => rows.some((row) => row.phase === 'secondParent' || row.includesSecondParent),
    [rows]
  );

  const showTopUpCol = useMemo(
    () => appliedMinimumTopUp || rows.some((row) => row.topUp > 0),
    [appliedMinimumTopUp, rows]
  );

  const filteredRows = useMemo(() => {
    if (filter === 'all') return rows;
    return rows.filter((row) => {
      if (filter === 'maternity') return row.phase === 'maternity' || row.phase === 'mixed';
      if (filter === 'parental') return row.phase === 'parental' || row.phase === 'mixed';
      if (filter === 'secondParent') {
        return row.phase === 'secondParent' || row.includesSecondParent;
      }
      return true;
    });
  }, [rows, filter]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, row) => ({
        days: acc.days + row.days,
        gross: acc.gross + row.gross,
        pit: acc.pit + row.pit,
        topUp: acc.topUp + row.topUp,
        net: acc.net + row.net,
      }),
      { days: 0, gross: 0, pit: 0, topUp: 0, net: 0 }
    );
  }, [filteredRows]);

  const phaseDotLabel = (phase: SchedulePhase): string => {
    switch (phase) {
      case 'maternity':
        return 'Macierzyński';
      case 'parental':
        return 'Rodzicielski';
      case 'secondParent':
        return '2. rodzic (9 tyg.)';
      case 'mixed':
        return 'Przejście etapów';
    }
  };

  if (rows.length === 0) {
    return (
      <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-5 text-sm text-[#69727D]">
        Brak wypłat zasiłku z ZUS dla bieżących ustawień (sprawdź, czy dobrowolne ubezpieczenie
        chorobowe jest aktywne i czy nie ma blokującego zadłużenia ZUS).
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#69727D]">
          Wariant: <strong className="font-medium text-[#1C244B]">{variantLabel}</strong>
          {' · '}
          Miesięcy w wykazie: <span className="font-mono text-[#1C244B]">{filteredRows.length}</span>
        </p>

        <div className="no-print flex flex-wrap gap-1.5" role="tablist" aria-label="Filtr harmonogramu">
          {PHASE_FILTERS.filter((item) => item.key !== 'secondParent' || hasSecondParent).map(
            (item) => {
              const active = filter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(item.key)}
                  className={`min-h-[44px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#0141E4] bg-[#0141E4] text-white'
                      : 'border-[#E1E6EF] bg-white text-[#1C244B] hover:border-[#0141E4]'
                  }`}
                >
                  {item.label}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Tabela harmonogramu */}
      <div className="overflow-x-auto border border-[#E1E6EF]">
        <table className="w-full min-w-[540px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E1E6EF] bg-[#F3F5F8] text-[#1C244B]">
              <th className="px-3 py-2.5 font-display font-semibold">Miesiąc</th>
              <th className="px-3 py-2.5 font-display font-semibold">Etap i stawka</th>
              <th className="px-3 py-2.5 text-right font-display font-semibold">Dni</th>
              <th className="px-3 py-2.5 text-right font-display font-semibold">Brutto</th>
              <th className="px-3 py-2.5 text-right font-display font-semibold">PIT</th>
              {showTopUpCol && (
                <th className="px-3 py-2.5 text-right font-display font-semibold">
                  Dopłata 1.000 zł
                </th>
              )}
              <th className="px-3 py-2.5 text-right font-display font-semibold">Netto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E6EF] bg-white">
            {filteredRows.map((row) => (
              <tr key={row.monthKey} className="hover:bg-[#F3F5F8]/60">
                <td className="px-3 py-2.5 font-medium text-[#1C244B]">{row.monthLabel}</td>
                <td className="px-3 py-2.5 text-[#69727D]">
                  <span className="text-[#1F242E]">{row.phaseLabel || phaseDotLabel(row.phase)}</span>
                  {' · '}
                  <span className="font-mono text-[#0141E4]">{row.rateLabel}</span>
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#69727D]">
                  {row.days}/{row.daysInMonth}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#1F242E]">
                  {formatPLN(row.gross)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#69727D]">
                  −{formatPLN(row.pit)}
                </td>
                {showTopUpCol && (
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#0141E4]">
                    {row.topUp > 0 ? `+${formatPLN(row.topUp)}` : '0,00 zł'}
                  </td>
                )}
                <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#1C244B]">
                  {formatPLN(row.net)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#1C244B] bg-[#F3F5F8] font-semibold text-[#1C244B]">
              <td className="px-3 py-3 font-display">Razem</td>
              <td className="px-3 py-3 text-[#69727D]">{filteredRows.length} mies.</td>
              <td className="px-3 py-3 text-right font-mono tabular-nums">{totals.days}</td>
              <td className="px-3 py-3 text-right font-mono tabular-nums">
                {formatPLN(totals.gross)}
              </td>
              <td className="px-3 py-3 text-right font-mono tabular-nums text-[#69727D]">
                −{formatPLN(totals.pit)}
              </td>
              {showTopUpCol && (
                <td className="px-3 py-3 text-right font-mono tabular-nums text-[#0141E4]">
                  +{formatPLN(totals.topUp)}
                </td>
              )}
              <td className="px-3 py-3 text-right font-mono text-sm tabular-nums text-[#0141E4]">
                {formatPLN(totals.net)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="text-xs leading-relaxed text-[#69727D]">
        Kwoty obliczono kalendarzowo za faktyczną liczbę dni w każdym miesiącu: stawka dzienna =
        podstawa ÷ 30 (zaokrąglana do 1 gr), zaliczka PIT zaokrąglana do pełnych złotych, a
        podwyższenie do 1.000 zł netto nie podlega opodatkowaniu PIT (pkt 184, 191–198, 208).
      </p>
    </div>
  );
};
