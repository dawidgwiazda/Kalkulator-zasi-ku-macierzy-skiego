import React, { useId, useRef } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';

interface ResetConfirmationModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ResetConfirmationModal: React.FC<ResetConfirmationModalProps> = ({
  open,
  onCancel,
  onConfirm,
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap({
    open,
    containerRef: panelRef,
    initialFocusRef: cancelRef,
    onClose: onCancel,
  });

  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="no-print fixed inset-0 z-[65] flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-[#1C244B]/60 backdrop-blur-[1px]"
        onClick={onCancel}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col border border-[#E1E6EF] bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-red-200 bg-red-50 px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-red-800">
                Storno kalkulacji · Operacja nieodwracalna
              </p>
              <h2
                id={titleId}
                className="mt-0.5 font-display text-base font-semibold text-red-950 sm:text-lg"
              >
                Storno i całkowite zerowanie arkusza kalkulacji
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Zamknij okno potwierdzenia zerowania"
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center border border-red-200 bg-white text-red-900 transition-colors hover:border-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div
          id={descriptionId}
          className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-5 py-4 text-sm text-[#1F242E]"
        >
          <p className="font-medium leading-relaxed text-[#1C244B]">
            Czy na pewno chcesz wykonać pełne storno wprowadzonych danych i wyzerować bieżący
            arkusz ankiety?{' '}
            <span className="text-red-800">Utracisz bezpowrotnie wszystkie wpisane dane:</span>
          </p>

          <ul className="space-y-2 border border-[#E1E6EF] bg-[#F3F5F8] p-3.5 text-xs leading-relaxed text-[#1F242E]">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-red-700" aria-hidden="true" />
              <span>
                <strong>Parametry ubezpieczenia i daty</strong> — data porodu, dzień przystąpienia
                do chorobowego, kod ZUS, planowane L4 oraz wybór wariantu urlopu.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-red-700" aria-hidden="true" />
              <span>
                <strong>Zadeklarowane podstawy wymiaru składek</strong> — wszystkie ręczne kwoty z
                tabeli 12 miesięcy oraz wpisane okresy zmian kodów ZUS.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-red-700" aria-hidden="true" />
              <span>
                <strong>Założenia podatkowe i przypadki szczególne</strong> — stawka PIT, ulgi,
                przerwy w ubezpieczeniu oraz powrót do wyjściowego arkusza bazowego.
              </span>
            </li>
          </ul>

          <p className="text-xs leading-relaxed text-[#69727D]">
            Warianty zapisane wcześniej w zakładce <strong>„Zapisane”</strong> nie zostaną usunięte.
            Jeśli chcesz zachować obecne wyliczenie, najpierw anuluj i zapisz bieżący wariant.
          </p>
        </div>

        <footer className="flex flex-col-reverse gap-2.5 border-t border-[#E1E6EF] bg-[#F3F5F8] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="min-h-[44px] border border-[#E1E6EF] bg-white px-4 py-2 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            Anuluj — zachowaj dane
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-red-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Potwierdź storno i wyzeruj wszystkie dane</span>
          </button>
        </footer>
      </div>
    </div>
  );
};
