'use client';

import { useState } from 'react';

interface ProductFaqSectionProps {
  entries: [string, string][];
  className?: string;
}

/** Storefront FAQ accordion — question as heading, answer as body. */
export default function ProductFaqSection({ entries, className = '' }: ProductFaqSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(entries.length === 1 ? 0 : null);

  if (!entries.length) return null;

  return (
    <section className={className || 'mt-8'} aria-labelledby="product-faq-heading">
      <h2 id="product-faq-heading" className="text-base font-bold text-gray-900">
        Frequently asked questions
      </h2>
      <div className="mt-4 divide-y divide-gray-100 rounded-xl border border-gray-100 bg-[#FAFBFC]">
        {entries.map(([question, answer], index) => {
          const isOpen = openIndex === index;
          const answerId = `product-faq-answer-${index}`;
          return (
            <div key={`${question}-${index}`} className="bg-white first:rounded-t-xl last:rounded-b-xl">
              <button
                type="button"
                id={`product-faq-q-${index}`}
                aria-expanded={isOpen}
                aria-controls={answerId}
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#EBF0F4]/40 sm:px-5"
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                    isOpen ? 'bg-[#E36630] text-white' : 'bg-[#0F4C69]/10 text-[#0F4C69]'
                  }`}
                  aria-hidden
                >
                  ?
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold text-gray-900">{question}</span>
                <svg
                  className={`mt-1 h-4 w-4 shrink-0 text-[#0F4C69] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {isOpen ? (
                <div
                  id={answerId}
                  role="region"
                  aria-labelledby={`product-faq-q-${index}`}
                  className="border-t border-gray-50 px-4 pb-4 pl-[3.25rem] pr-12 text-sm leading-relaxed text-gray-700 sm:px-5 sm:pb-5"
                >
                  {answer?.trim() ? answer : '—'}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}