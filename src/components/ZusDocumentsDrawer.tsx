import React from 'react';
import { Calendar, CheckSquare, FileText, Info } from 'lucide-react';
import {
  CalculationResult,
  SurveyCalculatorInput,
  formatShortPolishDate,
} from '../utils/maternityCalculator';
import { buildZusDocumentsChecklist } from '../utils/zusDocuments';

interface ZusDocumentsDrawerProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
}

export const ZusDocumentsDrawer: React.FC<ZusDocumentsDrawerProps> = ({
  input,
  result,
}) => {
  const items = buildZusDocumentsChecklist(input, result);
  const activeItems = items.filter((item) => item.appliesNow);
  const optionalItems = items.filter((item) => !item.appliesNow);

  return (
    <div className="space-y-6">
      <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex items-start gap-3">
          <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          <div className="text-sm leading-relaxed text-[#1F242E]">
            <p className="font-medium text-[#1C244B]">
              Najważniejsze terminy dla Twojej sytuacji (JDG)
            </p>
            <p className="mt-1 text-[#69727D]">
              {(input.activeVariant === 'flat815' || input.selectedVariants.flat815) && (
                <>
                  Wniosek o stawkę 81,5%: do{' '}
                  <strong className="font-mono text-[#1C244B] tabular-nums">
                    {formatShortPolishDate(result.milestones.longApplicationDeadline)}
                  </strong>{' '}
                  ·{' '}
                </>
              )}
              Wniosek o rodzicielski: przed{' '}
              <strong className="font-mono text-[#1C244B] tabular-nums">
                {formatShortPolishDate(result.milestones.parentalStart)}
              </strong>
              .
            </p>
          </div>
        </div>
      </div>

      <section aria-labelledby="active-docs-heading">
        <div className="mb-3 flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
          <h3 id="active-docs-heading" className="font-display text-base font-semibold text-[#1C244B]">
            Wymagane w Twoim wariancie ({activeItems.length})
          </h3>
        </div>

        <div className="divide-y divide-[#E1E6EF] border border-[#E1E6EF] bg-white">
          {activeItems.map((item) => (
            <article key={item.id} className="p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-display text-sm font-semibold text-[#1C244B]">
                  {item.title}
                </h4>
                <span className="font-mono text-xs text-[#69727D]">{item.reference}</span>
              </div>
              {item.deadline && (
                <p className="mt-1 text-xs font-medium text-[#0141E4]">{item.deadline}</p>
              )}
              <p className="mt-1.5 text-sm leading-relaxed text-[#1F242E]">
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {optionalItems.length > 0 && (
        <section aria-labelledby="other-docs-heading">
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#69727D]" aria-hidden="true" />
            <h3 id="other-docs-heading" className="font-display text-sm font-semibold text-[#69727D]">
              Pozostałe sytuacje z Komentarza ZUS ({optionalItems.length})
            </h3>
          </div>

          <div className="divide-y divide-[#E1E6EF] border border-[#E1E6EF] bg-[#F3F5F8]/60">
            {optionalItems.map((item) => (
              <article key={item.id} className="p-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-medium text-[#1C244B]">{item.title}</h4>
                  <span className="font-mono text-xs text-[#69727D]">{item.reference}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#69727D]">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="border border-[#E1E6EF] bg-[#F3E8ED]/55 p-4 text-xs leading-relaxed text-[#1F242E]">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1C244B]" aria-hidden="true" />
          <p>
            <strong className="text-[#1C244B]">Ważne dla działalności gospodarczej (pkt 148, 374 ppkt 2b):</strong>{' '}
            Dla osób prowadzących działalność pozarolniczą (JDG) zasiłki ustala i wypłaca wyłącznie ZUS, a zgodnie z pkt 148 nie stosuje się proporcjonalnego zmniejszania zasiłku ani zmiany wymiaru rodzicielskiego. Wszystkie wnioski i oświadczenia można złożyć papierowo albo elektronicznie przez PUE ZUS (str. 4).
          </p>
        </div>
      </div>
    </div>
  );
};
