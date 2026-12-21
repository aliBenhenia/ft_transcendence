from django.urls import path, re_path
from channels.generic.websocket import AsyncWebsocketConsumer

from notification.socket import Notifications
from pingpong.match import LiveGameFlow


class Unknown(AsyncWebsocketConsumer):
    async def connect(self):
        await self.close()


websocket_urlpatterns = [
    path('ws/connection/', Notifications.as_asgi()),
    path('ws/pingpong/', LiveGameFlow.as_asgi()),
    re_path(r'', Unknown.as_asgi()),
]
