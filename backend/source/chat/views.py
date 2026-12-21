from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from friends.tools import is_blocked
from notification.socket import user_group
from pingpong import rooms
from realtime.hub import publish
from realtime.models import GameRoom
from security.tools import AccountLookup
from .cases import ERROR, SUCCESS
from .models import MESSAGES
from .tools import account_status, person

MAX_MESSAGE = 4100
HISTORY = 200


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def query_conversation(request):
    account = request.user
    search = request.GET.get('account')
    if not search:
        return Response({'error': ERROR[3]}, status=400)
    other, found = AccountLookup(search)
    if not found:
        return Response({'error': ERROR[2]}, status=404)
    blocked, by_me = is_blocked(account, other)
    online = other.is_online and not blocked and account_status(account, other)
    messages = list(MESSAGES.objects.filter(
        Q(sender=other, account=account) | Q(sender=account, account=other)).order_by('-time', '-id')[:HISTORY])
    if not messages:
        return Response({'vide': True, 'message': SUCCESS[1], 'online': online}, status=200)

    info = {
        'on_talk': other.username,
        'online': online,
        'picture': other.photo_url,
        'full_name': f'{other.first_name} {other.last_name}',
    }
    if blocked:
        info['by'] = account.username if by_me else other.username
        info['blocked'] = True
    else:
        info['friends'] = account_status(account, other)
    names = {account.id: account.username, other.id: other.username}
    data = [{
        'sender': names[m.sender_id],
        'reciver': names[m.account_id],
        'message': m.message,
        'time': m.time.isoformat(),
    } for m in reversed(messages)]
    return Response({'vide': False, 'sender-info': info, 'data': data}, status=200)


def friend_to_reach(account, username):
    """The friend called username, or the answer that explains why not."""
    if not username:
        return None, Response({'error': ERROR[3]}, status=400)
    other, found = AccountLookup(username)
    if not found:
        return None, Response({'error': ERROR[2]}, status=404)
    if other == account:
        return None, Response({'error': ERROR[4]}, status=400)
    blocked, by_me = is_blocked(account, other)
    if blocked:
        return None, Response({'error': ERROR[8] if by_me else ERROR[9]}, status=400)
    if not account_status(account, other):
        return None, Response({'error': ERROR[6]}, status=400)
    return other, None


def field(request, name):
    return request.data.get(name) if hasattr(request.data, 'get') else None


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_message(request):
    account = request.user
    other, problem = friend_to_reach(account, field(request, 'account'))
    if problem:
        return problem
    message = field(request, 'message')
    if not isinstance(message, str) or not message.strip():
        return Response({'error': ERROR[5]}, status=400)
    if len(message) > MAX_MESSAGE:
        return Response({'error': f'A message can have at most {MAX_MESSAGE} characters.'}, status=400)
    new = MESSAGES.objects.create(sender=account, account=other, message=message.replace('\x00', ''))
    # Only a preview travels live; the chat page loads the message itself.
    publish(user_group(other.id), {
        **person(account), 'case': 'NEW_MESSAGE', 'message': new.message[:200], 'time': new.time.isoformat()})
    return Response({'success': SUCCESS[2]}, status=200)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_game_invite(request):
    account = request.user
    other, problem = friend_to_reach(account, field(request, 'to_invite'))
    if problem:
        return problem
    if not other.is_online:
        return Response({'error': f'{other.username} is offline.'}, status=400)
    if rooms.active_game(other):
        return Response({'error': f'{other.username} is already in a game.'}, status=400)
    if rooms.active_game(account):
        return Response({'error': 'You are already in a game.'}, status=400)
    with transaction.atomic():
        GameRoom.objects.filter(player1=account, status=GameRoom.INVITED).update(status=GameRoom.CANCELLED)
        room = GameRoom.objects.create(name=rooms.new_name(), status=GameRoom.INVITED, player1=account, player2=other)
    publish(user_group(other.id), {**person(account), 'case': 'GAME_INVITE', 'room_name': room.name})
    return Response({'success': SUCCESS[3], 'room_name': room.name}, status=200)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def accept_game_invite(request):
    room = GameRoom.objects.filter(name=field(request, 'room_name') or '', player2=request.user).first()
    if room and room.status == GameRoom.PLAYING:
        return Response({'success': SUCCESS[4]}, status=200)
    if not room or room.status != GameRoom.INVITED or timezone.now() - room.created_at > rooms.INVITE_LIFE:
        return Response({'error': 'This invitation is no longer valid.'}, status=400)
    publish(user_group(room.player1_id), {**person(request.user), 'case': 'GAME_READY', 'room_name': room.name})
    return Response({'success': SUCCESS[4]}, status=200)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def reject_game_invite(request):
    room = GameRoom.objects.filter(name=field(request, 'room_name') or '', player2=request.user).first()
    if room and rooms.cancel(room.name, GameRoom.INVITED):
        publish(f'r{room.name}', {'kind': 'rejected'})
        publish(user_group(room.player1_id), {**person(request.user), 'case': 'GAME_REJECTED'})
    return Response({'success': 'Game invite rejected successfully'}, status=200)
