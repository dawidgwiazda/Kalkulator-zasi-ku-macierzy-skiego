import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { usePopoverLayer } from '../../hooks/useDialogFocusTrap';
import {
  PICKER_MAX_YEAR,
  PICKER_MIN_YEAR,
  PICKER_YEARS,
  POLISH_MONTHS_FULL,
  POLISH_MONTHS_SHORT_LABELS,
  PopoverCoords,
  buildMonthKey,
  computePopoverPosition,
  formatMonthKeyToPolish,
  getLocalCurrentMonthKey,
  isMonthKeyDisabled,
  parsePolishMonthInput,
  resolveInitialMonthViewYear,
} from './datePickerUtils';

export interface MonthPickerProps {
  id?: string;
  value: string; // YYYY-MM lub ''
  onChange: (monthKey: string) => void;
  onBlur?: (monthKey: string) => void;
  min?: string; // YYYY-MM
  max?: string; // YYYY-MM
  disabled?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  ariaInvalid?: boolean;
  className?: string;
}

const DEFAULT_POPOVER_WIDTH = 304;
const DEFAULT_POPOVER_HEIGHT = 296;

export const MonthPicker: React.FC<MonthPickerProps> = ({
  id,
  value,
  onChange,
  onBlur,
  min,
  max,
  disabled = false,
  allowClear = false,
  placeholder = 'MM.RRRR',
  ariaLabel,
  ariaInvalid = false,
  className = '',
}) => {
  const generatedId = useId();
  const errorId = `${id ?? generatedId}-format-error`;
  const popoverId = `${id ?? generatedId}-popover`;

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const isInputFocusedRef = useRef(false);

  const [draft, setDraft] = useState<string>(() => formatMonthKeyToPolish(value));
  const [formatError, setFormatError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(() =>
    resolveInitialMonthViewYear({ value, min, max })
  );
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const currentMonthKey = useMemo(() => getLocalCurrentMonthKey(), []);
  const currentMonthDisabled = useMemo(
    () => isMonthKeyDisabled(currentMonthKey, min, max),
    [currentMonthKey, min, max]
  );

  useEffect(() => {
    const formatted = formatMonthKeyToPolish(value);
    if (isInputFocusedRef.current) {
      const parsedDraft = parsePolishMonthInput(draft);
      if (parsedDraft.ok && parsedDraft.monthKey === value) {
        return;
      }
      if (draft.trim() === '' && value === '') {
        return;
      }
    }
    setDraft(formatted);
    setFormatError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const closePopover = useCallback(() => {
    setOpen(false);
  }, []);

  // Rejestracja na stosie warstw: Escape zamyka najpierw MonthPicker, a nie SideDrawer pod spodem
  usePopoverLayer(open, closePopover);

  const openPopover = useCallback(() => {
    if (disabled) return;
    setViewYear(resolveInitialMonthViewYear({ value, min, max, currentMonthKey }));
    setOpen(true);
  }, [disabled, value, min, max, currentMonthKey]);

  const updatePosition = useCallback(() => {
    if (!wrapperRef.current || typeof window === 'undefined') return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const popEl = popoverRef.current;
    const maxAllowedWidth = Math.max(260, window.innerWidth - 16);
    const popoverWidth = Math.min(popEl?.offsetWidth || DEFAULT_POPOVER_WIDTH, maxAllowedWidth);
    const popoverHeight = popEl?.offsetHeight || DEFAULT_POPOVER_HEIGHT;

    setCoords(
      computePopoverPosition({
        anchorRect: rect,
        popoverWidth,
        popoverHeight,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      })
    );
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const rafId = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, updatePosition, viewYear]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (wrapperRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleReposition = () => {
      updatePosition();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const commitDraftOnBlur = useCallback(
    (rawDraft: string) => {
      const trimmed = rawDraft.trim();
      if (!trimmed) {
        setFormatError(null);
        setDraft('');
        if (value !== '') {
          onChange('');
        }
        onBlur?.('');
        return;
      }

      const parsed = parsePolishMonthInput(trimmed);
      if (parsed.ok) {
        setFormatError(null);
        setDraft(formatMonthKeyToPolish(parsed.monthKey));
        if (parsed.monthKey !== value) {
          onChange(parsed.monthKey);
        }
        onBlur?.(parsed.monthKey);
      } else if (parsed.reason === 'range') {
        setFormatError(`Rok musi mieścić się w zakresie ${PICKER_MIN_YEAR}–${PICKER_MAX_YEAR}.`);
      } else {
        setFormatError('Wpisz poprawny miesiąc w formacie MM.RRRR (np. 01.2026).');
      }
    },
    [value, onChange, onBlur]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = e.target.value;
    setDraft(nextRaw);

    const trimmed = nextRaw.trim();
    if (!trimmed) {
      setFormatError(null);
      if (value !== '') {
        onChange('');
      }
      return;
    }

    const parsed = parsePolishMonthInput(trimmed);
    if (parsed.ok) {
      setFormatError(null);
      if (parsed.monthKey !== value) {
        onChange(parsed.monthKey);
      }
      setViewYear(Number(parsed.monthKey.slice(0, 4)));
    }
  };

  const handleInputBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isInputFocusedRef.current = false;
    const related = e.relatedTarget as Node | null;
    if (related && (popoverRef.current?.contains(related) || wrapperRef.current?.contains(related))) {
      return;
    }
    commitDraftOnBlur(draft);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && !open && !disabled) {
      e.preventDefault();
      openPopover();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      commitDraftOnBlur(draft);
      setOpen(false);
    }
  };

  const handleSelectMonth = (monthKey: string) => {
    if (isMonthKeyDisabled(monthKey, min, max)) return;
    setFormatError(null);
    setDraft(formatMonthKeyToPolish(monthKey));
    onChange(monthKey);
    onBlur?.(monthKey);
    setOpen(false);
    inputRef.current?.focus();
  };

  const handleClear = () => {
    setFormatError(null);
    setDraft('');
    onChange('');
    onBlur?.('');
    setOpen(false);
    inputRef.current?.focus();
  };

  const canGoPrevYear = viewYear > PICKER_MIN_YEAR;
  const canGoNextYear = viewYear < PICKER_MAX_YEAR;
  const isInvalid = Boolean(ariaInvalid || formatError);

  return (
    <div className={className}>
      <div
        ref={wrapperRef}
        className={`relative flex min-h-[44px] w-full items-center border bg-white transition-colors focus-within:border-[#0141E4] ${
          isInvalid ? 'border-red-500' : 'border-[#E1E6EF]'
        } ${disabled ? 'bg-[#F3F5F8] opacity-65' : ''}`}
      >
        <input
          ref={inputRef}
          id={id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={draft}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-invalid={isInvalid ? 'true' : undefined}
          aria-describedby={formatError ? errorId : undefined}
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          onFocus={() => {
            isInputFocusedRef.current = true;
          }}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          onKeyDown={handleInputKeyDown}
          className="min-h-[42px] w-full min-w-0 bg-transparent px-2.5 font-mono text-base tabular-nums text-[#1F242E] placeholder:text-[#9AA3B0] focus:outline-none sm:text-sm"
        />

        {allowClear && draft && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Wyczyść miesiąc"
            className="inline-flex min-h-[42px] min-w-[34px] shrink-0 items-center justify-center text-[#69727D] transition-colors hover:text-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0141E4]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={() => (open ? closePopover() : openPopover())}
          aria-label={open ? 'Zamknij wybór miesiąca' : 'Otwórz wybór miesiąca'}
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          className={`inline-flex min-h-[42px] min-w-[40px] shrink-0 items-center justify-center border-l border-[#E1E6EF] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0141E4] ${
            open
              ? 'bg-[#1C244B] text-white'
              : 'bg-[#F8FAFC] text-[#1C244B] hover:bg-[#EEF2FF] hover:text-[#0141E4]'
          }`}
        >
          <Calendar className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {formatError && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-red-700">
          {formatError}
        </p>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            id={popoverId}
            tabIndex={-1}
            role="dialog"
            aria-label="Wybór miesiąca i roku"
            data-picker-popover="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={
              coords
                ? { top: `${coords.top}px`, left: `${coords.left}px` }
                : { top: '-9999px', left: '-9999px' }
            }
            className="no-print fixed z-[70] w-[min(312px,calc(100vw-16px))] rounded-xl border border-[#D4DCE8] bg-white p-4 shadow-2xl focus:outline-none"
          >
            {/* Nagłówek wyboru roku */}
            <div className="flex items-center justify-between gap-2 border-b border-[#E1E6EF] pb-3">
              <button
                type="button"
                disabled={!canGoPrevYear}
                onClick={() => setViewYear((y) => Math.max(PICKER_MIN_YEAR, y - 1))}
                aria-label="Poprzedni rok"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E1E6EF] bg-white text-[#1C244B] transition-colors hover:border-[#0141E4] hover:bg-[#F3F5F8] hover:text-[#0141E4] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <select
                aria-label="Wybierz rok"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="h-10 min-w-0 flex-1 rounded-lg border border-[#E1E6EF] bg-[#F8FAFC] px-3 text-center font-mono text-base font-semibold tabular-nums text-[#1C244B] focus:border-[#0141E4] focus:bg-white focus:outline-none sm:text-sm"
              >
                {PICKER_YEARS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={!canGoNextYear}
                onClick={() => setViewYear((y) => Math.min(PICKER_MAX_YEAR, y + 1))}
                aria-label="Następny rok"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E1E6EF] bg-white text-[#1C244B] transition-colors hover:border-[#0141E4] hover:bg-[#F3F5F8] hover:text-[#0141E4] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Siatka 12 miesięcy (3 × 4) */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {POLISH_MONTHS_SHORT_LABELS.map((shortLabel, idx) => {
                const monthNumber = idx + 1;
                const monthKey = buildMonthKey(viewYear, monthNumber);
                const isSelected = value === monthKey;
                const isCurrent = currentMonthKey === monthKey;
                const isTileDisabled = isMonthKeyDisabled(monthKey, min, max);

                let tileStyle =
                  'border border-[#E1E6EF] bg-white text-[#1C244B] hover:border-[#0141E4] hover:bg-[#EEF2FF] hover:text-[#0141E4]';
                if (isSelected) {
                  tileStyle =
                    'border border-[#1C244B] bg-[#1C244B] font-semibold text-white shadow-sm hover:bg-[#0141E4] hover:border-[#0141E4]';
                } else if (isTileDisabled) {
                  tileStyle =
                    'border border-[#E1E6EF]/60 bg-[#F8FAFC] text-[#CBD5E1] cursor-not-allowed';
                } else if (isCurrent) {
                  tileStyle =
                    'border-2 border-[#0141E4] bg-[#F3F5F8] font-semibold text-[#0141E4] hover:bg-[#0141E4] hover:text-white';
                }

                return (
                  <button
                    key={monthKey}
                    type="button"
                    disabled={isTileDisabled}
                    onClick={() => handleSelectMonth(monthKey)}
                    aria-label={`${POLISH_MONTHS_FULL[idx]} ${viewYear}`}
                    aria-pressed={isSelected}
                    className={`flex min-h-[44px] items-center justify-center rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0141E4] ${tileStyle}`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Stopka z szybką akcją */}
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E1E6EF] pt-3">
              <button
                type="button"
                disabled={currentMonthDisabled}
                onClick={() => handleSelectMonth(currentMonthKey)}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-[#E1E6EF] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#1C244B] transition-colors hover:border-[#0141E4] hover:bg-[#EEF2FF] hover:text-[#0141E4] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Bieżący ({formatMonthKeyToPolish(currentMonthKey)})
              </button>

              {allowClear && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex min-h-[38px] items-center rounded-lg px-3 py-1.5 text-xs font-medium text-[#69727D] transition-colors hover:bg-red-50 hover:text-red-700"
                >
                  Wyczyść
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
