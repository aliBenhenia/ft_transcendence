from django.db.models import Q

from friends.models import FRIENDS


def account_status(account, client):
    return FRIENDS.objects.filter(
        Q(account=account, friends=client) | Q(account=client, friends=account)).exists()


def person(user):
    return {
        'sender': user.username,
        'picture': user.photo_url,
        'full-name': f'{user.first_name} {user.last_name}',
    }
