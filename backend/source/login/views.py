from django.contrib.auth import authenticate
from django.core import signing
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from security.access import SALT
from security.tools import AuthThrottle
from server.settings import EMAIL_ENABLED
from .cases import ERROR_MSG
from .tools import send_email


class TokenOnLoginPairView(APIView):
    authentication_classes = []
    throttle_classes = [AuthThrottle]

    def post(self, request):
        data = request.data if hasattr(request.data, 'get') else {}
        email, password = data.get('email'), data.get('password')
        if not isinstance(email, str) or not email.strip():
            return Response({'error': ERROR_MSG[1]}, status=400)
        if not isinstance(password, str) or not password:
            return Response({'error': ERROR_MSG[2]}, status=400)
        user = authenticate(request, email=email.strip().lower(), password=password)
        if user is None:
            return Response({'error': ERROR_MSG[4]}, status=401)
        if user.SECURE.activate:
            code = user.SECURE.new_code()
            sent = EMAIL_ENABLED and send_email(
                user.email, 'Your login code', f'Your code is {code}. It works for ten minutes.')
            if not sent:
                return Response({'error': 'The login code could not be emailed. Please try again later.'}, status=503)
            return Response({'2FA': True, 'user_id': signing.dumps(user.id, salt=SALT)}, status=200)
        refresh = RefreshToken.for_user(user)
        return Response({'access': str(refresh.access_token), 'refresh': str(refresh)}, status=200)
