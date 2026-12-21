from django.db import models


def level_floor(level):
    """Experience needed to reach a level: 0, 100, 300, 600, 1000, 1500, ..."""
    return 50 * level * (level + 1)


class STATICS(models.Model):

    win = models.IntegerField(default=0)
    loss = models.IntegerField(default=0)
    total_match = models.IntegerField(default=0)
    last_match = models.CharField(max_length=10, default="-")
    xp_total = models.IntegerField(default=0)
    level = models.IntegerField(default=0)
    level_progress_percentage = models.IntegerField(default=0)

    def save(self, *args, **kwargs):
        self.xp_total = max(0, self.xp_total)
        level = 0
        while self.xp_total >= level_floor(level + 1):
            level += 1
        floor = level_floor(level)
        self.level = level
        self.level_progress_percentage = int((self.xp_total - floor) * 100 / (level_floor(level + 1) - floor))
        super().save(*args, **kwargs)
