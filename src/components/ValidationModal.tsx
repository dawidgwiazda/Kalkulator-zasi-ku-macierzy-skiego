import React, { useId, useRef } from 'react';
import { AlertCircle, ArrowRight, X } from 'lucide-react';
import { ValidationIssue } from '../utils/maternityCalculator';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';

interface ValidationModalProps {
  open: boolean;
  issues: ValidationIssue[];
  onClose: () => void;
  onJumpToIssue: (issue: ValidationIssue) => void;
}

const STEP_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Krok 1 · Działalność i daty',
  2: 'Krok 2 · Kod ZUS i składki',
  3: 'Krok 3 · Wariant i urlop',
};

const DRAWER_LABELS: Record<'months' | 'specialCases' | 'leaveTax', string> = {
  months: 'Tabela 12 miesięcy',
  specialCases: 'Przypadki szczególne',
  leaveTax: 'Urlopy i podatki PIT',
};

export const ValidationModal: React.FC<ValidationModalProps> = ({
  open,
  issues,
  onClose,
  onJumpToIssue,
}) => {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap({
    open: open && issues.length > 0,
    containerRef: panelRef,
    initialFocusRef: closeRef,
    onClose,
  });

  const firstIssue = issues[0];
  if (!open || !firstIssue) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="no-print fixed inset-0 z-[60] flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-[#1C244B]/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        className="relative z-10 flex max-h-[88vh] w-full max-w-xl flex-col border border-[#E1E6EF] bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-red-200 bg-red-50 px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
            <div>
              <h2
                id={titleId}
                className="font-display text-base font-semibold text-red-950 sm:text-lg"
              >
                Uzupełnij lub popraw brakujące dane ({issues.length})
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-red-900">
                Aby kalkulator podał dokładny wynik zgodny z wytycznymi ZUS, popraw poniższe pola
                krok po kroku:
              </p>
            </div>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Zamknij komunikat o brakujących danych"
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center border border-red-200 bg-white text-red-900 transition-colors hover:border-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4">
          {issues.map((issue, index) => (
            <div
              key={issue.id}
              className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-[#0141E4]">
                  {index + 1}. {STEP_LABELS[issue.step]}
                  {issue.drawer ? ` · ${DRAWER_LABELS[issue.drawer]}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => onJumpToIssue(issue)}
                  className="inline-flex min-h-[44px] items-center gap-1 border border-[#0141E4] bg-white px-2.5 py-1 text-xs font-medium text-[#0141E4] transition-colors hover:bg-[#0141E4] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4] sm:min-h-[36px]"
                >
                  <span>Przejdź do pola</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 font-display text-sm font-semibold text-[#1C244B]">
                {issue.fieldLabel}
              </p>
              <p className="mt-1 text-xs font-medium text-red-800">{issue.message}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#525B66]">{issue.hint}</p>
              {issue.legalBasis && (
                <p className="mt-1.5 font-mono text-[11px] leading-snug text-[#525B66]">
                  <strong className="font-semibold text-[#1C244B]">Podstawa prawna:</strong>{' '}
                  {issue.legalBasis}
                </p>
              )}
            </div>
          ))}
        </div>

        <footer className="flex flex-col-reverse gap-2.5 border-t border-[#E1E6EF] bg-[#F3F5F8] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] border border-[#E1E6EF] bg-white px-4 py-2 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            Zamknij
          </button>
          <button
            type="button"
            onClick={() => onJumpToIssue(firstIssue)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#0141E4] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            <span>Popraw od Kroku {firstIssue.step}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </footer>
      </div>
    </div>
  );
};
