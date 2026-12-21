from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from pingpong.models import Game
from django.db.models import Q
from pingpong.serializers import GameSerializer
from rest_framework.response import Response

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def match_history(request):
    try:
        user_id = int(request.query_params.get('user_id', ''))
    except ValueError:
        return Response({'error': '"user_id" param is required'}, status=400)
    games = Game.objects.filter(Q(winner_id=user_id) | Q(loser_id=user_id)) \
        .select_related('winner', 'loser').order_by('-end_time')[:50]
    return Response(GameSerializer(games, many=True).data)
