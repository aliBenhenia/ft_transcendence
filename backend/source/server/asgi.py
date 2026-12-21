import os

from django.core.asgi import get_asgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'server.settings')
# Django has to be ready before anything that uses its models is imported.
django_application = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter  # noqa: E402

from as_sockets.routing import websocket_urlpatterns  # noqa: E402
from middleware.middleware import TokenAuthMiddleware  # noqa: E402

application = ProtocolTypeRouter({
    'http': django_application,
    'websocket': TokenAuthMiddleware(URLRouter(websocket_urlpatterns)),
})
