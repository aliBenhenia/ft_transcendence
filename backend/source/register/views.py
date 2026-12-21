import secrets
import uuid

import requests
from django.db import IntegrityError
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from security.tools import AuthThrottle
from server import settings
from .error import ERRORS
from .models import Register, RegisterException

TAKEN = ('7', '13')


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthThrottle])
def register_account(request):
    data = request.data
    fields = ('first_name', 'last_name', 'username', 'email', 'password', 'repassword')
    if not hasattr(data, 'get') or any(not isinstance(data.get(f, ''), str) for f in fields):
        return Response({'error': 'Invalid Information, Try Again With Valid Information!'}, status=400)
    data = {f: data.get(f, '') if 'password' in f else data.get(f, '').strip() for f in fields}
    try:
        Register.objects.create_user(data)
    except RegisterException as error:
        case = str(error)
        return Response({'error': ERRORS[case]}, status=409 if case in TAKEN else 400)
    except IntegrityError:
        return Response({'error': ERRORS['13']}, status=409)
    return Response({'success': 'Your account has been successfully created!'}, status=201)


def tokens(user):
    refresh = RefreshToken.for_user(user)
    return Response({'access': str(refresh.access_token), 'refresh': str(refresh)}, status=200)


@api_view(['POST'])
@throttle_classes([AuthThrottle])
def intra_register(request):
    """Finishes "Sign in with 42": exchanges the code for the person's 42 profile."""
    if not settings.OAUTH_ENABLED:
        return Response({'error': '42 login is not set up on this site.'}, status=503)
    code = request.data.get('code') if hasattr(request.data, 'get') else None
    if not code:
        return Response({'error': 'Authorization code is missing'}, status=400)
    try:
        answer = requests.post('https://api.intra.42.fr/oauth/token', timeout=15, data={
            'grant_type': 'authorization_code',
            'code': code,
            'redirect_uri': settings.OAUTH_REDIRECT_URI,
            'client_id': settings.OAUTH_CLIENT_ID,
            'client_secret': settings.OAUTH_CLIENT_SECRET,
        })
        if answer.status_code != 200:
            return Response({'error': '42 refused this login. Please try again.'}, status=400)
        profile = requests.get('https://api.intra.42.fr/v2/me', timeout=15, headers={
            'Authorization': f"Bearer {answer.json().get('access_token')}"})
        if profile.status_code != 200:
            return Response({'error': '42 did not send your profile. Please try again.'}, status=400)
        profile = profile.json()
        provider_id = int(profile['id'])
    except (requests.RequestException, ValueError, KeyError):
        return Response({'error': 'Could not reach 42. Please try again.'}, status=502)

    user = Register.objects.filter(provider_id=provider_id).first()
    if user:
        return tokens(user)
    if Register.objects.filter(email__iexact=profile.get('email')).exists():
        return Response({'error': 'Email already associated with an account.'}, status=409)
    username = profile.get('login')
    while Register.objects.filter(username=username).exists():
        username = f"{profile.get('login')}{secrets.randbelow(9000) + 1000}"
    picture = (profile.get('image') or {}).get('link')
    password = uuid.uuid4().hex
    user = Register.objects.create_user({
        'username': username,
        'first_name': (profile.get('first_name') or username)[:30],
        'last_name': (profile.get('last_name') or '')[:30],
        'email': profile.get('email'),
        'password': password,
    }, provider_id=provider_id, photo_url=picture)
    return tokens(user)
