"use client";

import React from "react";

const press = (key: string, down: boolean) =>
  window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { key }));

const Pad = ({ label, up, down }: { label?: string; up: string; down: string }) => (
  <div className="flex flex-col items-center gap-2">
    {label && <span className="text-xs text-gray-300">{label}</span>}
    {[["▲", up, "Up"], ["▼", down, "Down"]].map(([sign, key, name]) => (
      <button
        key={key}
        type="button"
        aria-label={`${label ? `${label} ` : ""}${name}`}
        className="w-20 h-14 rounded-xl bg-white/15 active:bg-white/40 text-white text-2xl select-none touch-none"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(key, true); }}
        onPointerUp={() => press(key, false)}
        onPointerCancel={() => press(key, false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {sign}
      </button>
    ))}
  </div>
);

/** On-screen buttons for touch screens: they act as the keyboard keys. */
const TouchControls = ({ twoPlayers = false }: { twoPlayers?: boolean }) => (
  <div className={`mt-4 w-full hidden [@media(pointer:coarse)]:flex ${twoPlayers ? "justify-between" : "justify-center"}`}>
    {twoPlayers && <Pad label="Player 1" up="w" down="s" />}
    <Pad label={twoPlayers ? "Player 2" : undefined} up="ArrowUp" down="ArrowDown" />
  </div>
);

export default TouchControls;
