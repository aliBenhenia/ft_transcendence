"use client";

import Link from "next/link";
import { ReactNode } from "react";

// One look for every page outside the app shell: a court at night,
// one paddle-red accent, no gradients.
export const brand = {
  page: "min-h-screen bg-brand-bg w-full text-white",
  card: "w-full",
  input:
    "w-full bg-brand-surface px-4 py-3.5 rounded-lg text-white outline-none border border-brand-line focus:border-brand-accent transition-colors placeholder-gray-500",
  primary:
    "w-full bg-brand-accent text-white px-4 py-3.5 rounded-lg font-semibold text-base hover:bg-[#ff6447] active:scale-[0.99] transition disabled:opacity-60 disabled:cursor-not-allowed",
  secondary:
    "w-full bg-brand-surface text-white px-4 py-3.5 rounded-lg flex items-center justify-center gap-3 hover:bg-brand-raised transition border border-brand-line",
  link: "text-brand-cyan hover:underline underline-offset-4 font-medium",
  error: "text-red-400 text-sm mt-1",
};

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2.5 font-extrabold tracking-tight text-white ${className}`}>
      <span className="relative h-8 w-8 rounded-md bg-brand-accent">
        <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-cyan" />
      </span>
      <span className="text-lg">PongPlay</span>
    </Link>
  );
}

/** A tiny live match: two paddles and a ball, pure CSS, no assets. */
export function Court({ className = "" }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-brand-line bg-[#0f1a14] ${className}`} aria-hidden="true">
      <div className="absolute inset-4 rounded-lg border-2 border-white/15" />
      <div className="absolute inset-y-4 left-1/2 border-l-2 border-dashed border-white/15" />
      <span className="pp-paddle pp-left absolute left-7 h-16 w-2.5 rounded-full bg-brand-accent" />
      <span className="pp-paddle pp-right absolute right-7 h-16 w-2.5 rounded-full bg-white" />
      <span className="pp-ball absolute h-3.5 w-3.5 rounded-full bg-brand-cyan shadow-[0_0_18px_rgba(255,210,63,0.7)]" />
      <style>{`
        .pp-ball{animation:ppx 2.4s linear infinite alternate, ppy 1.7s ease-in-out infinite alternate}
        .pp-left{animation:ppl 1.7s ease-in-out infinite alternate}
        .pp-right{animation:ppr 1.7s ease-in-out infinite alternate}
        @keyframes ppx{from{left:2.6rem}to{left:calc(100% - 3.5rem)}}
        @keyframes ppy{from{top:18%}to{top:76%}}
        @keyframes ppl{from{top:12%}to{top:66%}}
        @keyframes ppr{from{top:62%}to{top:16%}}
        @media (prefers-reduced-motion: reduce){.pp-ball,.pp-paddle{animation:none;top:45%}.pp-ball{left:50%}}
      `}</style>
    </div>
  );
}

export function AuthShell({
  title,
  subtitle,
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
    <div className={`${brand.page} grid lg:grid-cols-2`}>
      {/* The game, before any words. */}
      <aside className="relative hidden flex-col justify-between border-r border-brand-line p-10 lg:flex">
        <BrandMark />
        <div>
          <Court className="aspect-[16/10] w-full" />
          <p className="mt-8 text-4xl font-extrabold leading-tight tracking-tight">
            Real-time ping pong.
            <br />
            <span className="text-brand-accent">Play a friend in seconds.</span>
          </p>
          <ul className="mt-6 flex flex-wrap gap-2 text-sm text-gray-300">
            {["Online 1v1", "Local 2 players", "vs AI", "Tournaments", "Chat"].map((t) => (
              <li key={t} className="rounded-full border border-brand-line px-3 py-1">{t}</li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-gray-500">Built at 1337 · 42 Network</p>
      </aside>

      <main className="flex min-h-screen items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <BrandMark />
            <Court className="mt-6 aspect-[16/7] w-full" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-gray-400">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-gray-400">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
