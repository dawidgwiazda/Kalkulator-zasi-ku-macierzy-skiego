import React, { useCallback, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ClipboardList, Info, TrendingUp, X } from 'lucide-react';
import { FIELD_HELP_CONTENT, FieldHelpKey } from '../utils/fieldHelpContent';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';

interface FieldInfoButtonProps {
  helpKey: FieldHelpKey;
  className?: string;
}

export const FieldInfoButton: React.FC<FieldInfoButtonProps> = ({ helpKey, className = '' }) => {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const content = FIELD_HELP_CONTENT[helpKey];

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  useDialogFocusTrap({
    open,
    containerRef: panelRef,
    initialFocusRef: closeRef,
    onClose: handleClose,
  });

  const modalDialog =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(e) => e.stopPropagation()}
            className="no-print fixed inset-0 z-[70] flex items-center justify-center p-4"
          >
            <div
              className="fixed inset-0 bg-[#1C244B]/55 backdrop-blur-[1px]"
              onClick={handleClose}
              aria-hidden="true"
            />

            <div
              ref={panelRef}
              className="relative z-10 w-full max-w-lg border border-[#E1E6EF] bg-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#E1E6EF] bg-[#F3F5F8] px-5 py-4">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0141E4] text-white">
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3
                      id={titleId}
                      className="font-display text-base font-semibold leading-snug text-[#1C244B]"
                    >
                      {content.title}
                    </h3>
                    <p className="mt-0.5 font-mono text-[11px] font-medium text-[#0141E4]">
                      {content.pdfRef}
                    </p>
                  </div>
                </div>

                <button
                  ref={closeRef}
                  type="button"
                  onClick={handleClose}
                  aria-label="Zamknij informację o polu"
                  className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center border border-[#E1E6EF] bg-white text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="max-h-[72vh] space-y-4 overflow-y-auto overscroll-contain px-5 py-4 text-sm">
                <div>
                  <p className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-wide text-[#0141E4]">
                    <ClipboardList className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Co wpisać i skąd wziąć dane</span>
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[#1F242E]">{content.whatToEnter}</p>
                </div>

                <div className="border-t border-[#E1E6EF] pt-3.5">
                  <p className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-wide text-[#1C244B]">
                    <TrendingUp className="h-3.5 w-3.5 shrink-0 text-[#0141E4]" aria-hidden="true" />
                    <span>Jak to wpływa na wyliczenie zasiłku</span>
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#1F242E]">
                    {content.howItAffects}
                  </p>
                </div>

                <div className="border border-[#E1E6EF] border-l-4 border-l-[#1C244B] bg-[#F3F5F8] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-wide text-[#1C244B]">
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#0141E4]" aria-hidden="true" />
                      <span>Wytyczne ZUS (dla księgowej)</span>
                    </p>
                    <span className="font-mono text-[11px] font-medium text-[#0141E4]">
                      {content.pdfRef}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#1F242E]">{content.zusRule}</p>
                </div>
              </div>

              <div className="flex justify-end border-t border-[#E1E6EF] bg-[#F3F5F8] px-5 py-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[44px] bg-[#0141E4] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
                >
                  Rozumiem
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={`Informacja o polu: ${content.title}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={`Pomoc: ${content.title}`}
        className={`group inline-flex shrink-0 items-center justify-center rounded-full p-2 -m-2 align-middle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0141E4] ${className}`}
      >
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#628AEF]/80 bg-[#F3F5F8] text-[#1C244B] transition-colors group-hover:border-[#0141E4] group-hover:bg-[#0141E4] group-hover:text-white group-focus-visible:border-[#0141E4] group-focus-visible:bg-[#0141E4] group-focus-visible:text-white">
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </button>

      {modalDialog}
    </>
  );
};
