from django.db import models
from django.db.models import F
from datetime import timedelta
from django.utils import timezone
import secrets


CODE_MINUTES = 10
MAX_ATTEMPTS = 5

class SECURITY(models.Model):

    # VERIFY 2FA #
    activate = models.BooleanField(default=False)
    code_2fa = models.IntegerField(default=0)
    status = models.CharField(default='pending', max_length=10)
    code_sent_at = models.DateTimeField(null=True)
    attempts = models.IntegerField(default=0)


    def activate_2FA(self, status):
        self.activate = status
        self.save(update_fields=['activate'])

    def new_code(self):
        self.code_2fa = secrets.randbelow(900000) + 100000
        self.code_sent_at = timezone.now()
        self.attempts = 0
        self.status = 'pending'
        self.save()
        return self.code_2fa

    def check_code(self, code):
        """A code works once, for ten minutes, and allows five attempts."""
        # Counted in the database first, so parallel guesses can't slip through.
        allowed = SECURITY.objects.filter(
            id=self.id, status='pending', attempts__lt=MAX_ATTEMPTS,
            code_sent_at__gt=timezone.now() - timedelta(minutes=CODE_MINUTES),
        ).update(attempts=F('attempts') + 1)
        if not allowed:
            return False
        return bool(SECURITY.objects.filter(id=self.id, status='pending', code_2fa=code).exclude(code_2fa=0)
                    .update(status='used', code_2fa=0))
