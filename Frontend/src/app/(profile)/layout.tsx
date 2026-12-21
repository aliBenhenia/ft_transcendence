"use client";

import React, { ReactNode } from 'react';
import Nav from './components/bar';
import FriendSearch from './components/FriendSearch';
import Notification from './components/notif';
import useWebSocket from '@/services/useWebSocket';
import styles from './layout.module.css';
import DropdownMenu from './components/DropdownMenu';
import GameNotification from './components/GameNotification';
import ProtectedRoute from './components/protectRoute';


interface LayoutProps {
  children: ReactNode;
}
const Layout: React.FC<LayoutProps> = ({ children }) => {
  useWebSocket();
  return (
    <div className="flex h-[100dvh] overflow-hidden bg-[#120e24]">
        <ProtectedRoute>
        <GameNotification />
        <Nav />
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="flex items-center justify-between bg-[#120e24] shadow-lg text-white p-4 border-gray-200">
            <div className="relative w-[210px] sm:w-[250px] mx-auto">
              <FriendSearch />
            </div>
            <div className="flex items-center space-x-4">
              <Notification />
              <DropdownMenu />
            </div>
          </header>
          <main className="flex-1 min-h-0" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            <div className={styles.home} style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              {children}
            </div>
          </main>
        </div>
      </ProtectedRoute>
    </div>
  );
};

export default Layout;
