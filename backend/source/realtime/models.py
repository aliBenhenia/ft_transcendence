from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone

PRESENCE_WINDOW = timedelta(seconds=75)


class Presence(models.Model):
    """One row per open notification socket. A user is online while a row is fresh."""
    connection = models.CharField(max_length=40, primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='presences')
    seen_at = models.DateTimeField(default=timezone.now, db_index=True)

    @classmethod
    def fresh(cls):
        return cls.objects.filter(seen_at__gt=timezone.now() - PRESENCE_WINDOW)


class Photo(models.Model):
    """Profile pictures live in the database: the hosting has no permanent disk."""
    name = models.CharField(max_length=60, primary_key=True)
    content_type = models.CharField(max_length=40)
    data = models.BinaryField()
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='photos')


class GameRoom(models.Model):
    INVITED, SEARCHING, PLAYING = 'invited', 'searching', 'playing'
    FINISHED, CANCELLED = 'finished', 'cancelled'

    name = models.CharField(max_length=20, primary_key=True)
    status = models.CharField(max_length=12, db_index=True)
    player1 = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='rooms_hosted')
    player2 = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, related_name='rooms_joined')
    level = models.IntegerField(default=0)
    seen1 = models.DateTimeField(null=True)
    seen2 = models.DateTimeField(null=True)
    host = models.CharField(max_length=40, default='', blank=True)
    state = models.JSONField(null=True)
    winner = models.IntegerField(null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)
