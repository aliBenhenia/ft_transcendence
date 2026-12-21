from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework.decorators import api_view, throttle_classes
from rest_framework.response import Response

from login.tools import send_email
from register.error import ERRORS
from register.models import Register, RegisterException, RegisterManager
from server.settings import EMAIL_ENABLED, FRONT_END_URL
from .tools import AuthThrottle

NO_EMAIL = 'This site cannot send emails yet, so passwords cannot be reset.'


@api_view(['POST'])
@throttle_classes([AuthThrottle])
def request_password_reset(request):
    email = request.data.get('email') if hasattr(request.data, 'get') else None
    if not isinstance(email, str) or not email.strip():
        return Response({'error': 'email is required'}, status=400)
    if not EMAIL_ENABLED:
        return Response({'error': NO_EMAIL}, status=503)
    user = Register.objects.filter(email__iexact=email.strip()).first()
    if user:
        token = PasswordResetTokenGenerator().make_token(user)
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        send_email(user.email, 'Password reset',
                   f'Open this link to choose a new password:\n\n{FRONT_END_URL}/reset-password/?uid={uid}&token={token}\n\n'
                   'If you did not ask for this, ignore this email.')
    # The same answer either way, so nobody can test which emails have an account.
    return Response({'message': 'If this email has an account, a reset link is on its way.'}, status=200)


@api_view(['POST'])
@throttle_classes([AuthThrottle])
def reset_password(request):
    data = request.data if hasattr(request.data, 'get') else {}
    uid, token, password = data.get('uid'), data.get('token'), data.get('newPassword')
    if not all(isinstance(v, str) and v for v in (uid, token, password)):
        return Response({'error': 'Invalid reset password request'}, status=400)
    try:
        user = Register.objects.get(pk=urlsafe_base64_decode(uid).decode())
    except (TypeError, ValueError, OverflowError, Register.DoesNotExist):
        return Response({'error': 'Invalid reset link'}, status=400)
    if not PasswordResetTokenGenerator().check_token(user, token):
        return Response({'error': 'Invalid or expired token'}, status=400)
    try:
        RegisterManager.ValidatePassword(password, password, True)
    except RegisterException as error:
        return Response({'error': ERRORS[str(error)]}, status=400)
    user.set_password(password)
    user.save()
    return Response({'success': 'Password reset successful'}, status=200)
