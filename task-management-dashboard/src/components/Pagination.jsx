import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Pagination Component.
 * Implements client-side pagination for task tables and lists.
 */
export default function Pagination({ currentPage, totalItems, itemsPerPage, onPageChange }) {
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between px-4 py-3 bg-[#FFFDF9] dark:bg-stone-900 border-t border-stone-200/80 dark:border-stone-800 rounded-b-2xl">
      <div className="text-xs text-stone-500 dark:text-stone-400">
        Page <span className="font-semibold text-stone-800 dark:text-stone-200">{currentPage}</span> of{' '}
        <span className="font-semibold text-stone-800 dark:text-stone-200">{totalPages}</span> ({totalItems} total items)
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="p-1.5 rounded-lg border border-[#E7E5E0] dark:border-stone-700 text-stone-600 dark:text-stone-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
          <button
            key={page}
            onClick={() => onPageChange(page)}
            className={`w-8 h-8 rounded-lg text-xs font-semibold transition ${
              currentPage === page
                ? 'bg-[#C86D3B] text-white shadow-sm'
                : 'text-stone-600 dark:text-stone-400 hover:bg-[#EFECE6] dark:hover:bg-stone-800'
            }`}
          >
            {page}
          </button>
        ))}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="p-1.5 rounded-lg border border-[#E7E5E0] dark:border-stone-700 text-stone-600 dark:text-stone-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
          aria-label="Next page"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
