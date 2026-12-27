import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  width?: 'md' | 'lg';
  footerNote?: string;
  children: React.ReactNode;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  width = 'md',
  footerNote,
  children,
}) => {
  const headingId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    const timer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 20);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const widthClass = width === 'lg' ? 'sm:max-w-3xl' : 'sm:max-w-xl';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
    >
      <div
        className="fixed inset-0 bg-[#1C244B]/45 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 flex h-full w-full flex-col bg-white shadow-2xl border-l border-[#E1E6EF] ${widthClass}`}
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#E1E6EF] bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id={headingId}
              className="font-display text-lg font-semibold leading-snug text-[#1C244B]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-sm leading-relaxed text-[#69727D]">{subtitle}</p>
            )}
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Zamknij panel boczny"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center border border-[#E1E6EF] bg-white text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>

        <footer className="sticky bottom-0 z-10 flex items-center justify-between gap-4 border-t border-[#E1E6EF] bg-[#F3F5F8] px-5 py-3.5 sm:px-6">
          <p className="text-xs leading-relaxed text-[#69727D]">
            {footerNote ?? 'Zmiany zapisują się i przeliczają wynik automatycznie.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] shrink-0 bg-[#0141E4] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            Gotowe
          </button>
        </footer>
      </div>
    </div>
  );
};
