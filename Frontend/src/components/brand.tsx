"use client";

import Link from "next/link";
import { ReactNode } from "react";

// One look for every page outside the app shell: same background, card,
// inputs and buttons as the landing and sign-up pages.
export const brand = {
  page: "min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center w-full p-4 text-white",
  card: "w-full max-w-md p-8 bg-gradient-to-br from-slate-800/50 to-slate-900/50 rounded-2xl backdrop-blur-sm border border-white/10 shadow-2xl",
  input:
    "w-full bg-slate-800/50 p-4 rounded-xl text-white outline-none border border-slate-700 focus:border-cyan-500 transition-colors placeholder-gray-400",
  primary:
    "w-full bg-gradient-to-r from-cyan-600 to-purple-600 text-white p-4 rounded-xl font-semibold text-lg shadow-lg hover:from-cyan-500 hover:to-purple-500 transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed",
  secondary:
    "w-full bg-gradient-to-r from-slate-700 to-slate-800 text-white p-4 rounded-xl shadow-lg flex items-center justify-center space-x-3 hover:from-slate-600 hover:to-slate-700 transition duration-300 border border-slate-600",
  link: "text-cyan-400 hover:text-cyan-300 font-medium transition-colors",
  error: "text-red-400 text-sm mt-1",
};

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 font-bold text-white ${className}`}>
      <span className="w-8 h-8 rounded-lg bg-gradient-to-r from-cyan-500 to-purple-500 flex items-center justify-center text-sm">🏓</span>
      PongPlay
    </Link>
  );
}

export function AuthShell({
  title,
  subtitle,
  icon,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className={brand.page}>
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <BrandMark />
        </div>
        <div className={brand.card}>
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4 text-white">
              {icon ?? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              )}
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">{title}</h1>
            {subtitle && <p className="text-gray-300">{subtitle}</p>}
          </div>
          {children}
        </div>
        {footer && <div className="mt-6 text-center text-gray-300">{footer}</div>}
      </div>
    </div>
  );
}
