import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import TouchControls from "./TouchControls";
import { Ball, Paddle, checkCollisions } from "@/utils/1v1";
import Scoreboards from "../tournaments/Scoreboard";
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/store/store';

const user1 = {
  avatar: '/me.jpeg',
  username: 'Player 1',
};

const user2 = {
  avatar: '/pic1.jpeg',
  username: 'Player 2',
};

function drawDashedLine(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#fff"; // White for playground elements
  ctx.lineWidth = 2;

  // Draw the center dashed line
  const centerX = canvas.width / 2;
  ctx.setLineDash([10, 15]); // Dashed line
  ctx.beginPath();
  ctx.moveTo(centerX, 0);
  ctx.lineTo(centerX, canvas.height);
  ctx.stroke();
}
function OneVone() {
  const profileState = useSelector((state: RootState) => state.profile);
  const router = useRouter();
  const searchParams = useSearchParams();

  const scoreToWin = searchParams.get('scoreToWin') || '3';
  const botLevel = searchParams.get('botLevel') || 'easy';
  const selectedMap = searchParams.get('selectedMap') || 'Board 1';


  const cleanedBotLevel = botLevel.trim(); // Remove extra spaces

  const level =
    cleanedBotLevel === 'easy' ? 2 :
      cleanedBotLevel === 'medium' ? 3 :
        cleanedBotLevel === 'hard' ? 5 : 2;

  // $1.log("Cleaned BotLevel:", cleanedBotLevel);
  // $1.log("Level:", level);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [player1Score, setPlayer1Score] = useState(0);
  const [player2Score, setPlayer2Score] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(3);
  const [paused, setPaused] = useState(false);
  const animationFrameId = useRef<number | null>(null);

  // Map a selectedMap value to image URLS
  const mapBackgroundImage: Record<string, string> = {
    'Board 1': '/board 1.jpeg',
    'Board 2': '/board 2.jpeg',
    'Board 3': '/board 3.avif',
  };
  const backgroundImage = mapBackgroundImage[selectedMap] || '/board 1.jpeg';

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;

    // Function to set canvas dimensions responsively
    const setCanvasDimensions = () => {
      canvas.width = 800; // the page scales the drawing, so the game is the same on every screen
      canvas.height = 400;
    };

    // Initialize dimensions
    setCanvasDimensions();

    const paddleWidth = canvas.width * 0.01;
    const paddleHeight = canvas.height * 0.2;

    const player1 = new Paddle(0, 50, 15, paddleWidth, paddleHeight);
    const player2 = new Paddle(canvas.width - paddleWidth, 30, 15, paddleWidth, paddleHeight);
    const ball = new Ball(canvas.width / 2, canvas.height / 2, 6, 6, 10);

    const keysPressed: Record<string, boolean> = {};

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault(); // Prevent default scroll behavior
        if (countdown !== null) return; // Don't allow pausing during countdown
        if (winner) return; // Don't allow pausing after game over
        setPaused((prev) => !prev); // Toggle pause
      }
      if (e.key.startsWith('Arrow')) e.preventDefault();
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      keysPressed[key] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      keysPressed[key] = false;
    };


    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const startGame = () => {
      let lastStep = 0;
      const gameLoop = (now: number) => {
        // 60 steps per second, also on faster screens
        if (now - lastStep < 15) {
          animationFrameId.current = requestAnimationFrame(gameLoop);
          return;
        }
        lastStep = now;

        if (winner) return;

        if (!paused) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          drawDashedLine(ctx, canvas);

          // Update game elements
          player1.update1(keysPressed, canvas.height, player1Score);
          player2.update2(keysPressed, canvas.height, player2Score);
          ball.update(canvas.width, canvas.height);

          // Check collisions
          checkCollisions(ball, player1, player2);

          // Handle scoring
          if (ball.pos.x <= -ball.radius) {
            setPlayer2Score((score) => score + 1);
            ball.respawn(canvas.width, canvas.height, 'right');
          }
          if (ball.pos.x >= canvas.width + ball.radius) {
            setPlayer1Score((score) => score + 1);
            ball.respawn(canvas.width, canvas.height, 'left');
          }

          // Check for winner
          if (player1Score >= parseInt(scoreToWin) || player2Score >= parseInt(scoreToWin)) {
            setWinner(player1Score >= parseInt(scoreToWin) ? `${profileState.username}` : 'Player 2');
            return;
          }

          // Draw game elements
          player1.draw(ctx);
          player2.draw(ctx);
          ball.draw(ctx);
        }
        animationFrameId.current = requestAnimationFrame(gameLoop);
      };

      animationFrameId.current = requestAnimationFrame(gameLoop);
    };

    // Handle countdown before starting the game
    if (countdown !== null) {
      const timer = setInterval(() => {
        setCountdown((prev) => (prev! > 1 ? prev! - 1 : null));
      }, 1000);

      return () => clearInterval(timer);
    } else {
      startGame();
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
  }, [countdown, player1Score, player2Score, winner, paused, scoreToWin]);

  const handleRestart = () => {
    setPlayer1Score(0);
    setPlayer2Score(0);
    setWinner(null);
    setCountdown(3);
    setPaused(false);
  };
  const leaveButton = () => {
    setPlayer1Score(0);
    setPlayer2Score(0);
    setWinner(null);
    setCountdown(3);
    setPaused(false);
    router.push('/game');
  }

  return (
    <div className='flex flex-col items-center justify-center w-full max-w-[800px] p-3'>
      <div
        className="relative w-full max-w-4xl mt-4"
      >
        {/* Countdown Overlay */}
        {countdown !== null && (
          <div className="absolute inset-0 bg-black bg-opacity-75 flex items-center justify-center text-white text-4xl md:text-6xl font-bold">
            {countdown === 0 ? 'Go!' : countdown}
          </div>
        )}

        {/* Game Over Overlay */}
        {paused && (
          <div className="absolute inset-0 bg-black bg-opacity-75 flex items-center justify-center text-white text-4xl font-bold">
            Paused
          </div>
        )}
        {winner && (
          <div className="absolute inset-0 bg-black bg-opacity-75 flex flex-col justify-center items-center text-white">
            <h1 className="text-2xl md:text-4xl font-bold mb-4">🎉 {winner} Wins! 🎉</h1>
            <button
              onClick={handleRestart}
              className="px-4 py-2 md:px-6 md:py-3 bg-green-500 text-white font-bold rounded-lg hover:bg-green-700"
            >
              Restart Game
            </button>
          </div>
        )}
        <Scoreboards
          player1={{
            alias: profileState.username || "Player 1",
            avatar: profileState.picture || "/board 1.jpeg",
          }}
          player2={{
            alias: user2.username || "Player 2",
            avatar: user2.avatar || "/board 1.jpeg",
          }}
          player1Score={player1Score || 0}
          player2Score={player2Score || 0}
        />

        {/* Canvas */}
        <div className="w-full aspect-w-16 aspect-h-9">
          <canvas
            ref={canvasRef}
            className="w-full h-auto bg-cover bg-center border-2 border-white rounded-lg"
            style={{
              backgroundImage: `url('${backgroundImage}')`,
              backgroundColor: '#2d2350',
            }}
          ></canvas>
        </div>

      </div>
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
      <TouchControls twoPlayers />
      <div className='my-6'>
        <button
          onClick={leaveButton}
          className="  px-4 py-2 bg-red-500 text-white font-bold rounded-lg hover:bg-red-700"
        >
          Leave
        </button>
      </div>
    </div>
  );
};
export default OneVone;


