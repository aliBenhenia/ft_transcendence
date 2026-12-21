import re, secrets , string
from django.db import models, transaction
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.contrib.auth.models import BaseUserManager, AbstractBaseUser
from security.models import SECURITY
from account.models import STATICS
from server.settings import DEFAULT_PICTURE

# Letters of any alphabet, with spaces, hyphens and apostrophes inside (Jean-Luc, El Amrani, O'Brien).
NAME = re.compile(r"[^\W\d_]+(?:[ '’-][^\W\d_]+)*")

def generate_token(length=32):
    return ''.join(secrets.choice(string.ascii_letters + string.digits) for _ in range(length))

class RegisterException(Exception):
    pass

class RegisterManager(BaseUserManager):
    @transaction.atomic
    def create_user(self, requested, provider_id=None, photo_url=None):
        # Only our own 42 login passes provider_id: never read it from a visitor's data.
        if provider_id is None:
            self.ValidateRegister(requested)
        fields = {
            'SECURE' : SECURITY.objects.create(),
            'DETAILS' : STATICS.objects.create(),
            'provider_id' : provider_id,
            'photo_url' : photo_url or DEFAULT_PICTURE,
            'username': requested.get('username'),
            'password' :  requested.get('password'),
            'last_name': requested.get('last_name'),
            'first_name': requested.get('first_name'),
            'email': (requested.get('email') or '').strip().lower(),
            'token_notify' : generate_token(length=38),
            'token_chat' : generate_token(length=38),
        }
        user = self.model(**fields)
        user.set_password(fields['password'])
        user.save()
        return user

    @staticmethod
    def ValidateRegister(requested, validate=True, account=None):
        RegisterManager.ValidateName(requested.get('first_name', None), True, validate)
        RegisterManager.ValidateName(requested.get('last_name', None), False,  validate)
        RegisterManager.ValidateUsername(requested.get('username', None),  validate, account)
        RegisterManager.ValidateEmail(requested.get('email', None),  validate, account)
        RegisterManager.ValidatePassword(requested.get('password', None), requested.get('repassword', None),  validate)

    @staticmethod
    def ValidateName(name, state, to_validate):
        if not to_validate and not name:
            return 

        if state:
            if not name:
                raise RegisterException('14')
            if len(name) < 2 or len(name) > 29:
                raise RegisterException('15')
            if not NAME.fullmatch(name):
                raise RegisterException('16')
        else:
            if not name:
                raise RegisterException('17')
            if len(name) < 2 or len(name) > 29:
                raise RegisterException('18')
            if not NAME.fullmatch(name):
                raise RegisterException('19')

    @staticmethod
    def ValidateUsername(username, to_validate, account=None):
        if not to_validate and not username:
            return

        if not username:
            raise RegisterException('10')

        if len(username) < 3 or len(username) > 15:
            raise RegisterException('11')

        if not re.match(r'^[a-z0-9_-]+$', username):
            raise RegisterException('12')

        if not re.search(r'[a-z]', username):
            raise RegisterException('12')

        existing_user = Register.objects.filter(username=username).exclude(id=account and account.id).exists()
        if existing_user:
            raise RegisterException("13")

        reserved_usernames = {'admin', 'root', 'superuser'}
        if username in reserved_usernames:
            raise RegisterException("13")

    @staticmethod
    def ValidateEmail(email, to_validate, account=None):
        if not to_validate and not email:
            return 

        if not email:
            raise RegisterException("6")
        email = email.strip()
        if len(email) > 98:
            raise RegisterException("8")
        try:
            validate_email(email)
        except ValidationError:
            raise RegisterException("9")
        existing_email = Register.objects.filter(email__iexact=email).exclude(id=account and account.id).exists()
        if existing_email:
            raise RegisterException("7")

    @staticmethod
    def ValidatePassword(password, re_password, to_validate):
        if not to_validate and not password and not re_password:
            return

        if not password:
            raise RegisterException("1")
        if len(password) < 12:
            raise RegisterException("2")
        if len(password) > 98:
            raise RegisterException("3")
        if not re.search(r'[a-z]', password):
            raise RegisterException("22")
        if not re.search(r'[A-Z]', password):
            raise RegisterException("23")
        if not re.search(r'\d', password):
            raise RegisterException("24")
        if not re.search(r'[^A-Za-z0-9\s]', password):
            raise RegisterException("25")
        if not re_password:
            raise RegisterException("4")
        if re_password != password:
            raise RegisterException("5")

class Register(AbstractBaseUser):

    last_name = models.CharField(max_length=30)
    first_name = models.CharField(max_length=30)
    username = models.CharField(max_length=30, unique=True)
    email = models.EmailField(max_length=100, unique=True)
    password = models.CharField(max_length=128, null=True)
    photo_url = models.CharField(max_length=500, default=DEFAULT_PICTURE)
    picture = models.ImageField(upload_to='avatars/', default='avatars/unknown.jpeg', blank=True)
    
    SECURE = models.OneToOneField(SECURITY, on_delete=models.CASCADE, null=True)
    DETAILS = models.OneToOneField(STATICS, on_delete=models.CASCADE, null=True)
    
    token_chat = models.CharField(max_length=60, unique=True, blank=True)
    token_notify = models.CharField(max_length=60, unique=True, blank=True)
    token_game = models.CharField(max_length=60, blank=True, null=True,default='')
    
    ACCOUNT = models.CharField(max_length=20, default='NORMAL')
    USERNAME_FIELD = 'email'

    provider_id = models.BigIntegerField(null=True, unique=True)
    
    objects = RegisterManager()

    @property
    def is_online(self):
        from realtime.models import Presence
        return Presence.fresh().filter(user=self).exists()

    def __str__(self):
        return self.email
