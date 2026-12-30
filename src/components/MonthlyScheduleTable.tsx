import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { MonthlyPayoutRow, formatPLN } from '../utils/maternityCalculator';
import {
  buildScheduleCsv,
  slugifyFilenamePart,
  triggerTextFileDownload,
} from '../utils/b2bExports';
import { sumScheduleRows } from '../utils/scheduleSummary';

interface MonthlyScheduleTableProps {
  rows: MonthlyPayoutRow[];
  variantLabel: string;
  appliedMinimumTopUp: boolean;
  caseReference?: string;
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
  caseReference,
}) => {
  const [filter, setFilter] = useState<PhaseFilter>('all');

  const hasSecondParent = useMemo(
    () => rows.some((row) => row.phase === 'secondParent' || row.includesSecondParent),
    [rows]
  );

  const effectiveFilter: PhaseFilter =
    filter === 'secondParent' && !hasSecondParent ? 'all' : filter;

  const showTopUpCol = useMemo(
    () => appliedMinimumTopUp || rows.some((row) => row.topUp > 0),
    [appliedMinimumTopUp, rows]
  );

  const filteredRows = useMemo(() => {
    if (effectiveFilter === 'all') return rows;
    return rows.filter((row) => row.phases.includes(effectiveFilter));
  }, [rows, effectiveFilter]);

  const totals = useMemo(() => sumScheduleRows(filteredRows), [filteredRows]);

  const handleExportCsv = () => {
    if (filteredRows.length === 0) return;
    const csvContent = buildScheduleCsv(filteredRows, {
      variantLabel,
      includeTopUpColumn: showTopUpCol,
    });
    const todayIso = new Date().toISOString().slice(0, 10);
    const caseSlug = caseReference ? slugifyFilenamePart(caseReference) : '';
    const filename = caseSlug
      ? `harmonogram-macierzynski-${caseSlug}-${todayIso}.csv`
      : `harmonogram-macierzynski-${todayIso}.csv`;
    triggerTextFileDownload(csvContent, filename, 'text/csv;charset=utf-8');
  };

  if (rows.length === 0) {
    return (
      <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-5 text-sm text-[#525B66]">
        Brak wypłat zasiłku z ZUS dla bieżących ustawień (sprawdź, czy dobrowolne ubezpieczenie
        chorobowe jest aktywne i czy nie ma blokującego zadłużenia ZUS).
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#525B66]">
          Wariant: <strong className="font-medium text-[#1C244B]">{variantLabel}</strong>
          {' · '}
          Miesięcy w wykazie: <span className="font-mono text-[#1C244B]">{filteredRows.length}</span>
        </p>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtr harmonogramu">
            {PHASE_FILTERS.filter((item) => item.key !== 'secondParent' || hasSecondParent).map(
              (item) => {
                const active = effectiveFilter === item.key;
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

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#1C244B] bg-white px-3 py-1.5 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Eksportuj CSV (Excel)
          </button>
        </div>
      </div>

      {/* Karty mobilne (sm:hidden) */}
      <div className="space-y-2.5 sm:hidden" data-testid="schedule-mobile-cards">
        {filteredRows.map((row) => (
          <article key={row.monthKey} className="border border-[#E1E6EF] bg-white p-3.5 text-xs">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#E1E6EF] pb-2">
              <span className="font-display font-semibold text-[#1C244B]">{row.monthLabel}</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[#0141E4]">
                {formatPLN(row.net)}
              </span>
            </div>
            <p className="mt-2 text-[#525B66]">
              <span className="text-[#1F242E]">{row.phaseLabel}</span>
              {' · '}
              <span className="font-mono font-medium text-[#0141E4]">{row.rateLabel}</span>
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">Dni</dt>
                <dd className="font-mono tabular-nums text-[#1F242E]">
                  {row.days}/{row.daysInMonth}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">Brutto</dt>
                <dd className="font-mono tabular-nums text-[#1F242E]">{formatPLN(row.gross)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">PIT</dt>
                <dd className="font-mono tabular-nums text-[#525B66]">−{formatPLN(row.pit)}</dd>
              </div>
              {showTopUpCol && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#525B66]">Dopłata</dt>
                  <dd className="font-mono tabular-nums text-[#0141E4]">
                    {row.topUp > 0 ? `+${formatPLN(row.topUp)}` : '0,00 zł'}
                  </dd>
                </div>
              )}
            </dl>
          </article>
        ))}

        {/* Karta podsumowania „Razem” na mobile */}
        <article
          data-testid="schedule-mobile-summary-card"
          className="border-2 border-[#1C244B] bg-[#F3F5F8] p-3.5 text-xs"
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-[#1C244B]/20 pb-2">
            <span className="font-display font-semibold text-[#1C244B]">
              Razem ({filteredRows.length} mies.)
            </span>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#0141E4]">
              {formatPLN(totals.net)}
            </span>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <div className="flex justify-between gap-2">
              <dt className="text-[#525B66]">Dni łącznie</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#1C244B]">{totals.days}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#525B66]">Brutto</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#1C244B]">
                {formatPLN(totals.gross)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#525B66]">PIT</dt>
              <dd className="font-mono tabular-nums text-[#525B66]">−{formatPLN(totals.pit)}</dd>
            </div>
            {showTopUpCol && (
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">Dopłata 1 000 zł</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0141E4]">
                  +{formatPLN(totals.topUp)}
                </dd>
              </div>
            )}
          </dl>
        </article>
      </div>

      {/* Tabela harmonogramu desktopowa (hidden sm:block) */}
      <div className="hidden overflow-x-auto border border-[#E1E6EF] sm:block">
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
                  Dopłata 1 000 zł
                </th>
              )}
              <th className="px-3 py-2.5 text-right font-display font-semibold">Netto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E6EF] bg-white">
            {filteredRows.map((row) => (
              <tr key={row.monthKey} className="hover:bg-[#F3F5F8]/60">
                <td className="px-3 py-2.5 font-medium text-[#1C244B]">{row.monthLabel}</td>
                <td className="px-3 py-2.5 text-[#525B66]">
                  <span className="text-[#1F242E]">{row.phaseLabel}</span>
                  {' · '}
                  <span className="font-mono text-[#0141E4]">{row.rateLabel}</span>
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#525B66]">
                  {row.days}/{row.daysInMonth}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#1F242E]">
                  {formatPLN(row.gross)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#525B66]">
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
              <td className="px-3 py-3 text-[#525B66]">{filteredRows.length} mies.</td>
              <td className="px-3 py-3 text-right font-mono tabular-nums">{totals.days}</td>
              <td className="px-3 py-3 text-right font-mono tabular-nums">
                {formatPLN(totals.gross)}
              </td>
              <td className="px-3 py-3 text-right font-mono tabular-nums text-[#525B66]">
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

      <p className="text-xs leading-relaxed text-[#525B66]">
        Kwoty obliczono kalendarzowo za faktyczną liczbę dni w każdym miesiącu: stawka dzienna =
        podstawa ÷ 30 (zaokrąglana do 1 gr), zaliczka PIT zaokrąglana do pełnych złotych, a
        podwyższenie do 1 000 zł netto nie podlega opodatkowaniu PIT (pkt 184, 191–198, 208).
      </p>
    </div>
  );
};
