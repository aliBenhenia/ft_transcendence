import asyncio
import json

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.db.models import Q
from django.utils import timezone

from friends.models import BLOCKER, FRIENDS
from realtime.hub import Member, hub
from realtime.models import PRESENCE_WINDOW, Presence


def user_group(user_id):
    return f'u{user_id}'


def friend_groups(user):
    pairs = FRIENDS.objects.filter(Q(account=user) | Q(friends=user)).values_list('account_id', 'friends_id')
    blocked = {i for pair in BLOCKER.objects.filter(Q(blocker=user) | Q(blocked=user)).values_list('blocker_id', 'blocked_id') for i in pair}
    ids = {i for pair in pairs for i in pair} - {user.id} - blocked
    return [user_group(i) for i in ids]


class Notifications(Member, AsyncWebsocketConsumer):
    """Personal events of the signed-in user, and the online status of friends."""

    async def connect(self):
        self.user = self.scope.get('user')
        await self.accept()
        if self.user is None:
            await self.send(json.dumps({'case': 'unauthorized'}))
            return await self.close()
        await self.open_inbox()
        await self.join(user_group(self.user.id))
        if await self.arrive():
            await self.announce('ONLINE')
        await self.send(json.dumps({'case': 'READY'}))
        self.spawn(self.heartbeat())

    async def disconnect(self, code):
        if self.user is None or not hasattr(self, 'inbox'):
            return
        self.close_inbox()
        if await self.depart():
            await self.announce('OFFLINE')

    @database_sync_to_async
    def arrive(self):
        first = not Presence.fresh().filter(user=self.user).exists()
        Presence.objects.create(connection=self.connection, user=self.user)
        Presence.objects.filter(seen_at__lt=timezone.now() - 4 * PRESENCE_WINDOW).delete()
        return first

    @database_sync_to_async
    def depart(self):
        Presence.objects.filter(connection=self.connection).delete()
        return not Presence.fresh().filter(user=self.user).exists()

    @database_sync_to_async
    def beat(self):
        if not Presence.objects.filter(connection=self.connection).update(seen_at=timezone.now()):
            Presence.objects.create(connection=self.connection, user=self.user)

    async def heartbeat(self):
        while True:
            await asyncio.sleep(25)
            await self.beat()

    async def announce(self, status):
        groups = await database_sync_to_async(friend_groups)(self.user)
        if groups:
            await hub.publish(groups, {'case': status, 'sender': self.user.username})

    async def on_event(self, event):
        if event.get('case'):
            await self.send(json.dumps(event))
