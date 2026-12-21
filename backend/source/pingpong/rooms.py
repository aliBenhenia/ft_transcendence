"""Game rooms in the database: invitations, matchmaking and results."""
import secrets
from datetime import timedelta

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from account.models import STATICS
from realtime.models import GameRoom
from . import engine
from .models import Game

FRESH = timedelta(seconds=7)
INVITE_LIFE = timedelta(seconds=30)
STALE_GAME = timedelta(seconds=40)


def new_name():
    return secrets.token_hex(8)


def active_game(user):
    return GameRoom.objects.filter(
        Q(player1=user) | Q(player2=user), status=GameRoom.PLAYING,
        updated_at__gt=timezone.now() - STALE_GAME).first()


def number_of(room, user):
    return 1 if room.player1_id == user.id else 2 if room.player2_id == user.id else None


def _start(room):
    room.status = GameRoom.PLAYING
    room.state = engine.new_state()
    room.updated_at = timezone.now()


def attend(name, user):
    """The user is in the room. Returns (room, started_now)."""
    with transaction.atomic():
        room = GameRoom.objects.select_for_update().filter(name=name).first()
        number = room and number_of(room, user)
        if not number:
            return None, False
        now = timezone.now()
        setattr(room, f'seen{number}', now)
        started = False
        if room.status == GameRoom.INVITED:
            other = room.seen2 if number == 1 else room.seen1
            if other and now - other < FRESH:
                _start(room)
                started = True
            elif now - room.created_at > INVITE_LIFE:
                room.status = GameRoom.CANCELLED
        room.save()
        return room, started


def cancel(name, *statuses):
    return GameRoom.objects.filter(name=name, status__in=statuses).update(
        status=GameRoom.CANCELLED, updated_at=timezone.now())


def tidy():
    now = timezone.now()
    GameRoom.objects.filter(status__in=[GameRoom.CANCELLED, GameRoom.FINISHED, GameRoom.INVITED, GameRoom.SEARCHING],
                            created_at__lt=now - timedelta(hours=1), updated_at__lt=now - timedelta(hours=1)).delete()
    GameRoom.objects.filter(status=GameRoom.PLAYING, updated_at__lt=now - timedelta(minutes=10)).update(
        status=GameRoom.CANCELLED)


def enter_queue(user):
    tidy()
    GameRoom.objects.filter(player1=user, status=GameRoom.SEARCHING).delete()
    now = timezone.now()
    return GameRoom.objects.create(name=new_name(), status=GameRoom.SEARCHING, player1=user,
                                   level=user.DETAILS.level, seen1=now)


def seek(name, user, level_range):
    """Join the closest waiting player, else keep waiting.

    Only rooms older than ours are joined, so two players who arrive together
    never join each other's room at the same time.
    Returns (room, joined_now); room is None when our place in the queue is gone.
    """
    with transaction.atomic():
        mine = GameRoom.objects.select_for_update().filter(name=name).first()
        if not mine or mine.status != GameRoom.SEARCHING:
            return mine, False
        now = timezone.now()
        mine.seen1 = now
        mine.save(update_fields=['seen1'])
        waiting = GameRoom.objects.select_for_update(skip_locked=True).filter(
            status=GameRoom.SEARCHING, seen1__gt=now - FRESH,
        ).filter(Q(created_at__lt=mine.created_at) | Q(created_at=mine.created_at, name__lt=mine.name)).exclude(player1=user)
        if level_range is not None:
            waiting = waiting.filter(level__range=(mine.level - level_range, mine.level + level_range))
        candidates = sorted(waiting[:50], key=lambda r: (abs(r.level - mine.level), r.created_at))
        if not candidates:
            return mine, False
        room = candidates[0]
        room.player2 = user
        room.seen2 = now
        _start(room)
        room.save()
        mine.delete()
        return room, True


def take_host(name, connection):
    room = GameRoom.objects.filter(name=name, status=GameRoom.PLAYING).first()
    if room:
        room.host = connection
        room.updated_at = timezone.now()
        room.save(update_fields=['host', 'updated_at'])
    return room


def save_state(name, connection, state):
    """Only the current host may save, so a replaced connection can't undo points."""
    return GameRoom.objects.filter(name=name, host=connection, status=GameRoom.PLAYING).update(
        state=state, updated_at=timezone.now())


def experience(own, other, won):
    if own == other:
        return 25
    if won:
        return 50 if own < other else 10
    return 10 if own < other else 50


def finish(name, winner, score):
    """Record the result once. Returns the room, or None if there is no such game."""
    with transaction.atomic():
        room = GameRoom.objects.select_for_update().filter(name=name).first()
        if not room or room.status != GameRoom.PLAYING:
            return room if room and room.status == GameRoom.FINISHED else None
        room.status = GameRoom.FINISHED
        room.winner = winner
        room.state = {**(room.state or {}), 'score': list(score)}
        room.updated_at = timezone.now()
        room.save()
        players = {1: room.player1, 2: room.player2}
        champion, loser = players[winner], players[3 - winner]
        Game.objects.create(winner=champion, loser=loser,
                            winner_score=score[winner - 1], loser_score=score[2 - winner])
        stats = {s.id: s for s in STATICS.objects.select_for_update().filter(
            id__in=[champion.DETAILS_id, loser.DETAILS_id]).order_by('id')}
        up, down = stats[champion.DETAILS_id], stats[loser.DETAILS_id]
        gain, loss = experience(up.level, down.level, True), experience(down.level, up.level, False)
        up.win += 1
        up.last_match = 'win'
        up.xp_total += gain
        down.loss += 1
        down.last_match = 'loss'
        down.xp_total = max(0, down.xp_total - loss)
        for s in (up, down):
            s.total_match += 1
            s.save()
        return room
