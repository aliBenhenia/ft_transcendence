from rest_framework.throttling import AnonRateThrottle


class AuthThrottle(AnonRateThrottle):
    scope = 'auth'


def AccountLookup(account):
    from register.models import Register
    found = Register.objects.filter(username=account).first() if isinstance(account, str) else None
    return found, found is not None
