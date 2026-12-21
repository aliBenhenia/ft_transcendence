'use client';
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Scoreboard from "./Scoreboard";
import { Ball, Paddle, checkCollisions } from "@/utils/1v1";
import NextMatchPopup from "./NextMatchPopup";
import TouchControls from "../game/TouchControls";

function drawDashedLine(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    const centerX = canvas.width / 2;
    ctx.setLineDash([10, 15]);
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, canvas.height);
    ctx.stroke();
}



export default function OneVone() {
    const router = useRouter();

    const scoreToWin = parseInt('3');
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [matches, setMatches] = useState(() => JSON.parse(localStorage.getItem('matches') || '[]'));
    const [currentMatch, setCurrentMatch] = useState(matches[0] || null);
    const [player1Score, setPlayer1Score] = useState(0);
    const [player2Score, setPlayer2Score] = useState(0);
    const [winner, setWinner] = useState<string | null>(null);
    const [tournamentWinner, setTournamentWinner] = useState<string | null>(null);
    const [countdown, setCountdown] = useState<number | null>(3);
    const [paused, setPaused] = useState(false);
    const animationFrameId = useRef<number | null>(null);
    const [matchWins, setMatchWins] = useState<Record<string, number>>(() =>
        JSON.parse(localStorage.getItem('matchWins') || '{}')
    );
    // const [nexrMatchWarning, setNextMatchWarning] = useState<string | null>(null);
    const [showNextMatchPopup, setShowNextMatchPopup] = useState(false);
    const [nextMatchInfo, setNextMatchInfo] = useState<string>("");

    const calculateTournamentWinner = () => {
        const maxWins = Math.max(...Object.values(matchWins));
        const tied = Object.keys(matchWins).filter((player) => matchWins[player] === maxWins);
        if (tied.length === 2) {
            // Two equal players: whoever won the match between them.
            const results = JSON.parse(localStorage.getItem('matchResults') || '[]');
            const direct = results.find((r: any) => tied.every((player) => r.players.includes(player)));
            if (direct) return setTournamentWinner(direct.winner);
        }
        setTournamentWinner(tied.join(' & '));
    };

    const backgroundImage = '/board 1.jpeg';

    useEffect(() => {
        if (!currentMatch) return;

        const canvas = canvasRef.current;
        if (!canvas) {
            // $1.error("Canvas element is not available.");
            return;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            // $1.error("Failed to get canvas context.");
            return;
        }
        canvas.width = 800; // the page scales the drawing, so the game is the same on every screen
        canvas.height = 400;

        const paddleWidth = canvas.width * 0.01;
        const paddleHeight = canvas.height * 0.2;

        const player1 = new Paddle(0, 50, 15, paddleWidth, paddleHeight);
        const player2 = new Paddle(canvas.width - paddleWidth, 30, 15, paddleWidth, paddleHeight);
        const ball = new Ball(canvas.width / 2, canvas.height / 2, 6, 6, 10);

        const keysPressed: Record<string, boolean> = {};

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === ' ') {
                if (countdown !== null || winner) return;
                setPaused((prev) => !prev);
            }
            if (e.key.startsWith('Arrow')) e.preventDefault();
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      keysPressed[key] = true;
        };

        const handleKeyUp = (e: KeyboardEvent) => {
            const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
            keysPressed[key] = false;
        };

        const startGame = () => {
      let lastStep = 0;
            const gameLoop = (now: number) => {
        // 60 steps per second, also on faster screens
        if (now - lastStep < 15) {
          animationFrameId.current = requestAnimationFrame(gameLoop);
          return;
        }
        lastStep = now;

                if (!paused) {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    drawDashedLine(ctx, canvas);
                    player1.update1(keysPressed, canvas.height, player1Score);
                    player2.update2(keysPressed, canvas.height, player2Score);
                    ball.update(canvas.width, canvas.height);
                    checkCollisions(ball, player1, player2);

                    if (ball.pos.x <= -ball.radius) {
                        setPlayer2Score((score) => score + 1);
                        ball.respawn(canvas.width, canvas.height, 'right');
                    }
                    if (ball.pos.x >= canvas.width + ball.radius) {
                        setPlayer1Score((score) => score + 1);
                        ball.respawn(canvas.width, canvas.height, 'left');
                    }

                    if (player1Score >= scoreToWin || player2Score >= scoreToWin) {
                        const matchWinner = player1Score >= scoreToWin ? currentMatch.player1.alias : currentMatch.player2.alias;
                        setWinner(matchWinner);

                        setMatchWins((prev) => {
                            const updatedWins = {
                                ...prev,
                                [matchWinner]: (prev[matchWinner] || 0) + 1,
                            };
                            localStorage.setItem('matchWins', JSON.stringify(updatedWins));
                            return updatedWins;
                        });
                        const results = JSON.parse(localStorage.getItem('matchResults') || '[]');
                        results.push({ players: [currentMatch.player1.alias, currentMatch.player2.alias], winner: matchWinner });
                        localStorage.setItem('matchResults', JSON.stringify(results));
                        return;
                    }

                    player1.draw(ctx);
                    player2.draw(ctx);
                    ball.draw(ctx);
                }
                animationFrameId.current = requestAnimationFrame(gameLoop);
            };
            if (!winner) {
                animationFrameId.current = requestAnimationFrame(gameLoop);
            }
        };

        if (countdown !== null) {
            const interval = setInterval(() => {
                setCountdown((prev) => (prev! > 1 ? prev! - 1 : null));
            }, 1000);
            return () => clearInterval(interval);
        } else {
            startGame();
        }

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
            if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
        };
    }, [countdown, winner, paused, player1Score, player2Score, matches, currentMatch]);

    // const handleNextMatch = () => {

    //     const remainingMatches = matches.slice(1);
    //     setMatches(remainingMatches);
    //     localStorage.setItem('matches', JSON.stringify(remainingMatches));

    //     if (remainingMatches.length) {
    //         setCurrentMatch(remainingMatches[0]);
    //         setPlayer1Score(0);
    //         setPlayer2Score(0);
    //         setWinner(null);
    //         setCountdown(3);
    //     } else {
    //         calculateTournamentWinner();
    //     }
    // };
    const handleNextMatch = () => {
        const remainingMatches = matches.slice(1);
        setMatches(remainingMatches);
        localStorage.setItem("matches", JSON.stringify(remainingMatches));

        if (remainingMatches.length > 0) {
            const nextMatchDetails = `${remainingMatches[0].player1.alias} vs ${remainingMatches[0].player2.alias}`;
            setNextMatchInfo(nextMatchDetails);
            setShowNextMatchPopup(true);

            setTimeout(() => {
                setCurrentMatch(remainingMatches[0]);
                setPlayer1Score(0);
                setPlayer2Score(0);
                setWinner(null);
                setCountdown(3);
            }, 5000);
        } else {
            calculateTournamentWinner();
        }
    };

    const endTournament = () => {
        localStorage.removeItem('registeredPlayers');
        localStorage.removeItem('matches');
        localStorage.removeItem('matchWins');
        localStorage.removeItem('matchResults');
        router.push('/tournament');
    };
    const leaveButton = () => {
        setPlayer1Score(0);
        setPlayer2Score(0);
        setWinner(null);
        setCountdown(3);
        setPaused(false);
        localStorage.removeItem('registeredPlayers');
        localStorage.removeItem('matches');
        localStorage.removeItem('matchWins');
        localStorage.removeItem('matchResults');
        router.push('/tournament');
    };

    return (
        <div className='flex flex-col items-center justify-center w-full max-w-[800px] p-3'>
            {showNextMatchPopup && (
                <NextMatchPopup
                    matchInfo={nextMatchInfo}
                    onClose={() => {
                        setShowNextMatchPopup(false);
                    }}
                />
            )}
            {!tournamentWinner && currentMatch ? (
                <div className="relative w-full">
                    {countdown !== null && (
                        <div className="absolute inset-0 bg-black bg-opacity-75 flex items-center justify-center text-white text-4xl md:text-6xl font-bold">
                            {countdown === 0 ? 'Go!' : countdown}
                        </div>
                    )}

                    {paused && (
                        <div className="absolute inset-0 bg-black bg-opacity-75 flex items-center justify-center text-white text-4xl font-bold">
                            Paused
                        </div>
                    )}
                    {winner && (
                        <div className="absolute inset-0 bg-black bg-opacity-75 flex flex-col justify-center items-center text-white">
                            <h1 className="text-2xl md:text-4xl font-bold mb-4">🎉 {winner} Wins! 🎉</h1>
                            <button
                                onClick={handleNextMatch}
                                className="px-4 py-2 md:px-6 md:py-3 bg-green-500 text-white font-bold rounded-lg hover:bg-green-700"
                            >
                                Next Match
                            </button>
                        </div>
                    )}

                    <Scoreboard
                        player1={{
                            alias: currentMatch?.player1?.alias || 'Player 1',
                            avatar: currentMatch?.player1?.avatar || '/board 1.jpeg',
                        }}
                        player2={{
                            alias: currentMatch?.player2?.alias || 'Player 2',
                            avatar: currentMatch?.player2?.avatar || '/board 1.jpeg',
                        }}
                        player1Score={player1Score}
                        player2Score={player2Score}
                    />

                    <canvas
                        ref={canvasRef}
                        className="w-full h-auto bg-cover bg-center border-2 border-white rounded-lg"
                        style={{
                            backgroundImage: `url('${backgroundImage}')`,
                            backgroundColor: '#2d2350',
                        }}
                    ></canvas>
                    {/* Game Controls */}
                    <div className="flex justify-between items-center w-full max-w-4xl mt-4">
                        <div className="text-left">
                            <h1 className="text-lg md:text-xl font-bold text-blue-400">
                                Player 1: <span className="text-brand-pink">W/S</span>
                            </h1>
                        </div>
                        <div className="text-right">
                            <h1 className="text-lg md:text-xl font-bold text-orange-400">
                                Player 2: <span className="text-brand-pink">Up/Down</span>
                            </h1>
                        </div>
                    </div>
                </div>

            ) : (
                <div className="absolute inset-0 flex flex-col justify-center items-center text-white p-4 sm:p-8">
                    <h1 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-6 text-center">
                        {tournamentWinner ? `🏆 ${tournamentWinner} ${tournamentWinner.includes(' & ') ? 'Share the Tournament!' : 'Wins the Tournament!'} 🏆` : 'Tournament Ended!'}
                    </h1>
                    <button
                        onClick={endTournament}
                        className="px-4 py-2 sm:px-6 sm:py-3 bg-violet-500 text-white font-bold rounded-lg hover:bg-violet-700 transition duration-300"
                    >
                        Create New Tournament
                    </button>
                </div>
            )}
            {!tournamentWinner && currentMatch && <TouchControls twoPlayers />}
            <div className='my-6 z-10' hidden={!!tournamentWinner || !currentMatch}>
                <button
                    onClick={leaveButton}
                    className="  px-4 py-2 bg-red-500 text-white font-bold rounded-lg hover:bg-red-700"
                >
                    Leave Tournament
                </button>
            </div>
        </div>
    );
}
