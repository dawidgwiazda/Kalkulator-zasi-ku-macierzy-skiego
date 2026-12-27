import React from 'react';
import { BookmarkPlus, Lock } from 'lucide-react';

export type HeaderWizardStep = 1 | 2 | 3 | 4;

const STEP_META: { step: HeaderWizardStep; shortLabel: string; fullLabel: string }[] = [
  { step: 1, shortLabel: '1. Daty', fullLabel: '1. Działalność i daty' },
  { step: 2, shortLabel: '2. Składki', fullLabel: '2. Kod ZUS i składki' },
  { step: 3, shortLabel: '3. Wariant', fullLabel: '3. Wariant i urlop' },
  { step: 4, shortLabel: '4. Wynik', fullLabel: '4. Wynik netto' },
];

export interface AppHeaderNavProps {
  step: HeaderWizardStep;
  savedScenariosCount: number;
  onSelectStep: (step: HeaderWizardStep) => void;
  onOpenDrawer: (drawer: 'months' | 'documents' | 'saved') => void;
  onLockApp: () => void;
}

export const AppHeaderNav: React.FC<AppHeaderNavProps> = ({
  step,
  savedScenariosCount,
  onSelectStep,
  onOpenDrawer,
  onLockApp,
}) => {
  return (
    <>
      {/* 3-strefowy jednowierszowy pasek górny (max 64px wysokości na mobile) */}
      <header className="no-print sticky top-0 z-30 h-16 border-b border-[#E1E6EF] bg-white">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4 md:gap-8 md:px-6">
          {/* Strefa 1: Marka */}
          <button
            type="button"
            onClick={() => onSelectStep(1)}
            className="flex min-h-[44px] min-w-0 items-center gap-2 text-left sm:gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#1C244B] font-display text-sm font-semibold text-white">
              KM
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-display text-sm font-semibold text-[#1C244B] sm:text-base">
                Kalkulator Macierzyński
              </span>
              <span className="hidden truncate text-[11px] text-[#69727D] sm:block">
                jednazmam.pl · Komentarz ZUS 2023
              </span>
            </span>
          </button>

          {/* Strefa 2: Szybkie okna boczne (desktop) */}
          <nav
            aria-label="Szybkie okna boczne"
            className="hidden items-center gap-6 md:flex"
          >
            <button
              type="button"
              onClick={() => onOpenDrawer('months')}
              className="min-h-[44px] whitespace-nowrap text-sm font-medium text-[#1C244B] transition-colors hover:text-[#0141E4]"
            >
              12 miesięcy
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawer('documents')}
              className="min-h-[44px] whitespace-nowrap text-sm font-medium text-[#1C244B] transition-colors hover:text-[#0141E4]"
            >
              Dokumenty ZUS
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawer('saved')}
              className="min-h-[44px] whitespace-nowrap text-sm font-medium text-[#1C244B] transition-colors hover:text-[#0141E4]"
            >
              Zapisane ({savedScenariosCount})
            </button>
          </nav>

          {/* Strefa 3: Główna akcja */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onLockApp}
              aria-label="Zablokuj aplikację kodem PIN"
              title="Zablokuj aplikację"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border border-[#E1E6EF] bg-white px-2.5 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] sm:px-3"
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Zablokuj</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawer('saved')}
              aria-label={`Zapisz lub przeglądaj zapisane warianty (${savedScenariosCount})`}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap bg-[#0141E4] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1C244B] sm:px-4 sm:text-sm"
            >
              <BookmarkPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Zapisz</span>
            </button>
          </div>
        </div>
      </header>

      {/* Pasek postępu 4 podstron (niesticky — na mobile nie zabiera miejsca na stałe) */}
      <nav
        aria-label="Kroki kalkulatora"
        className="no-print border-b border-[#E1E6EF] bg-white"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-4 divide-x divide-[#E1E6EF]">
          {STEP_META.map((item) => {
            const isCurrent = step === item.step;
            const isCompleted = step > item.step;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => onSelectStep(item.step)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`min-h-[44px] px-2 py-3 text-center text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0141E4] sm:px-4 sm:text-sm ${
                  isCurrent
                    ? 'border-b-2 border-[#0141E4] bg-[#F3F5F8] font-semibold text-[#0141E4]'
                    : isCompleted
                      ? 'bg-white text-[#1C244B] hover:bg-[#F3F5F8]'
                      : 'bg-white text-[#69727D] hover:bg-[#F3F5F8] hover:text-[#1C244B]'
                }`}
              >
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.fullLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
