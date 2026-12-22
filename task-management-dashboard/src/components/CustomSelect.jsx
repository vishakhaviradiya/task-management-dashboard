import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';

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
  searchable = false,
  searchPlaceholder = 'Search...',
  onOpen,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);
  const selectedOption = options.find((opt) => opt.value === value);

  const visibleOptions =
    searchable && searchQuery.trim()
      ? options.filter((opt) =>
          String(opt.label || '')
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase())
        )
      : options;

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      return undefined;
    }
    if (searchable) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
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
  }, [isOpen, searchable]);

  const handleToggle = (e) => {
    if (stopPropagation) e.stopPropagation();
    if (disabled) return;
    setIsOpen((prev) => {
      const next = !prev;
      if (next) onOpen?.();
      return next;
    });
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
          className={`absolute top-full z-50 mt-1 overflow-hidden rounded-lg border border-[#E7E5E0] bg-[#FFFDF9] shadow-lg dark:border-stone-700 dark:bg-stone-900 ${menuClassName}`}
        >
          {searchable && (
            <div
              className="border-b border-[#E7E5E0] bg-[#FFFDF9] p-1.5 dark:border-stone-700 dark:bg-stone-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-stone-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full rounded-md border border-[#E7E5E0] bg-[#FAF8F4] py-1 pl-7 pr-2 text-xs text-stone-800 placeholder:text-stone-400 outline-none focus:border-[#C86D3B] dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                />
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto py-1">
            {visibleOptions.length > 0 ? (
              visibleOptions.map((option) => {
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
              })
            ) : (
              <p className="px-3 py-2 text-center text-xs text-stone-400 dark:text-stone-500">
                No matches found
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
