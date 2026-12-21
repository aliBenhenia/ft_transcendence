import React from "react";
import { Suspense } from "react";
import GameCanvas from "../../components/game/GameCanvas";

const HomePage: React.FC = () => {
    return (
      <main className="min-h-full flex items-center justify-center ">
        <Suspense fallback={null}><GameCanvas /></Suspense>
      </main>
    );
  };
  
  export default HomePage;