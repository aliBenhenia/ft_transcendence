"""Live events between sockets, across server instances.

Sockets register in named groups on their own instance. An event reaches the
sockets of this instance directly, and the other instances through PostgreSQL
LISTEN/NOTIFY, so no extra service (Redis) is needed.
"""
import asyncio
import json
import logging
import time
import uuid

import psycopg
from django.conf import settings
from django.db import connection as django_connection

log = logging.getLogger('realtime')

CHANNEL = 'rt'
MAX_PAYLOAD = 7500          # NOTIFY refuses 8000 bytes and more
PING_EVERY = 20
KEEPALIVE = dict(keepalives=1, keepalives_idle=15, keepalives_interval=5, keepalives_count=3, connect_timeout=10)


def _encode(groups, event, origin):
    return json.dumps({'g': groups, 'e': event, 'o': origin}, ensure_ascii=False, separators=(',', ':'), default=str)


def _batches(groups):
    groups = [groups] if isinstance(groups, str) else list(groups)
    return [groups[i:i + 100] for i in range(0, len(groups), 100)]


def publish(groups, event):
    """From a normal (synchronous) view."""
    for batch in _batches(groups):
        payload = _encode(batch, event, None)
        if len(payload.encode()) > MAX_PAYLOAD:
            log.error('event too large: %s', event.get('case') or event.get('kind'))
            continue
        with django_connection.cursor() as cursor:
            cursor.execute('SELECT pg_notify(%s, %s)', [CHANNEL, payload])


class Hub:
    def __init__(self):
        self.id = uuid.uuid4().hex
        self.groups = {}
        self._listener = None
        self._ready = None
        self._pub = None
        self._pub_lock = None
        self._last_heard = 0

    # -- membership ---------------------------------------------------------
    async def join(self, group, member):
        self.groups.setdefault(group, set()).add(member)
        if self._listener is None or self._listener.done():
            self._ready = asyncio.Event()
            self._pub_lock = asyncio.Lock()
            self._listener = asyncio.create_task(self._listen())
        try:
            await asyncio.wait_for(self._ready.wait(), 10)
        except asyncio.TimeoutError:
            log.error('realtime listener is slow to start')

    def leave(self, group, member):
        members = self.groups.get(group)
        if members:
            members.discard(member)
            if not members:
                self.groups.pop(group, None)

    def members(self, group):
        return list(self.groups.get(group, ()))

    def _deliver(self, groups, event):
        for group in groups:
            for member in self.members(group):
                member.post(event)

    # -- sending ------------------------------------------------------------
    async def publish(self, groups, event, remote=True):
        for batch in _batches(groups):
            self._deliver(batch, event)
            if remote:
                await self._notify(_encode(batch, event, self.id))

    async def _notify(self, payload):
        async with self._pub_lock:
            for attempt in (1, 2):
                try:
                    if self._pub is None or self._pub.closed:
                        self._pub = await psycopg.AsyncConnection.connect(
                            settings.DATABASE_URL, autocommit=True, prepare_threshold=None, **KEEPALIVE)
                    await self._pub.execute('SELECT pg_notify(%s, %s)', (CHANNEL, payload))
                    return
                except psycopg.Error as error:
                    self._pub = None
                    if attempt == 2:
                        log.error('realtime publish failed: %s', type(error).__name__)

    # -- receiving ----------------------------------------------------------
    async def _listen(self):
        first = True
        while True:
            conn = pinger = None
            try:
                conn = await psycopg.AsyncConnection.connect(
                    settings.DATABASE_URL_DIRECT, autocommit=True, **KEEPALIVE)
                await conn.execute(f'LISTEN {CHANNEL}')
                self._last_heard = time.monotonic()
                self._ready.set()
                if not first:
                    for group in list(self.groups):
                        self._deliver([group], {'kind': 'resync', 'case': 'RESYNC'})
                first = False
                pinger = asyncio.create_task(self._ping(conn))
                async for note in conn.notifies():
                    self._last_heard = time.monotonic()
                    try:
                        data = json.loads(note.payload)
                    except ValueError:
                        continue
                    if data.get('o') != self.id:
                        self._deliver(data.get('g', ()), data.get('e', {}))
            except (psycopg.Error, OSError) as error:
                log.error('realtime listener lost: %s', type(error).__name__)
            finally:
                if pinger:
                    pinger.cancel()
                if conn and not conn.closed:
                    await conn.close()
            await asyncio.sleep(1)

    async def _ping(self, conn):
        """A listener that silently died hears nothing: check it with our own echo."""
        while True:
            await asyncio.sleep(PING_EVERY)
            await self._notify(_encode([], {}, self.id))
            await asyncio.sleep(5)
            if time.monotonic() - self._last_heard > PING_EVERY + 10:
                await conn.close()
                return


hub = Hub()


class Member:
    """Mixin for socket consumers: events are queued and handled one at a time."""

    async def send(self, *args, **kwargs):
        try:
            await super().send(*args, **kwargs)
        except (OSError, RuntimeError):
            pass    # the browser is already gone; disconnect() follows

    async def open_inbox(self):
        self.connection = uuid.uuid4().hex
        self.inbox = asyncio.Queue()
        self.joined = set()
        self.tasks = {asyncio.create_task(self._pump())}

    def spawn(self, coroutine):
        task = asyncio.create_task(coroutine)
        self.tasks.add(task)
        task.add_done_callback(self._finished)
        return task

    def _finished(self, task):
        self.tasks.discard(task)
        if not task.cancelled() and task.exception():
            log.error('socket task failed', exc_info=task.exception())

    async def join(self, group):
        self.joined.add(group)
        await hub.join(group, self)

    def post(self, event):
        if self.inbox.qsize() < 500:
            self.inbox.put_nowait(event)

    async def _pump(self):
        while True:
            event = await self.inbox.get()
            try:
                await self.on_event(event)
            except Exception:
                log.exception('event failed')

    def close_inbox(self):
        for group in self.joined:
            hub.leave(group, self)
        for task in list(self.tasks):
            if task is not asyncio.current_task():
                task.cancel()
