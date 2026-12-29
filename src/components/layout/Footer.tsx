import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUp,
  Globe,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Phone,
  Share2,
} from 'lucide-react';
import type { CollegeInfo } from '../../types/portal';

interface FooterProps {
  collegeInfo: CollegeInfo;
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin: () => void;
}

export function Footer({
  collegeInfo,
  onNavigateSection,
  onOpenAdmin,
}: FooterProps) {
  const prefersReducedMotion = useReducedMotion();
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 420);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <>
      <footer className="mt-16 sm:mt-24 rounded-t-[2rem] sm:rounded-t-[3rem] border-t border-white bg-gradient-to-b from-white via-[#f5f8fd] to-[#e9eff8] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_-20px_48px_-26px_rgba(15,23,42,0.12)] section-perf-contain">

        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pt-14 sm:pt-20 pb-10 sm:pb-12">
          {/* Top Signature Institutional Band */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-12 pb-12 sm:pb-14">
            {/* Column 1: Institutional Crest & About */}
            <div className="lg:col-span-4 space-y-5">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white flex items-center justify-center shrink-0 shadow-[0_12px_24px_-8px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.25)]">
                  <GraduationCap className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-2xl sm:text-[1.7rem] font-semibold text-slate-950 leading-tight">
                    {collegeInfo.name}
                  </h2>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-blue-800/80 font-medium mt-0.5 font-mono-tabular">
                    Est. {collegeInfo.establishedYear}
                    {collegeInfo.isSamplePreview ? ' · Sample Preview' : ''}
                  </p>
                </div>
              </div>
              <p className="text-sm text-slate-600 leading-[1.75] max-w-sm">
                {collegeInfo.about}
              </p>
            </div>

            {/* Column 2: Quick Navigation */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Explore
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {[
                  { id: 'hero', label: 'School Home' },
                  { id: 'faculty', label: 'Faculty & Staff' },
                  { id: 'events', label: 'School Events' },
                  { id: 'sports', label: 'Sports & Honors' },
                  { id: 'timeline', label: 'School History' },
                ].map((link) => (
                  <li key={link.id}>
                    <a
                      href={`#${link.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigateSection(link.id);
                      }}
                      className="inline-flex items-center gap-1.5 hover:text-blue-800 hover:translate-x-0.5 transition-all duration-200"
                    >
                      <span>{link.label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 3: Legacy Archive */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Archive
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-700">
                <li>
                  <a
                    href="#results"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateSection('results');
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-blue-800 hover:translate-x-0.5 transition-all duration-200"
                  >
                    Academic Results
                  </a>
                </li>
                <li>
                  <a
                    href="#achievements"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateSection('achievements');
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-blue-800 hover:translate-x-0.5 transition-all duration-200"
                  >
                    Achievements Gallery
                  </a>
                </li>
                <li>
                  <a
                    href="#drawings"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateSection('drawings');
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-blue-800 hover:translate-x-0.5 transition-all duration-200"
                  >
                    Drawing Gallery
                  </a>
                </li>
                <li>
                  <a
                    href="#videos"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateSection('videos');
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-blue-800 hover:translate-x-0.5 transition-all duration-200"
                  >
                    Event Video Archive
                  </a>
                </li>
                <li>
                  <a
                    href="#sports"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateSection('sports');
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-blue-800 hover:translate-x-0.5 transition-all duration-200"
                  >
                    Sports &amp; Achievements
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 4: Contact & Official Channels */}
            <div className="lg:col-span-4 space-y-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Campus Office
              </h3>
              <ul className="space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-xl bg-white border border-white shadow-[0_6px_14px_-6px_rgba(15,23,42,0.12)] flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4 text-blue-800" aria-hidden="true" />
                  </span>
                  <span className="leading-relaxed">{collegeInfo.address}</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-xl bg-white border border-white shadow-[0_6px_14px_-6px_rgba(15,23,42,0.12)] flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4 text-blue-800" aria-hidden="true" />
                  </span>
                  <a
                    href={`mailto:${collegeInfo.email}`}
                    className="hover:text-blue-800 transition-colors break-all"
                  >
                    {collegeInfo.email}
                  </a>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-xl bg-white border border-white shadow-[0_6px_14px_-6px_rgba(15,23,42,0.12)] flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4 text-blue-800" aria-hidden="true" />
                  </span>
                  <a
                    href={`tel:${collegeInfo.phone.replace(/[^\d+]/g, '')}`}
                    className="font-mono-tabular hover:text-blue-800 transition-colors"
                  >
                    {collegeInfo.phone}
                  </a>
                </li>
              </ul>

              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-600">
                {collegeInfo.websiteUrl && (
                  <a
                    href={collegeInfo.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 border-b border-transparent hover:border-blue-800 hover:text-blue-800 pb-0.5 transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                    Website
                  </a>
                )}
                {collegeInfo.linkedinUrl && (
                  <a
                    href={collegeInfo.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 border-b border-transparent hover:border-blue-800 hover:text-blue-800 pb-0.5 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    LinkedIn
                  </a>
                )}
                {collegeInfo.instagramUrl && (
                  <a
                    href={collegeInfo.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="border-b border-transparent hover:border-blue-800 hover:text-blue-800 pb-0.5 transition-colors"
                  >
                    Instagram
                  </a>
                )}
                {collegeInfo.youtubeUrl && (
                  <a
                    href={collegeInfo.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="border-b border-transparent hover:border-blue-800 hover:text-blue-800 pb-0.5 transition-colors"
                  >
                    YouTube
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="h-px w-full bg-gradient-to-r from-transparent via-slate-300/70 to-transparent" aria-hidden="true" />

          {/* Crisp Bottom Institutional Credit Strip */}
          <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-xs text-slate-500">
            <p>
              © {new Date().getFullYear()} {collegeInfo.name} · Crafted with pride by the Graduating Class.
            </p>
            <div className="flex items-center gap-4">
              {collegeInfo.isSamplePreview && (
                <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 font-medium">
                  Sample Institutional Preview
                </p>
              )}
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors px-2.5 py-1 rounded-lg hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Admin</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Back-to-Top Button */}
      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            type="button"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={scrollToTop}
            aria-label="Back to top"
            className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-30 w-11 h-11 rounded-full glass-surface-strong text-slate-800 hover:text-blue-800 flex items-center justify-center shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <ArrowUp className="w-5 h-5" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
