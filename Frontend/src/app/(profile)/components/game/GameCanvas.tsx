"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { message } from "antd";
import { useDispatch } from "react-redux";
import { socketUrl } from "@/utils/websocket";
import { GameState } from "@/utils/typess";
import { updateProfile } from "@/store/slices/profileSlice";
import FetchProfile from "@/services/FetchProfile";
import Scoreboards from "../tournaments/Scoreboard";
import TouchControls from "./TouchControls";

const WIDTH = 800;
const HEIGHT = 400;
const PADDLE = 100;
const PADDLE_SPEED = 6.4 * 60; // pixels per second, as on the server
const FACE = "/avatars/default.svg";

const maps: Record<string, string> = {
  "Board 1": "/board 1.jpeg",
  "Board 2": "/board 2.jpeg",
  "Board 3": "/board 3.avif",
};

type Stage = "connecting" | "searching" | "waiting" | "playing" | "over" | "nobody";
interface Player { username: string; avatar: string }
interface Result { message: string; score: [number, number]; winner: number }

const Spinner = ({ text }: { text: string }) => (
  <div className="flex flex-col items-center gap-5" role="status">
    <div className="animate-spin rounded-full h-14 w-14 border-t-4 border-b-4 border-blue-400" />
    <p className="text-xl font-bold text-white text-center">{text}</p>
  </div>
);

const GameCanvas: React.FC = () => {
  const router = useRouter();
  const dispatch = useDispatch();
  const params = useSearchParams();
  const background = maps[params.get("selectedMap") || ""] || maps["Board 1"];
  const invited = params.get("room_name");

  const canvas = useRef<HTMLCanvasElement>(null);
  const socket = useRef<WebSocket | null>(null);
  const live = useRef<{ state: GameState | null; at: number; me: number; direction: number; mine: number | null }>(
    { state: null, at: 0, me: 1, direction: 0, mine: null });
  const [stage, setStage] = useState<Stage>("connecting");
  const [notice, setNotice] = useState("");
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [players, setPlayers] = useState<[Player, Player]>([{ username: "Player 1", avatar: FACE }, { username: "Player 2", avatar: FACE }]);
  const [me, setMe] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let done = false;
    let room = round === 0 ? invited : null;
    let failures = 0;
    let retry: ReturnType<typeof setTimeout>;

    const leaveTo = (path: string, text?: string, good = false) => {
      done = true;
      if (text) (good ? message.success : message.error)(text);
      router.push(path);
    };

    const show = (state: GameState) => {
      live.current.state = state;
      live.current.at = performance.now();
      setScore((old) => (old[0] === state.score[0] && old[1] === state.score[1] ? old : state.score));
    };

    const handle = (m: any) => {
      switch (m.type) {
        case "unauthorized":
          localStorage.removeItem("accessToken");
          return leaveTo("/signin");
        case "timeout":
        case "game_rejected":
          return leaveTo("/chat", m.message);
        case "invalid_room":
          return leaveTo("/game", m.message);
        case "replaced":
          return leaveTo("/dashboard", m.message);
        case "searching":
          return setStage("searching");
        case "waiting":
          return setStage("waiting");
        case "no_opponent":
          done = true;
          return setStage("nobody");
        case "game_start":
          room = m.room_name; // a lost connection comes back to this same game
          live.current.me = m.player_number;
          live.current.mine = null;
          setMe(m.player_number);
          setPlayers([
            { username: m.player1_username, avatar: m.player1_avatar || FACE },
            { username: m.player2_username, avatar: m.player2_avatar || FACE },
          ]);
          show(m.game_state);
          setNotice("");
          return setStage("playing");
        case "game_state":
          return show(m.game_state);
        case "paused":
          live.current.at = 0;
          return setNotice(`${m.message} ${m.seconds}s`);
        case "resumed":
          return setNotice("");
        case "game_ends":
          done = true;
          setResult({ message: m.message, score: m.final_score, winner: m.winner });
          setStage("over");
          FetchProfile(localStorage.getItem("accessToken")).then((d) => d?.informations && dispatch(updateProfile(d.informations)));
      }
    };

    const open = () => {
      const token = localStorage.getItem("accessToken");
      if (!token) return leaveTo("/signin");
      const ws = new WebSocket(socketUrl("pingpong", room ? { token, room_name: room } : { token }));
      socket.current = ws;
      ws.onopen = () => {
        failures = 0;
        if (live.current.direction) sendDirection(live.current.direction);
      };
      ws.onmessage = (event) => ws === socket.current && !done && handle(JSON.parse(event.data));
      ws.onclose = () => {
        if (done || ws !== socket.current) return;
        failures += 1;
        if (failures > 8) return leaveTo("/game", "The connection to the game was lost.");
        live.current.at = 0;
        setNotice("Reconnecting...");
        retry = setTimeout(open, Math.min(3000, 250 * 2 ** failures));
      };
    };

    live.current.state = null;
    setStage("connecting");
    setNotice("");
    setResult(null);
    open();
    return () => {
      done = true;
      clearTimeout(retry);
      socket.current?.close();
    };
  }, [invited, round, router, dispatch]);

  const sendDirection = (direction: number) => {
    if (socket.current?.readyState === WebSocket.OPEN)
      socket.current.send(JSON.stringify({ action: "move", direction: direction < 0 ? "ArrowUp" : direction > 0 ? "ArrowDown" : "stop" }));
  };

  // Keys: only changes are sent, the server moves the paddle.
  useEffect(() => {
    if (stage !== "playing") return;
    const held: string[] = [];
    const update = () => {
      const last = held[held.length - 1];
      const direction = last === "ArrowUp" ? -1 : last === "ArrowDown" ? 1 : 0;
      if (direction === live.current.direction) return;
      live.current.direction = direction;
      sendDirection(direction);
    };
    const release = (key: string) => {
      const i = held.indexOf(key);
      if (i >= 0) held.splice(i, 1);
      update();
    };
    const down = (e: KeyboardEvent) => {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      if (!held.includes(e.key)) held.push(e.key);
      update();
    };
    const up = (e: KeyboardEvent) => release(e.key);
    const blur = () => { held.length = 0; update(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      blur();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [stage]);

  // Drawing: between two updates the ball keeps moving, and the own paddle reacts at once.
  useEffect(() => {
    if (stage !== "playing") return;
    let frame = 0;
    let last = performance.now();
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const ctx = canvas.current?.getContext("2d");
      const { state, at, me, direction } = live.current;
      if (!ctx || !state) return;
      const ahead = at ? Math.min(100, Math.max(0, now - at)) * 0.06 : 0; // in server steps
      const x = state.ballX + (state.ballSpeedX || 0) * ahead;
      const y = Math.min(HEIGHT - 10, Math.max(10, state.ballY + (state.ballSpeedY || 0) * ahead));
      const seconds = Math.min(0.05, (now - last) / 1000);
      last = now;
      const server = me === 1 ? state.player1Y : state.player2Y;
      let mine = live.current.mine ?? server;
      if (at) mine += direction * PADDLE_SPEED * seconds;
      if (!direction || Math.abs(server - mine) > 60) mine += (server - mine) * Math.min(1, seconds * 12);
      mine = Math.min(HEIGHT - PADDLE, Math.max(0, mine));
      live.current.mine = mine;

      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.strokeStyle = "rgba(255,255,255,.5)";
      ctx.setLineDash([10, 15]);
      ctx.beginPath();
      ctx.moveTo(WIDTH / 2, 0);
      ctx.lineTo(WIDTH / 2, HEIGHT);
      ctx.stroke();
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(10, me === 1 ? mine : state.player1Y, 10, PADDLE);
      ctx.fillRect(WIDTH - 20, me === 2 ? mine : state.player2Y, 10, PADDLE);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [stage]);

  const leave = () => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify({ action: "leave" }));
    router.push(invited ? "/chat" : "/game");
  };

  return (
    <div className="flex flex-col items-center justify-center w-full min-h-full p-4">
      {stage === "connecting" && <Spinner text={notice || "Connecting..."} />}
      {stage === "searching" && <Spinner text={notice || "Searching for an opponent..."} />}
      {stage === "waiting" && <Spinner text={notice || "Waiting for your friend to accept..."} />}

      {stage === "nobody" && (
        <div className="text-center">
          <p className="text-xl font-bold text-white">Nobody else is looking for a game right now.</p>
          <p className="text-gray-300 mt-2">Invite a friend from the chat, or practise against the computer.</p>
          <div className="flex justify-center gap-3 mt-5">
            <button onClick={() => setRound(round + 1)} className="px-6 py-2 bg-violet-600 text-white font-bold rounded-lg hover:bg-violet-700">Search again</button>
            <button onClick={() => router.push("/game")} className="px-6 py-2 bg-gray-600 text-white font-bold rounded-lg hover:bg-gray-700">Back</button>
          </div>
        </div>
      )}

      {stage === "playing" && (
        <div className="w-full max-w-[800px]">
          <Scoreboards
            player1={{ alias: players[0].username, avatar: players[0].avatar }}
            player2={{ alias: players[1].username, avatar: players[1].avatar }}
            player1Score={score[0]}
            player2Score={score[1]}
          />
          <div className="relative">
            <canvas
              ref={canvas}
              width={WIDTH}
              height={HEIGHT}
              aria-label="Pong table"
              className="w-full h-auto bg-cover bg-center border-2 rounded-lg"
              style={{ backgroundImage: `url('${background}')`, backgroundColor: "#2d2350" }}
            />
            {notice && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-lg p-4">
                <p className="text-white text-lg font-bold text-center">{notice}</p>
              </div>
            )}
          </div>
          <p className="mt-3 text-blue-300 font-bold">
            You play on the {me === 1 ? "left" : "right"}. <span className="text-brand-pink">Arrow Up/Down</span> to move, first to 5 wins.
          </p>
          <TouchControls />
        </div>
      )}

      {stage === "over" && result && (
        <div className="w-full max-w-[800px] bg-black/20 backdrop-blur-md rounded-3xl border border-white/20 shadow-2xl p-6 md:p-10 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white">{result.message}</h2>
          <div className="flex justify-around items-end my-10 gap-6">
            {players.map((player, i) => (
              <div key={i} className="flex flex-col items-center min-w-0">
                <div className="h-14 text-5xl">{result.winner === i + 1 && "👑"}</div>
                <img src={player.avatar} alt="" className="w-24 h-24 md:w-32 md:h-32 rounded-2xl object-cover border-2 border-white/30" />
                <p className="text-lg font-bold text-white mt-4 truncate max-w-full">{player.username}</p>
                <p className="text-6xl font-black text-white">{result.score[i]}</p>
              </div>
            ))}
          </div>
          <div className="flex justify-center gap-3">
            {!invited && (
              <button onClick={() => setRound(round + 1)} className="px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl">Play again</button>
            )}
            <button onClick={() => router.push(invited ? "/chat" : "/game")} className="px-6 py-3 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl">Leave Game</button>
          </div>
        </div>
      )}

      {["connecting", "searching", "waiting", "playing"].includes(stage) && (
        <button onClick={leave} className="mt-8 px-5 py-2 bg-red-500 text-white font-bold rounded-lg hover:bg-red-700">Leave</button>
      )}
    </div>
  );
};

export default GameCanvas;
