import React, { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { notification, Avatar } from 'antd';
import { addNotification, fetchNotifications, togleOnline } from '@/store/slices/notificationsSlice';
import { useRouter } from 'next/navigation';
import { socketUrl } from '@/utils/websocket';

// The hosting ends a connection after five minutes: a new one is opened just before.
const RENEW_AFTER = 270_000;

const useWebSocket = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  useEffect(() => {
    let current: WebSocket | null = null;
    let stopped = false;
    let failures = 0;
    let wasLost = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let renew: ReturnType<typeof setTimeout> | undefined;

    const toast = (message: string, description: string, picture?: string) =>
      notification.open({
        message,
        description,
        placement: 'topRight',
        pauseOnHover: false,
        icon: React.createElement(Avatar, { src: picture }),
        duration: 3,
      });

    const remember = (m: any) =>
      dispatch(addNotification({
        seen: false,
        time: m.time || new Date().toISOString(),
        subject: m.case,
        sender: m.sender,
        picture: m.picture,
        'full-name': m['full-name'] || m.sender,
        room_name: m.room_name,
      }));

    const catchUp = () => {
      const token = localStorage.getItem('accessToken');
      if (token) dispatch(fetchNotifications(token) as any);
      window.dispatchEvent(new Event('live-resync'));
    };

    const handle = (m: any) => {
      switch (m.case) {
        case 'READY':
          failures = 0;
          if (wasLost) catchUp();
          wasLost = false;
          break;
        case 'RESYNC':
          catchUp();
          break;
        case 'ONLINE':
        case 'OFFLINE':
          dispatch(togleOnline(m));
          break;
        case 'NEW_MESSAGE': {
          const text = String(m.message);
          // Not for the conversation that is open on screen.
          if (document.body.dataset.chat !== m.sender) toast(`Message from ${m.sender}`, text.length > 40 ? `${text.slice(0, 40)}...` : text, m.picture);
          remember(m);
          break;
        }
        case 'INVITATION':
          toast('New Friend Request', `Request from: ${m.sender}`, m.picture);
          remember(m);
          break;
        case 'ACCEPT':
          toast('Friend Request Accepted', `Accepted by: ${m.sender}`, m.picture);
          remember(m);
          break;
        case 'GAME_INVITE':
          remember(m);
          break;
        case 'GAME_READY':
          router.push(`/game/online?room_name=${m.room_name}`);
          break;
        case 'GAME_REJECTED':
          toast('Game Invite Declined', `Declined by: ${m.sender}`, m.picture);
          break;
        case 'unauthorized':
          stopped = true;
          localStorage.removeItem('accessToken');
          router.push('/signin');
          break;
      }
    };

    const open = () => {
      const token = localStorage.getItem('accessToken');
      if (stopped || !token) return;
      clearTimeout(retry);
      clearTimeout(renew);
      const socket = new WebSocket(socketUrl('connection', { token }));
      const previous = current;
      current = socket;
      socket.onmessage = (event) => {
        const m = JSON.parse(event.data);
        // The old connection only closes once the new one works, so nothing is missed.
        if (m.case === 'READY') previous?.close();
        if (socket === current) handle(m);
      };
      socket.onclose = () => {
        if (stopped || socket !== current) return;
        wasLost = true;
        failures += 1;
        clearTimeout(renew);
        retry = setTimeout(open, Math.min(15_000, 500 * 2 ** failures) * (0.7 + Math.random() * 0.6));
      };
      renew = setTimeout(open, RENEW_AFTER);
    };

    // Phones suspend pages in the background: look again when the page returns.
    const wake = () => {
      if (document.visibilityState === 'visible' && (!current || current.readyState > WebSocket.OPEN)) open();
    };

    open();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(renew);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      current?.close();
    };
  }, [dispatch, router]);
};

export default useWebSocket;
