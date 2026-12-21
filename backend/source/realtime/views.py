from urllib.parse import urlencode

import psycopg
from django.conf import settings
from django.db import connection
from rest_framework.decorators import api_view
from rest_framework.response import Response


@api_view(['GET'])
def features(request):
    """What this server is set up for, so the site only offers what works."""
    url = None
    if settings.OAUTH_ENABLED:
        url = 'https://api.intra.42.fr/oauth/authorize?' + urlencode({
            'client_id': settings.OAUTH_CLIENT_ID,
            'redirect_uri': settings.OAUTH_REDIRECT_URI,
            'response_type': 'code',
        })
    return Response({'email': settings.EMAIL_ENABLED, 'oauth42': url})


@api_view(['GET'])
def health(request):
    checks = {'database': 'connected', 'realtime': 'connected'}
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT count(*) FROM realtime_gameroom')
    except Exception:
        checks['database'] = 'error'
    try:
        with psycopg.connect(settings.DATABASE_URL_DIRECT, autocommit=True, connect_timeout=8) as listener:
            listener.execute('LISTEN health_check')
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_notify('health_check', 'ok')")
            if not list(listener.notifies(timeout=5, stop_after=1)):
                checks['realtime'] = 'error'
    except Exception:
        checks['realtime'] = 'error'
    ok = all(value == 'connected' for value in checks.values())
    return Response({'status': 'ok' if ok else 'error', **checks}, status=200 if ok else 503)
