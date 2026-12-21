from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.middleware import BaseMiddleware
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken

from register.models import Register


class TokenAuthMiddleware(BaseMiddleware):
    """Signs a socket in with the access token given in ?token=."""

    async def __call__(self, scope, receive, send):
        token = parse_qs(scope['query_string'].decode()).get('token', [None])[0]
        user = await self.find_user(token) if token else None
        return await super().__call__({**scope, 'user': user}, receive, send)

    @database_sync_to_async
    def find_user(self, token):
        try:
            return Register.objects.select_related('DETAILS').filter(id=AccessToken(token)['user_id']).first()
        except (TokenError, KeyError):
            return None
