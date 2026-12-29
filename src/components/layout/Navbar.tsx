import React, { useState } from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';
import { Menu, Shield, X } from 'lucide-react';

interface NavbarProps {
  brandTitle: string;
  isAdminView: boolean;
  onToggleAdminView: () => void;
  onNavigateSection: (sectionId: string) => void;
}

const NAV_ITEMS = [
  { id: 'faculty', label: 'Staff' },
  { id: 'events', label: 'Events' },
  { id: 'sports', label: 'Sports' },
  { id: 'results', label: 'Results' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'drawings', label: 'Drawings' },
  { id: 'videos', label: 'Videos' },
];

export function Navbar({
  brandTitle,
  isAdminView,
  onToggleAdminView,
  onNavigateSection,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  const handleLinkClick = (id: string) => {
    setMobileMenuOpen(false);
    onNavigateSection(id);
  };

  return (
    <header className="fixed top-0 inset-x-0 z-40 glass-nav">
      {!isAdminView && (
        <motion.div
          className="h-[2px] bg-blue-700 origin-left"
          style={{ scaleX }}
          aria-hidden="true"
        />
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('hero');
          }}
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          {brandTitle}
        </a>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        {!isAdminView ? (
          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-4 lg:gap-6 text-xs lg:text-sm font-medium text-slate-600"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.id);
                }}
                className="relative py-1 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[1.5px] after:bg-blue-700 after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-200 after:origin-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                {item.label}
              </a>
            ))}
          </nav>
        ) : (
          <div className="hidden md:block text-sm font-medium text-slate-600 whitespace-nowrap shrink-0">
            Institutional Content Management
          </div>
        )}

        {/* Zone 3: Only show Return button when inside Admin view (Admin opens on click in footer) */}
        <div className="flex items-center gap-3 shrink-0">
          {isAdminView && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onToggleAdminView();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-900 text-white hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              Public Portal
            </button>
          )}

          {!isAdminView && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && !isAdminView && (
        <nav
          aria-label="Mobile sections"
          className="md:hidden border-t border-slate-200/80 bg-white/98 px-4 py-3 flex flex-col gap-1 shadow-sm"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-100/80 transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
