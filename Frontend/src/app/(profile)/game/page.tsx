'use client';
import { SiProbot } from "react-icons/si";
import { IoGameController } from "react-icons/io5";
import { useState } from "react";
import { useRouter } from "next/navigation";


function PingPongGame() {

  const router = useRouter();
  const [customSettingsEnabled, setCustomSettingsEnabled] = useState<boolean>(false);
  const [scoreToWin, setScoreToWin] = useState<number>(3);
  const [botLevel, setBotLevel] = useState<string>("hard");
  const [selectedMap, setSelectedMap] = useState<string>("Board 1");


  const handleCustomSettings = (enabled: boolean) => {
    setCustomSettingsEnabled(enabled);
    if (!enabled) {
      setScoreToWin(3);
      setBotLevel("hard");
      setSelectedMap("Board 1");
    }
  };

  const handlePlayLocally = () => {
    const settings = customSettingsEnabled
      ? { scoreToWin, selectedMap }
      : { scoreToWin: 3, selectedMap: "Board 1" };

    router.push(
      `/game/localGame?scoreToWin=${settings.scoreToWin}&selectedMap=${encodeURIComponent(settings.selectedMap)}`
    );
  };

  const handlePlayWithBot = () => {
    const settings = customSettingsEnabled
      ? { scoreToWin, botLevel, selectedMap }
      : { scoreToWin: 3, botLevel: "hard", selectedMap: "Board 1" };

    router.push(
      `/game/AiOpponent?scoreToWin=${settings.scoreToWin}&botLevel=${settings.botLevel}&selectedMap=${encodeURIComponent(settings.selectedMap)}`
    );
  };

  const handleStartGame = () => {
    const settings = customSettingsEnabled
      ? { selectedMap }
      : { selectedMap: "Board 1" };

    router.push(
      `/game/online?selectedMap=${encodeURIComponent(settings.selectedMap)}`
    );
  };

  const modes = [
    { title: "Online", note: "Match a real player", icon: <IoGameController className="h-6 w-6" />, onClick: handleStartGame, main: true },
    { title: "Local", note: "Two players, one keyboard", icon: <IoGameController className="h-6 w-6" />, onClick: handlePlayLocally },
    { title: "vs AI", note: `Bot level: ${botLevel}`, icon: <SiProbot className="h-6 w-6" />, onClick: handlePlayWithBot },
  ];
  const chip = (on: boolean) =>
    `rounded-full border px-4 py-1.5 text-sm font-semibold capitalize transition ${on ? "border-brand-accent bg-brand-accent text-white" : "border-brand-line text-gray-300 hover:border-gray-400"}`;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-4 pb-12 text-white sm:p-8">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Play</h1>
        <p className="mt-1 text-gray-400">Pick a mode. First to {scoreToWin} wins.</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {modes.map((m) => (
          <button
            key={m.title}
            onClick={m.onClick}
            className={`group flex items-center gap-4 rounded-2xl border p-5 text-left sm:flex-col sm:items-start sm:gap-6 sm:p-6 transition hover:-translate-y-0.5 ${m.main ? "border-brand-accent bg-brand-accent hover:bg-[#ff6447]" : "border-brand-line bg-brand-surface hover:border-gray-500"}`}
          >
            <span className={`grid h-11 w-11 place-items-center rounded-xl ${m.main ? "bg-white/20" : "bg-brand-raised text-brand-cyan"}`}>{m.icon}</span>
            <span>
              <span className="block text-2xl font-extrabold">{m.title}</span>
              <span className={`mt-1 block text-sm ${m.main ? "text-white/80" : "text-gray-400"}`}>{m.note}</span>
            </span>
          </button>
        ))}
      </div>

      <section className="grid gap-6 rounded-2xl border border-brand-line bg-brand-surface p-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-6">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-gray-500">Score to win</p>
            <div className="flex flex-wrap gap-2">
              {[3, 5, 8, 10].map((score) => (
                <button key={score} className={chip(scoreToWin === score)} onClick={() => { setCustomSettingsEnabled(true); setScoreToWin(score); }}>{score}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-gray-500">AI level</p>
            <div className="flex flex-wrap gap-2">
              {["easy", "medium", "hard"].map((level) => (
                <button key={level} className={chip(botLevel === level)} onClick={() => { setCustomSettingsEnabled(true); setBotLevel(level); }}>{level}</button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-gray-500">Table</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              { name: "Board 1", url: "/board 1.jpeg" },
              { name: "Board 2", url: "/board 2.jpeg" },
              { name: "Board 3", url: "/board 3.avif" },
            ].map((map) => (
              <button
                key={map.name}
                aria-label={map.name}
                className={`aspect-[4/3] rounded-xl bg-cover bg-center transition ${selectedMap === map.name ? "ring-2 ring-brand-accent ring-offset-2 ring-offset-brand-surface" : "opacity-60 hover:opacity-100"}`}
                style={{ backgroundImage: `url('${map.url}')` }}
                onClick={() => { setCustomSettingsEnabled(true); setSelectedMap(map.name); }}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default PingPongGame;
