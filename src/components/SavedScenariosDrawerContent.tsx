import React from 'react';
import { BookmarkPlus, Copy, Trash2 } from 'lucide-react';
import { INSURANCE_CODE_META, formatPLN } from '../utils/maternityCalculator';
import { SavedScenario } from '../utils/scenariosStorage';

export interface SavedScenariosDrawerContentProps {
  saveName: string;
  currentMonthlyNet30: number;
  savedScenarios: SavedScenario[];
  onChangeSaveName: (value: string) => void;
  onSaveScenario: (e: React.FormEvent) => void;
  onLoadScenario: (scenario: SavedScenario) => void;
  onDuplicateScenario: (id: string) => void;
  onDeleteScenario: (id: string) => void;
}

export const SavedScenariosDrawerContent: React.FC<SavedScenariosDrawerContentProps> = ({
  saveName,
  currentMonthlyNet30,
  savedScenarios,
  onChangeSaveName,
  onSaveScenario,
  onLoadScenario,
  onDuplicateScenario,
  onDeleteScenario,
}) => {
  return (
    <div className="space-y-6">
      <form
        onSubmit={onSaveScenario}
        className="space-y-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4"
      >
        <label
          htmlFor="scenario-name-input"
          className="block font-display text-sm font-semibold text-[#1C244B]"
        >
          Zapisz bieżący scenariusz
        </label>
        <input
          id="scenario-name-input"
          type="text"
          value={saveName}
          onChange={(e) => onChangeSaveName(e.target.value)}
          placeholder="np. Pełny ZUS 0510 — podstawa 6000 zł"
          className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-sm text-[#1F242E] focus:border-[#0141E4] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#0141E4] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1C244B]"
        >
          <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
          Zapisz wariant ({formatPLN(currentMonthlyNet30, 0)} / mies. netto)
        </button>
      </form>

      <div className="space-y-2.5">
        <h3 className="font-display text-sm font-semibold text-[#1C244B]">
          Twoja lista ({savedScenarios.length})
        </h3>
        {savedScenarios.length === 0 ? (
          <p className="border border-[#E1E6EF] bg-white p-4 text-xs text-[#69727D]">
            Nie masz jeszcze zapisanych wariantów. Zapisz bieżące ustawienia powyżej, aby wrócić do
            nich później.
          </p>
        ) : (
          savedScenarios.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 border border-[#E1E6EF] bg-white p-3.5"
            >
              <button
                type="button"
                onClick={() => onLoadScenario(item)}
                className="min-h-[44px] min-w-0 flex-1 text-left"
              >
                <span className="block truncate font-display text-sm font-semibold text-[#1C244B] hover:text-[#0141E4]">
                  {item.label}
                </span>
                {item.caseReference && (
                  <span className="mt-0.5 block truncate text-[11px] text-[#1C244B]">
                    Sprawa: {item.caseReference}
                  </span>
                )}
                <span className="mt-0.5 block text-xs text-[#69727D]">
                  Kod {INSURANCE_CODE_META[item.input.insuranceCode].codeLabel} ·{' '}
                  <span className="font-mono tabular-nums text-[#0141E4]">
                    {formatPLN(item.summary.phase1MonthlyNet30)}/mies.
                  </span>{' '}
                  · łącznie{' '}
                  <span className="font-mono tabular-nums">
                    {formatPLN(item.summary.totalPrimaryNet, 0)}
                  </span>
                </span>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onDuplicateScenario(item.id)}
                  aria-label={`Duplikuj wariant ${item.label}`}
                  title="Duplikuj wariant"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#E1E6EF] text-[#69727D] transition-colors hover:border-[#0141E4] hover:text-[#0141E4]"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteScenario(item.id)}
                  aria-label={`Usuń wariant ${item.label}`}
                  title="Usuń wariant"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#E1E6EF] text-[#69727D] transition-colors hover:border-red-600 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
