import React from 'react';
import { AlertTriangle, ArrowRight, Calculator, FileCheck2, Table2 } from 'lucide-react';
import {
  CalculationResult,
  InsuranceCode,
  INSURANCE_CODE_META,
  ValidationIssue,
  formatPLN,
} from '../utils/maternityCalculator';

export interface LivePreviewSidebarProps {
  insuranceCode: InsuranceCode;
  result: CalculationResult;
  activeVariantLabel: string;
  issues?: ValidationIssue[];
  onGoToResults: () => void;
  onOpenDrawer: (drawer: 'months' | 'formula' | 'documents') => void;
}

export const LivePreviewSidebar: React.FC<LivePreviewSidebarProps> = ({
  insuranceCode,
  result,
  activeVariantLabel,
  issues = [],
  onGoToResults,
  onOpenDrawer,
}) => {
  const hasErrors = issues.length > 0;
  const firstIssue = issues[0];

  return (
    <aside
      aria-label="Podgląd wyniku na żywo"
      className="space-y-4 lg:sticky lg:top-24 lg:col-span-5"
    >
      <div className="border border-[#1C244B] bg-[#1C244B] p-5 text-white">
        {hasErrors && firstIssue && (
          <div
            role="alert"
            data-testid="live-preview-error-banner"
            className="mb-4 border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
          >
            <p className="flex items-center gap-1.5 font-display font-semibold text-amber-950">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>Wynik wstrzymany — popraw błędy w ankiecie ({issues.length})</span>
            </p>
            <p className="mt-1 line-clamp-2 leading-snug text-amber-900">{firstIssue.message}</p>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-[#A8C4FF]">Podgląd na żywo po PIT</p>
          <span className="font-mono text-xs text-white/75">
            {INSURANCE_CODE_META[insuranceCode].codeLabel}
          </span>
        </div>

        <div className={hasErrors ? 'opacity-45 transition-opacity' : 'transition-opacity'}>
          <div aria-live="polite" aria-atomic="true">
            <p
              data-testid="live-preview-monthly-net"
              className="mt-2 whitespace-nowrap font-mono text-3xl font-semibold tabular-nums text-white"
            >
              {formatPLN(result.selected.phase1MonthlyNet30)}
            </p>
            <p className="mt-1 text-xs text-white/80">
              miesięcznie netto (30 dni · {activeVariantLabel})
            </p>
          </div>

          {(() => {
            const monthRows = result.selected.phase1MonthLengths;
            const hasTopUp = monthRows.some((row) => row.topUp > 0);
            const isSplit = result.selected.variant === 'split100_70';
            return (
              <div className="mt-4 border-t border-white/15 pt-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[11px] font-medium text-[#A8C4FF]">
                    Wg długości miesiąca (28–31 dni)
                  </p>
                  <span className="text-[11px] text-white/70">
                    {isSplit ? 'Macierzyński 100%' : 'Stawka 81,5%'}
                  </span>
                </div>
                <table className="mt-2 w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-white/15 text-white/65">
                      <th scope="col" className="pb-1.5 text-left font-normal">
                        Dni
                      </th>
                      <th scope="col" className="pb-1.5 text-right font-normal">
                        Brutto
                      </th>
                      <th scope="col" className="pb-1.5 text-right font-normal">
                        PIT
                      </th>
                      <th scope="col" className="pb-1.5 text-right font-normal">
                        Netto
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 font-mono tabular-nums">
                    {monthRows.map((row) => (
                      <tr
                        key={row.days}
                        className={row.days === 30 ? 'bg-white/10 text-white' : 'text-white/90'}
                      >
                        <td className="py-1.5 pr-2 font-sans font-medium whitespace-nowrap">
                          {row.label}
                        </td>
                        <td className="py-1.5 px-1.5 text-right whitespace-nowrap text-white/80">
                          {formatPLN(row.gross)}
                        </td>
                        <td className="py-1.5 px-1.5 text-right whitespace-nowrap text-white/75">
                          {row.pit > 0 ? `−${formatPLN(row.pit, 0)}` : '0\u00A0zł'}
                        </td>
                        <td className="py-1.5 pl-1.5 text-right font-semibold whitespace-nowrap text-white">
                          {formatPLN(row.net)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {hasTopUp && (
                  <p className="mt-1.5 text-[11px] text-[#A8C4FF]">
                    Kwoty netto zawierają dopłatę do 1&nbsp;000&nbsp;zł (pkt 184).
                  </p>
                )}
                {isSplit && (
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-white/80">
                    <span>Rodzicielski 70% (30 dni netto)</span>
                    <span className="font-mono font-semibold tabular-nums text-white">
                      {formatPLN(result.selected.phase2MonthlyNet30)}
                    </span>
                  </div>
                )}
              </div>
            );
          })()}

          <dl className="mt-4 space-y-2 border-t border-white/15 pt-3.5 text-xs">
            {result.resignationEqualization.enabled ? (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-[#A8C4FF]">
                    Łącznie po rezygnacji ({result.durations.maternityWeeks} tyg. + wyrównanie)
                  </dt>
                  <dd className="shrink-0 font-mono font-semibold tabular-nums text-white">
                    {formatPLN(result.resignationEqualization.effectiveTotalNetAfterResignation)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-white/75">Utracony rodzicielski</dt>
                  <dd className="shrink-0 font-mono tabular-nums text-amber-200">
                    −{formatPLN(result.resignationEqualization.forfeitedParentalNet)}
                  </dd>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="text-white/75">
                    Macierzyński ({result.selected.phaseTotals.maternity.weeks} tyg.)
                  </dt>
                  <dd className="shrink-0 font-mono tabular-nums text-white">
                    {formatPLN(result.selected.phaseTotals.maternity.net)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-white/75">
                    Rodzicielski ({result.selected.phaseTotals.parental.weeks} tyg.)
                  </dt>
                  <dd className="shrink-0 font-mono tabular-nums text-white">
                    {formatPLN(result.selected.phaseTotals.parental.net)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-t border-white/15 pt-2">
                  <dt className="font-medium text-[#A8C4FF]">
                    Łącznie za {result.durations.totalPrimaryWeeks} tyg.
                  </dt>
                  <dd className="shrink-0 font-mono font-semibold tabular-nums text-white">
                    {formatPLN(result.selected.totalPrimaryNet)}
                  </dd>
                </div>
              </>
            )}
            <div className="flex justify-between gap-2 border-t border-white/15 pt-2">
              <dt className="text-white/75">Podstawa ZUS (−13,71%)</dt>
              <dd className="shrink-0 font-mono tabular-nums text-white">
                {formatPLN(result.basis.allowanceBasis)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-white/75">
                L4 w ciąży (30 dni netto)
                {result.l4.eligible &&
                  result.l4.monthlyPit30 > 0 &&
                  result.selected.phase1MonthlyPit30 === 0 && (
                    <span className="ml-1 font-medium text-[#A8C4FF]">(PIT 12%)</span>
                  )}
              </dt>
              <dd className="shrink-0 font-mono tabular-nums text-white">
                {result.l4.eligible ? formatPLN(result.l4.monthlyNet30) : '0,00\u00A0zł'}
              </dd>
            </div>
          </dl>
        </div>

        <button
          type="button"
          onClick={onGoToResults}
          className={`mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white transition-colors ${
            hasErrors
              ? 'bg-amber-600 hover:bg-amber-700'
              : 'bg-[#0141E4] hover:bg-[#467FF7]'
          }`}
        >
          <span>{hasErrors ? 'Sprawdź błędy i popraw dane' : 'Przejdź do pełnego wyniku'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="border border-[#E1E6EF] bg-white p-4">
        <p className="font-display text-xs font-semibold text-[#1C244B]">
          Zastosowana reguła ZUS
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#525B66]">
          {result.basis.caseTitle} ({result.basis.commentaryPoints})
        </p>

        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#E1E6EF] pt-3">
          <button
            type="button"
            onClick={() => onOpenDrawer('months')}
            className="flex min-h-[44px] items-center justify-between border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            <span className="flex items-center gap-2">
              <Table2 className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
              Tabela 12 miesięcy i okresy
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onOpenDrawer('formula')}
            className="flex min-h-[44px] items-center justify-between border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            <span className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
              Wzór i rozpisanie podstawy
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onOpenDrawer('documents')}
            className="flex min-h-[44px] items-center justify-between border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            <span className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
              Dokumenty i terminy ZUS
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
};
