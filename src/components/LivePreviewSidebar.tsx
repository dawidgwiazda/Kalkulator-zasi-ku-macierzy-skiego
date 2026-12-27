import React from 'react';
import { ArrowRight, Calculator, FileCheck2, Table2 } from 'lucide-react';
import {
  CalculationResult,
  InsuranceCode,
  INSURANCE_CODE_META,
  formatPLN,
} from '../utils/maternityCalculator';

export interface LivePreviewSidebarProps {
  insuranceCode: InsuranceCode;
  result: CalculationResult;
  activeVariantLabel: string;
  onGoToResults: () => void;
  onOpenDrawer: (drawer: 'months' | 'formula' | 'documents') => void;
}

export const LivePreviewSidebar: React.FC<LivePreviewSidebarProps> = ({
  insuranceCode,
  result,
  activeVariantLabel,
  onGoToResults,
  onOpenDrawer,
}) => {
  return (
    <aside
      aria-label="Podgląd wyniku na żywo"
      className="space-y-4 lg:sticky lg:top-24 lg:col-span-5"
    >
      <div className="border border-[#1C244B] bg-[#1C244B] p-5 text-white">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-[#A8C4FF]">Podgląd na żywo po PIT</p>
          <span className="font-mono text-xs text-white/75">
            {INSURANCE_CODE_META[insuranceCode].codeLabel}
          </span>
        </div>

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

        <dl className="mt-4 space-y-2 border-t border-white/15 pt-3.5 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-white/75">
              Łącznie za {result.durations.totalPrimaryWeeks} tyg.
            </dt>
            <dd className="font-mono font-semibold tabular-nums text-white">
              {formatPLN(result.selected.totalPrimaryNet)}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-white/75">Podstawa ZUS (−13,71%)</dt>
            <dd className="font-mono tabular-nums text-white">
              {formatPLN(result.basis.allowanceBasis)}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-white/75">L4 w ciąży (30 dni netto)</dt>
            <dd className="font-mono tabular-nums text-white">
              {result.l4.eligible ? formatPLN(result.l4.monthlyNet30) : '0,00 zł'}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={onGoToResults}
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#0141E4] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#467FF7]"
        >
          <span>Przejdź do pełnego wyniku</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="border border-[#E1E6EF] bg-white p-4">
        <p className="font-display text-xs font-semibold text-[#1C244B]">
          Zastosowana reguła ZUS
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#69727D]">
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
