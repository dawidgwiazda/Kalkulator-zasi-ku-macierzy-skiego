import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckSquare,
  ExternalLink,
  FileText,
  Info,
  RotateCcw,
} from 'lucide-react';
import {
  CalculationResult,
  SurveyCalculatorInput,
  formatShortPolishDate,
} from '../utils/maternityCalculator';
import {
  buildZusDeadlinesIcs,
  triggerTextFileDownload,
} from '../utils/b2bExports';
import {
  DocumentChecklistOwner,
  buildZusDocumentsChecklist,
} from '../utils/zusDocuments';

interface ZusDocumentsDrawerProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
  caseReference?: string;
  checkedIds?: string[];
  onToggleChecked?: (id: string) => void;
  onClearChecked?: () => void;
}

const OWNER_META: Record<
  DocumentChecklistOwner,
  { label: string; badgeClass: string }
> = {
  klientka: {
    label: 'Klientka',
    badgeClass: 'border-[#1C244B]/20 bg-[#F3E8ED] text-[#1C244B]',
  },
  ksiegowa: {
    label: 'Księgowa',
    badgeClass: 'border-[#1C244B] bg-[#1C244B] text-white',
  },
  wspolne: {
    label: 'Klientka / Księgowa',
    badgeClass: 'border-[#0141E4]/35 bg-[#F3F5F8] text-[#0141E4]',
  },
};

export const ZusDocumentsDrawer: React.FC<ZusDocumentsDrawerProps> = ({
  input,
  result,
  caseReference,
  checkedIds,
  onToggleChecked,
  onClearChecked,
}) => {
  const [localCheckedIds, setLocalCheckedIds] = useState<string[]>([]);
  const effectiveCheckedIds = checkedIds ?? localCheckedIds;

  const toggleItem = (id: string) => {
    if (onToggleChecked) {
      onToggleChecked(id);
      return;
    }
    setLocalCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const clearAll = () => {
    if (onClearChecked) {
      onClearChecked();
      return;
    }
    setLocalCheckedIds([]);
  };

  const items = useMemo(() => buildZusDocumentsChecklist(input, result), [input, result]);
  const activeItems = useMemo(() => items.filter((item) => item.appliesNow), [items]);
  const optionalItems = useMemo(() => items.filter((item) => !item.appliesNow), [items]);

  const checkedSet = useMemo(() => new Set(effectiveCheckedIds), [effectiveCheckedIds]);
  const completedCount = useMemo(
    () => activeItems.filter((item) => checkedSet.has(item.id)).length,
    [activeItems, checkedSet]
  );
  const progressPercent =
    activeItems.length > 0 ? Math.round((completedCount / activeItems.length) * 100) : 0;

  const noSicknessInsurance =
    !result.basis.eligibleForMaternityZus && !result.basis.blockedByDebt;
  const isResigned = result.resignationEqualization.enabled;
  const show815Deadline =
    input.activeVariant === 'flat815' || input.selectedVariants.flat815;

  const handleDownloadIcs = () => {
    if (noSicknessInsurance) return;
    const ics = buildZusDeadlinesIcs(input, result, { caseReference });
    triggerTextFileDownload(
      ics,
      'terminy-zus-macierzynski.ics',
      'text/calendar;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6">
      <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex items-start gap-3">
          <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          <div className="min-w-0 flex-1 text-sm leading-relaxed text-[#1F242E]">
            <p className="font-medium text-[#1C244B]">
              Najważniejsze terminy dla Twojej sytuacji (JDG)
            </p>
            {noSicknessInsurance ? (
              <p className="mt-1 text-[#525B66]">
                Brak prawa do zasiłku macierzyńskiego z JDG (brak aktywnego dobrowolnego
                ubezpieczenia chorobowego lub kod 05 40 — Ulga na start). Terminy wniosków
                zasiłkowych w ZUS oraz eksport kalendarza (.ics) nie mają zastosowania.
              </p>
            ) : (
              <>
                <p className="mt-1 text-[#525B66]">
                  {show815Deadline && (
                    <>
                      Wniosek o stawkę 81,5%: do{' '}
                      <strong className="font-mono text-[#1C244B] tabular-nums">
                        {formatShortPolishDate(result.milestones.longApplicationDeadline)}
                      </strong>
                    </>
                  )}
                  {!isResigned ? (
                    <>
                      {show815Deadline ? ' · ' : ''}
                      Wniosek o rodzicielski: przed{' '}
                      <strong className="font-mono text-[#1C244B] tabular-nums">
                        {formatShortPolishDate(result.milestones.parentalStart)}
                      </strong>
                      .
                    </>
                  ) : (
                    <>
                      {show815Deadline ? ' · ' : ''}
                      Rezygnacja z rodzicielskiego (powrót do JDG:{' '}
                      <strong className="font-mono text-[#1C244B] tabular-nums">
                        {formatShortPolishDate(result.milestones.returnToWorkDate)}
                      </strong>
                      ).
                    </>
                  )}
                </p>
                {result.basis.blockedByDebt && (
                  <p className="mt-1.5 text-xs text-red-800">
                    Uwaga (zadłużenie ZUS &gt; 1%): termin 21 dni na wniosek nadal obowiązuje, a
                    uregulowanie zaległości w ciągu 6 miesięcy od powstania prawa odblokowuje
                    wypłatę (art. 2a ustawy zasiłkowej).
                  </p>
                )}
              </>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadIcs}
                disabled={noSicknessInsurance}
                title={
                  noSicknessInsurance
                    ? 'Brak prawa do zasiłku z JDG — eksport terminów zasiłkowych nie dotyczy'
                    : undefined
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#0141E4] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C244B] disabled:cursor-not-allowed disabled:bg-[#94A3B8] disabled:opacity-70"
              >
                <CalendarPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Dodaj terminy do kalendarza (.ics)
              </button>

              <a
                href="https://www.zus.pl/pue"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#1C244B] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
              >
                Otwórz eZUS (PUE ZUS)
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>

      <section aria-labelledby="active-docs-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
            <h3
              id="active-docs-heading"
              className="font-display text-base font-semibold text-[#1C244B]"
            >
              Wymagane w Twoim wariancie ({activeItems.length})
            </h3>
          </div>

          {completedCount > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3 py-1.5 text-xs font-medium text-[#525B66] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Wyczyść odhaczenia
            </button>
          )}
        </div>

        <div
          data-testid="docs-checklist-progress"
          className="mb-3 border border-[#E1E6EF] bg-[#F3F5F8] px-3.5 py-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#1C244B]">
              Skompletowano:{' '}
              <span className="font-mono font-semibold tabular-nums text-[#0141E4]">
                {completedCount} / {activeItems.length}
              </span>
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#525B66]">
              {progressPercent}%
            </span>
          </div>
          <div
            className="mt-1.5 h-1.5 w-full bg-[#E1E6EF]"
            role="progressbar"
            aria-valuenow={completedCount}
            aria-valuemin={0}
            aria-valuemax={activeItems.length}
            aria-label="Postęp kompletowania dokumentów ZUS"
          >
            <div
              className="h-full bg-[#0141E4] transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {activeItems.length === 0 ? (
          <p className="border border-[#E1E6EF] bg-white p-4 text-xs leading-relaxed text-[#525B66]">
            W wybranym scenariuszu (brak dobrowolnego ubezpieczenia chorobowego w JDG) nie występują
            wymagane wnioski zasiłkowe w ZUS. Pełną listę dokumentów na przyszłość znajdziesz w
            sekcji poniżej.
          </p>
        ) : (
          <div className="divide-y divide-[#E1E6EF] border border-[#E1E6EF] bg-white">
            {activeItems.map((item) => {
              const isChecked = checkedSet.has(item.id);
              const ownerMeta = OWNER_META[item.owner];
              const checkboxId = `zus-doc-check-${item.id}`;
              return (
                <article
                  key={item.id}
                  className={`p-4 transition-colors ${
                    isChecked ? 'bg-[#F3F5F8]/70 opacity-75' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <label
                      htmlFor={checkboxId}
                      className="flex min-h-[44px] min-w-[44px] -ml-2 -mt-2 shrink-0 cursor-pointer items-center justify-center"
                    >
                      <input
                        id={checkboxId}
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleItem(item.id)}
                        aria-label={`Oznacz jako skompletowane: ${item.title}`}
                        className="h-4 w-4 cursor-pointer accent-[#0141E4]"
                      />
                    </label>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor={checkboxId}
                          className={`cursor-pointer font-display text-sm font-semibold transition-colors ${
                            isChecked
                              ? 'text-[#525B66] line-through'
                              : 'text-[#1C244B] hover:text-[#0141E4]'
                          }`}
                        >
                          {item.title}
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-block border px-2 py-0.5 text-[11px] font-medium ${ownerMeta.badgeClass}`}
                          >
                            {ownerMeta.label}
                          </span>
                          <span className="font-mono text-xs text-[#525B66]">{item.reference}</span>
                        </div>
                      </div>
                      {item.deadline && (
                        <p className="mt-1 text-xs font-medium text-[#0141E4]">{item.deadline}</p>
                      )}
                      <p className="mt-1.5 text-sm leading-relaxed text-[#1F242E]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {optionalItems.length > 0 && (
        <section aria-labelledby="other-docs-heading">
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#525B66]" aria-hidden="true" />
            <h3 id="other-docs-heading" className="font-display text-sm font-semibold text-[#525B66]">
              Pozostałe sytuacje i dokumenty ZUS ({optionalItems.length})
            </h3>
          </div>

          <div className="divide-y divide-[#E1E6EF] border border-[#E1E6EF] bg-[#F3F5F8]/60">
            {optionalItems.map((item) => {
              const ownerMeta = OWNER_META[item.owner];
              return (
                <article key={item.id} className="p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-medium text-[#1C244B]">{item.title}</h4>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-block border px-2 py-0.5 text-[11px] font-medium ${ownerMeta.badgeClass}`}
                      >
                        {ownerMeta.label}
                      </span>
                      <span className="font-mono text-xs text-[#525B66]">{item.reference}</span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#525B66]">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <div className="border border-[#E1E6EF] bg-[#F3E8ED]/55 p-4 text-xs leading-relaxed text-[#1F242E]">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1C244B]" aria-hidden="true" />
          <p>
            <strong className="text-[#1C244B]">
              Ważne dla działalności pozarolniczej (stan prawny 1.01.2027 r.):
            </strong>{' '}
            Dla osób prowadzących JDG zasiłki ustala i wypłaca wyłącznie ZUS, a aktywność w firmie
            nie zmniejsza proporcjonalnie zasiłku macierzyńskiego ani nie wydłuża urlopu
            rodzicielskiego. Wnioski (w tym elektroniczne formularze{' '}
            <strong className="font-mono text-[#1C244B]">ZAM</strong>,{' '}
            <strong className="font-mono text-[#1C244B]">Z-15</strong>,{' '}
            <strong className="font-mono text-[#1C244B]">ZAS-53</strong>) składa się przez{' '}
            <strong>eZUS (PUE ZUS)</strong> zgodnie z rozp.{' '}
            <strong className="text-[#1C244B]">Dz.U. 2026 poz. 1316</strong> oraz komunikatem ZUS z{' '}
            <strong className="text-[#1C244B]">13.11.2026 r.</strong> (likwidacja odrębnego
            zaświadczenia Z-3b przy wnioskach składanych przez ubezpieczonego na eZUS).
          </p>
        </div>
      </div>
    </div>
  );
};
