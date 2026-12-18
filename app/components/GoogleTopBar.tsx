'use client';

import {useState} from 'react';
import {Menu, X} from 'lucide-react';

interface GoogleTopBarProps {
  onNavigateStorefront: () => void;
  onNavigatePreview: () => void;
  onPrimaryAction: () => void;
}

export default function GoogleTopBar({
  onNavigateStorefront,
  onNavigatePreview,
  onPrimaryAction,
}: GoogleTopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-sm border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={onNavigateStorefront}
          className="font-display text-xl font-bold text-ink tracking-tight whitespace-nowrap shrink-0 cursor-pointer hover:text-gold transition-colors"
        >
          گالری طلای آراز
        </button>

        <nav aria-label="ناوبری اصلی" className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-muted">
          <button type="button" onClick={onNavigateStorefront} className="relative py-1 whitespace-nowrap text-ink font-semibold">
            قطعه جاری
            <span aria-hidden="true" className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-gold" />
          </button>
          <button type="button" onClick={onNavigatePreview} className="whitespace-nowrap hover:text-ink">
            پیش‌نمایش طراحی
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-ink hover:bg-gold-hover rounded-lg transition-colors whitespace-nowrap min-h-[40px]"
          >
            مدیریت نرخ (نمونه)
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'بستن منو' : 'باز کردن منو'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-border text-ink"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-border bg-surface px-4 py-3 space-y-1">
          <button type="button" onClick={onNavigateStorefront} className="w-full text-right px-3 py-2.5 rounded-lg text-sm font-semibold bg-gold-soft">
            قطعه جاری
          </button>
          <button type="button" onClick={onNavigatePreview} className="w-full text-right px-3 py-2.5 rounded-lg text-sm">
            پیش‌نمایش طراحی
          </button>
          <button type="button" onClick={onPrimaryAction} className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-ink rounded-lg">
            مدیریت نرخ (نمونه)
          </button>
        </div>
      )}
    </header>
  );
}
