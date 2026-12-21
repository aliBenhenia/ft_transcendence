

import React, { useEffect, useRef } from 'react';
import { Button, notification } from 'antd';
import { useSelector } from 'react-redux';
// import acceptGameInvite from '@/services/accept_game_invite';
import rejectGameInvite from '@/services/reject_game_invite';
import { RootState } from '@/store/store';
import { useRouter } from 'next/navigation';
import { message } from 'antd';
import axios from 'axios';

const GameNotification = () => {
  const notifications = useSelector((state: RootState) => state.notifications.notifications);
  const router = useRouter();
  const shown = useRef('');
  const AcceptGameInvite = async(roomName:any)=> {
   
    const token = localStorage.getItem('accessToken'); 
    if (!token) {
        return;
    }
   
    try {
        const response = await axios.post(`/api/chat/accept_game_invite/`, 
            { room_name: roomName },
            {
                headers: {
                    'Authorization': `Bearer ${token}`, 
                    'Content-Type': 'application/json',
                }
            }
        );
      
        if (response.status === 200)
            router.push(`/game/online?room_name=${roomName}`);

    } catch (error:any) {
        if (error.response) {
            if (error.response.status === 400) {
                message.error(error?.response?.data?.error || "This invitation is no longer valid.");
            }
        } 
    }
}

  useEffect(() => {
    const latestNotification:any = notifications[notifications.length - 1];

    if (latestNotification && latestNotification.subject === 'GAME_INVITE' && shown.current !== latestNotification.room_name) {
      shown.current = latestNotification.room_name;
      notification.open({
        key: latestNotification.room_name,
        message: `Game invite from ${latestNotification.sender}`,
        placement: 'topRight',
        description: `${latestNotification['full-name']} wants to play Pong with you now.`,
        duration: 25,
        btn: (
          <div>
            <Button
              type="primary"
              onClick={() => {
                AcceptGameInvite(latestNotification.room_name);
                notification.destroy(latestNotification.room_name);
              }}
            >
              Accept
            </Button>

            <Button
              type="default"
              onClick={() => {
                rejectGameInvite(latestNotification.room_name);
                notification.destroy(latestNotification.room_name);
              }}
            >
              Refuse
            </Button>
          </div>
        ),
      });
    }
  }, [notifications]);

  return null; 
};

export default GameNotification;