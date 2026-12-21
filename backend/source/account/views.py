from django.db import IntegrityError, transaction
from realtime.photos import save_avatar
from server.settings import EMAIL_ENABLED
from register.models import Register, RegisterException,  RegisterManager
from register.error import ERRORS
from .cases import ERROR_MSG, SUCCESS_MSG
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.contrib.auth.hashers import check_password
from rest_framework.decorators import api_view, permission_classes
from .tools import get_friends_list

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def account_view(request):
    Account = request.user
    data = {
        
        # GENERAL INFO
        'id' : Account.id,
        'email' : Account.email,
        'username': Account.username,
        'online' : Account.is_online,
        'picture' : Account.photo_url,
        'full_name' : Account.first_name + ' ' + Account.last_name,
        # STATICS INFO
        'win' :  Account.DETAILS.win,
        'loss' :  Account.DETAILS.loss,
        'total_match' : Account.DETAILS.total_match,
        'last_match' : Account.DETAILS.last_match,
        'level' : Account.DETAILS.level,
        'level_percentage' : Account.DETAILS.level_progress_percentage,
        'xp_total' : Account.DETAILS.xp_total,
    }
    return Response({'informations' : data}, status=200)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def searching_view(request):
    try:
        username = request.GET.get('username', None)
        if not username:
            return Response({'error' : ERROR_MSG['3']}, status=400)
        TARGET = Register.objects.get(username=username)
    except:
        return Response({'error' : ERROR_MSG['2']}, status=404)
    
    data = {

        # GENERAL INFO
        'id' : TARGET.id,
        'username': TARGET.username,
        'online' : TARGET.is_online,
        'picture' : TARGET.photo_url,
        'full_name' : TARGET.first_name + ' ' + TARGET.last_name,
        # STATICS INFO
        'win' :  TARGET.DETAILS.win,
        'loss' :  TARGET.DETAILS.loss,
        'level' : TARGET.DETAILS.level,
        'level_percentage' : TARGET.DETAILS.level_progress_percentage,
        'xp_total' : TARGET.DETAILS.xp_total,
        'total_match' : TARGET.DETAILS.total_match,
        'last_match' : TARGET.DETAILS.last_match,
    }
    return Response({'account' : data, 'details' : get_friends_list(TARGET)}, status=200)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_profile(request):
    Account = request.user
    data = {k: v.strip() if 'password' not in k and isinstance(v, str) else v for k, v in request.data.items()}
    old_password = data.get('old_password')
    new_password = data.get('new_password')
    re_password = data.get('re_password')

    # Everything is checked first, so a mistake in one field changes nothing.
    changing_password = bool(new_password or re_password or old_password)
    if changing_password:
        if not (new_password and re_password and old_password):
            return Response({'error': 'Both current password and re-password are required'}, status=400)
        if not check_password(old_password, Account.password):
            return Response({'error': 'Incorrect password'}, status=400)
        if new_password == old_password:
            return Response({'error': 'Try with a different new password'}, status=400)
    try:
        RegisterManager.ValidateRegister(
            {**data, 'password': new_password, 'repassword': re_password}, False, Account)
    except RegisterException as error:
        return Response({'error': ERRORS[str(error)]}, status=400)

    for field in ('username', 'first_name', 'last_name'):
        if data.get(field):
            setattr(Account, field, data[field])
    if data.get('email'):
        Account.email = data['email'].lower()
    if changing_password:
        Account.set_password(new_password)
    try:
        with transaction.atomic():
            photo = request.FILES.get('picture')
            if photo:
                Account.photo_url = save_avatar(Account, photo)
            Account.save()
    except ValueError as error:
        return Response({'error': str(error)}, status=400)
    except IntegrityError:
        return Response({'error': ERRORS['13']}, status=400)
    return Response({'success': SUCCESS_MSG['1']}, status=200)

@api_view(['POST', 'GET'])
@permission_classes([IsAuthenticated])
def activate_2FA(request):
    account = request.user
    if request.method == 'GET':
        return Response({'success': {'2FA' : account.SECURE.activate}}, status=200)
    try:
        data = request.data
        state = data.get('status')
        if not state:
            return Response({'error': ERROR_MSG['24']}, status=400)
        if state == 'true':
            if not EMAIL_ENABLED:
                return Response({'error': 'This site cannot send emails yet, so two-factor login is unavailable.'}, status=503)
            if account.SECURE.activate == False:
                account.SECURE.activate_2FA(True)
                return Response({'success': SUCCESS_MSG['2']}, status=200)
            return Response({'error': ERROR_MSG['22']}, status=400)
        elif state == 'false':
            if account.SECURE.activate == True:
                account.SECURE.activate_2FA(False)
                return Response({'success': SUCCESS_MSG['3']}, status=200)
            return Response({'error': ERROR_MSG['23']}, status=400)
        return Response({'error': ERROR_MSG['24']}, status=400)
    except:
        return Response({'error': 'invalid request'}, status=400)
