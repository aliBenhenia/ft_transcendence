"""Online game socket.

The connection of player 1 runs the game (the "host"). The other player may be
connected to another server instance, so moves and game states travel through
the hub. Connections can drop at any time (the hosting closes them after five
minutes): a player who comes back within GRACE seconds continues the same game.
"""
import asyncio
import json
import time
from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

from realtime.hub import Member, hub
from realtime.models import GameRoom
from . import engine, rooms

GRACE = 15
SILENT = 6
SEARCH_LIMIT = 90
SEND_EVERY = 2      # ticks between two states: 30 per second


class LiveGameFlow(Member, AsyncWebsocketConsumer):
    room = None
    number = None
    playing = False
    over = False

    async def tell(self, kind, **data):
        await self.send(text_data=json.dumps({'type': kind, **data}))

    async def connect(self):
        self.user = self.scope.get('user')
        await self.accept()
        if self.user is None:
            await self.tell('unauthorized')
            return await self.close()
        await self.open_inbox()
        self.mine = f'g{self.user.id}'
        await self.join(self.mine)
        # Only one game window per player: the newest one wins.
        await hub.publish(self.mine, {'kind': 'replaced', 'by': self.connection})
        wanted = parse_qs(self.scope['query_string'].decode()).get('room_name', [None])[0]
        if not wanted:
            current = await database_sync_to_async(rooms.active_game)(self.user)
            wanted = current and current.name
        if wanted:
            self.spawn(self.enter(wanted))
        else:
            self.spawn(self.search())

    async def disconnect(self, code):
        if self.user is None or not hasattr(self, 'inbox'):
            return
        self.close_inbox()
        if not self.room or self.over:
            return
        if self.playing:
            if self.number == 1:
                await database_sync_to_async(rooms.save_state)(self.room, self.connection, self.state)
            await self.share({'kind': 'left', 'n': self.number, 'by': self.connection})
        elif self.number == 1 and self.searching:
            await database_sync_to_async(rooms.cancel)(self.room, GameRoom.SEARCHING)

    # -- before the game ----------------------------------------------------
    searching = False

    async def search(self):
        self.searching = True
        room = await database_sync_to_async(rooms.enter_queue)(self.user)
        self.room, self.number = room.name, 1
        await self.join(f'r{self.room}')
        await self.tell('searching', message='Looking for a match...')
        started, expanded = time.monotonic(), False
        while not self.playing:
            waited = time.monotonic() - started
            if waited > SEARCH_LIMIT:
                await database_sync_to_async(rooms.cancel)(self.room, GameRoom.SEARCHING)
                await self.tell('no_opponent')
                return await self.end()
            if waited > 8 and not expanded:
                expanded = True
                await self.tell('searching_expanded')
            room, joined = await database_sync_to_async(rooms.seek)(self.room, self.user, None if expanded else 1)
            if room is None:
                return await self.end()
            if joined:
                self.searching = False
                self.room, self.number = room.name, 2
                await self.join(f'r{self.room}')
                await self.share({'kind': 'matched'})
            if room.status == GameRoom.PLAYING:
                return await self.begin()
            await asyncio.sleep(1.5)

    async def enter(self, name):
        first = True
        while not self.playing:
            room, started = await database_sync_to_async(rooms.attend)(name, self.user)
            if room is None or (room.status == GameRoom.CANCELLED and first):
                await self.tell('invalid_room', message='This game is no longer available.')
                return await self.end()
            if first:
                self.room, self.number = name, rooms.number_of(room, self.user)
                await self.join(f'r{name}')
            if room.status == GameRoom.FINISHED:
                await self.introduce(room)
                return await self.result(room.winner, room.state['score'], None)
            if room.status == GameRoom.CANCELLED:
                await self.tell('timeout', message='Your friend did not join.')
                return await self.end()
            if started:
                await self.share({'kind': 'matched'})
            if room.status == GameRoom.PLAYING:
                return await self.begin()
            if first:
                await self.tell('waiting', message='Waiting for player to join...')
            first = False
            await asyncio.sleep(1.5)

    async def introduce(self, room):
        def players():
            return room.player1, room.player2, room.player1.DETAILS.level, room.player2.DETAILS.level
        one, two, level1, level2 = await database_sync_to_async(players)()
        await self.tell(
            'game_start', player_number=self.number, room_name=room.name,
            player1_username=one.username, player2_username=two.username,
            player1_avatar=one.photo_url, player2_avatar=two.photo_url,
            player1_level=level1, player2_level=level2, game_state=room.state)

    # -- the game -----------------------------------------------------------
    async def begin(self):
        if self.playing:
            return
        self.playing = True
        self.searching = False
        name = self.room
        if self.number == 1:
            room = await database_sync_to_async(rooms.take_host)(name, self.connection)
        else:
            room = await database_sync_to_async(GameRoom.objects.get)(name=name)
        if room is None or room.status != GameRoom.PLAYING:
            if room is None:
                room = await database_sync_to_async(GameRoom.objects.get)(name=name)
            await self.introduce(room)
            if room.status == GameRoom.FINISHED:
                return await self.result(room.winner, room.state['score'], None)
            return await self.end()
        self.state = room.state
        self.moves = {1: 0, 2: 0}
        self.heard = time.monotonic()
        self.away = False
        await self.introduce(room)
        await self.share({'kind': 'here', 'n': self.number})
        self.spawn(self.pulse())
        if self.number == 1:
            self.spawn(self.run())

    def opponent_here(self):
        return any(getattr(m, 'number', None) == 3 - self.number and getattr(m, 'room', None) == self.room
                   and m.playing and not m.over for m in hub.members(f'r{self.room}'))

    async def share(self, event):
        """To both players. The database is skipped when both are on this instance."""
        await hub.publish(f'r{self.room}', event, remote=not (self.playing and self.opponent_here()))

    async def pulse(self):
        """Tells the other player we are still here, and notices when they are not."""
        while not self.over:
            await self.share({'kind': 'here', 'n': self.number})
            silence = time.monotonic() - self.heard
            if silence > SILENT and not self.away:
                self.away = True
            if self.away and silence > GRACE:
                score = [0, 0]
                score[self.number - 1] = engine.WINNING_SCORE
                return await self.finish(self.number, score, 'disconnected')
            if self.away:
                await self.tell('paused', message='Your opponent lost the connection. Waiting for them...',
                                seconds=max(0, round(GRACE - silence)))
            await asyncio.sleep(1)

    async def run(self):
        await asyncio.sleep(2)
        clock, ticks, saved = time.monotonic(), 0, time.monotonic()
        while not self.over:
            now = time.monotonic()
            if self.away:
                clock = now
                await asyncio.sleep(0.1)
                continue
            due = min(int((now - clock) / engine.TICK), 8)
            if due == 8:
                clock = now
            else:
                clock += due * engine.TICK
            scored = None
            for _ in range(due):
                scored = engine.step(self.state, self.moves) or scored
                if max(self.state['score']) >= engine.WINNING_SCORE:
                    break
                ticks += 1
            if scored or (due and ticks % SEND_EVERY < due):
                await self.share({'kind': 'state', 's': self.compact()})
            if max(self.state['score']) >= engine.WINNING_SCORE:
                winner = 1 if self.state['score'][0] > self.state['score'][1] else 2
                return await self.finish(winner, self.state['score'], None)
            if scored or now - saved > 10:
                saved = now
                self.spawn(database_sync_to_async(rooms.save_state)(self.room, self.connection, dict(self.state)))
            await asyncio.sleep(max(0.001, clock + engine.TICK - time.monotonic()))

    def compact(self):
        return {k: v if k == 'score' else round(v, 2) for k, v in self.state.items()}

    async def finish(self, winner, score, reason):
        room = await database_sync_to_async(rooms.finish)(self.room, winner, score)
        if room:
            await self.share({'kind': 'ended', 'winner': room.winner, 'score': room.state['score'], 'reason': reason})
        else:
            await self.end()

    async def result(self, winner, score, reason):
        if self.over:
            return
        self.over = True
        won = winner == self.number
        message = 'You win!' if won else 'You lost!'
        if won and reason == 'left':
            message = 'You win! Your opponent left the game.'
        elif won and reason == 'disconnected':
            message = 'You win! Your opponent disconnected.'
        await self.tell('game_ends', message=message, final_score=score, winner=winner)
        await self.close()

    async def end(self):
        self.over = True
        await self.close()

    # -- events from the other player and from the browser --------------------
    async def on_event(self, event):
        kind = event.get('kind')
        if self.over:
            return
        if kind == 'replaced':
            if event['by'] != self.connection:
                await self.tell('replaced', message='The game was opened in another window.')
                if not self.playing and self.searching:
                    await database_sync_to_async(rooms.cancel)(self.room, GameRoom.SEARCHING)
                self.over = True
                await self.close()
        elif kind == 'matched':
            if not self.playing:
                await self.begin()
        elif kind == 'rejected':
            await self.tell('game_rejected', message='Your invitation was declined.')
            await self.end()
        elif kind == 'ended':
            await self.result(event['winner'], event['score'], event.get('reason'))
        elif self.playing:
            if kind == 'state':
                if self.number == 2:
                    self.state = event['s']
                await self.tell('game_state', game_state=event['s'])
            elif kind == 'move' and event['n'] != self.number:
                self.moves[event['n']] = event['d']
            elif kind == 'here' and event['n'] != self.number:
                self.heard = time.monotonic()
                if self.away:
                    self.away = False
                    await self.tell('resumed')
            elif kind == 'left' and event['n'] != self.number:
                self.moves[event['n']] = 0
                self.away = True

    async def receive(self, text_data=None, bytes_data=None):
        try:
            data = json.loads(text_data or '')
            action = data.get('action')
        except (ValueError, AttributeError):
            return
        if self.user is None or self.over:
            return
        if action == 'move' and self.playing:
            direction = data.get('direction')
            direction = {'ArrowUp': -1, 'ArrowDown': 1}.get(direction, 0) if isinstance(direction, str) else 0
            if self.moves.get(self.number) == direction:
                return
            self.moves[self.number] = direction
            if self.number == 2:
                await self.share({'kind': 'move', 'n': 2, 'd': direction})
        elif action == 'leave' and self.room:
            if self.playing:
                score = [0, 0]
                score[2 - self.number] = engine.WINNING_SCORE
                await self.finish(3 - self.number, score, 'left')
            else:
                await database_sync_to_async(rooms.cancel)(self.room, GameRoom.SEARCHING, GameRoom.INVITED)
                await self.end()
