from django.core import signing
from rest_framework.decorators import api_view, throttle_classes
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from register.models import Register
from .cases import ERROR_MSG
from .tools import AuthThrottle

SALT = '2fa-login'


@api_view(['POST'])
@throttle_classes([AuthThrottle])
def verify_2FA(request):
    """Second step of the login. user_id is the signed proof that the password was right."""
    try:
        user_id = signing.loads(str(request.data.get('user_id')), salt=SALT, max_age=600)
        code = int(str(request.data.get('code')).strip())
    except (signing.BadSignature, ValueError, AttributeError):
        return Response({'error': ERROR_MSG['5']}, status=400)
    account = Register.objects.filter(id=user_id).first()
    if not account or not account.SECURE.check_code(code):
        return Response({'error': ERROR_MSG['5']}, status=400)
    refresh = RefreshToken.for_user(account)
    return Response({'access': str(refresh.access_token), 'refresh': str(refresh)}, status=200)
