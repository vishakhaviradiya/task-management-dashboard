import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * Reusable CustomSelect dropdown matching FilterBar's listbox style across the app.
 */
export default function CustomSelect({
  value,
  options = [],
  onChange,
  disabled = false,
  placeholder = 'Select...',
  ariaLabel,
  id,
  className = 'w-full',
  buttonClassName = '',
  menuClassName = 'left-0 w-full min-w-[150px]',
  chevronClassName = 'right-3 h-3.5 w-3.5 text-stone-400',
  stopPropagation = false,
  leadingDotColor = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutside = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleToggle = (e) => {
    if (stopPropagation) e.stopPropagation();
    if (disabled) return;
    setIsOpen((prev) => !prev);
  };

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center ${className}`}
      onClick={(e) => {
        if (stopPropagation) e.stopPropagation();
      }}
    >
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={handleToggle}
        className={`relative flex w-full min-w-0 items-center text-left transition focus:outline-none ${buttonClassName} ${
          disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
        }`}
      >
        {leadingDotColor && (
          <span className={`mr-2 h-2 w-2 shrink-0 rounded-full ${leadingDotColor}`} />
        )}
        <span className="min-w-0 flex-1 truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 transition-transform ${chevronClassName} ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && !disabled && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-lg border border-[#E7E5E0] bg-[#FFFDF9] py-1 shadow-lg dark:border-stone-700 dark:bg-stone-900 ${menuClassName}`}
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            const isOptionDisabled = Boolean(option.disabled);
            return (
              <button
                key={String(option.value)}
                type="button"
                role="option"
                disabled={isOptionDisabled}
                aria-selected={isSelected}
                onClick={(e) => {
                  if (stopPropagation) e.stopPropagation();
                  if (isOptionDisabled) return;
                  onChange?.(option.value);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center gap-2 truncate px-2.5 py-1.5 text-left text-xs ${
                  isOptionDisabled
                    ? 'cursor-not-allowed text-stone-400 opacity-60 dark:text-stone-500'
                    : 'hover:bg-[#EFECE6] dark:hover:bg-stone-800'
                } ${
                  isSelected
                    ? 'font-semibold text-[#C86D3B] dark:text-amber-400'
                    : !isOptionDisabled
                      ? 'text-stone-700 dark:text-stone-300'
                      : ''
                }`}
              >
                {option.dotColor && (
                  <span className={`h-2 w-2 shrink-0 rounded-full ${option.dotColor}`} />
                )}
                <span className="truncate">{option.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
