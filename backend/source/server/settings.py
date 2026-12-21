import hashlib
import hmac
import os
from datetime import timedelta
from pathlib import Path
from urllib.parse import quote, unquote, urlparse

import environ

BASE_DIR = Path(__file__).resolve().parent.parent
environ.Env.read_env(BASE_DIR.parent.parent / '.env')


def env(*names, default=''):
    """First of the names that is set to something."""
    for name in names:
        value = os.environ.get(name, '').strip()
        if value:
            return value
    return default


HOSTED = bool(env('VERCEL'))
DEBUG = env('DEBUG').lower() in ('1', 'true') and not HOSTED

# DATABASE

DATABASE_URL = env('DATABASE_URL') or 'postgresql://{}:{}@{}:{}/{}'.format(
    quote(env('POSTGRES_USER', default='postgres'), safe=''), quote(env('POSTGRES_PASSWORD'), safe=''),
    env('POSTGRES_HOST', default='postgres'), env('POSTGRES_PORT', default='5432'),
    env('POSTGRES_DB', default='postgres'))
# Listening for live events needs a connection without a pooler in between.
DATABASE_URL_DIRECT = env('DATABASE_URL_UNPOOLED', default=DATABASE_URL)

_db = urlparse(DATABASE_URL)
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': unquote(_db.path.lstrip('/')),
        'USER': unquote(_db.username or ''),
        'PASSWORD': unquote(_db.password or ''),
        'HOST': _db.hostname,
        'PORT': str(_db.port or 5432),
        'CONN_MAX_AGE': 0,
        'DISABLE_SERVER_SIDE_CURSORS': True,
        'OPTIONS': {'connect_timeout': 10, **({'sslmode': 'require'} if 'sslmode=' in (_db.query or '') else {})},
    }
}

# Without a SECRET_KEY of its own the site derives one from the database password,
# which is just as secret and the same on every instance.
SECRET_KEY = env('SECRET_KEY') or hmac.new(
    DATABASE_URL.encode(), b'ft_transcendence secret key', hashlib.sha256).hexdigest()

# ADDRESSES

_site = env('VERCEL_PROJECT_PRODUCTION_URL') if env('VERCEL_ENV') == 'production' else env('VERCEL_BRANCH_URL', 'VERCEL_URL')
FRONT_END_URL = (env('FRONT_END_URL') or (f'https://{_site}' if _site else 'http://localhost:3000')).rstrip('/')
DEFAULT_PICTURE = '/avatars/default.svg'

ALLOWED_HOSTS = ['*']   # the hosting only passes on requests for its own addresses
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
ROOT_URLCONF = 'server.urls'
ASGI_APPLICATION = 'server.asgi.application'

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

INSTALLED_APPS = [
    'realtime',
    'chat',
    'login',
    'account',
    'friends',
    'security',
    'register',
    'pingpong',
    'notification',

    'channels',
    'corsheaders',
    'rest_framework',
    'rest_framework_simplejwt',

    'django.contrib.auth',
    'django.contrib.contenttypes',
]

AUTH_USER_MODEL = 'register.Register'

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

CORS_ALLOWED_ORIGINS = [FRONT_END_URL]

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': ['rest_framework_simplejwt.authentication.JWTAuthentication'],
    'DEFAULT_RENDERER_CLASSES': ['rest_framework.renderers.JSONRenderer'],
    'DEFAULT_THROTTLE_RATES': {'auth': env('AUTH_RATE', default='30/min')},
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(days=7),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=30),
}

# 42 LOGIN (optional)

OAUTH_CLIENT_ID = env('OAUTH_CLIENT_ID', 'UID')
OAUTH_CLIENT_SECRET = env('OAUTH_CLIENT_SECRET', 'SECRET')
OAUTH_REDIRECT_URI = env('OAUTH_REDIRECT_URI', 'REDIRECT_URI', default=f'{FRONT_END_URL}/oauth')
OAUTH_ENABLED = bool(OAUTH_CLIENT_ID and OAUTH_CLIENT_SECRET)

# EMAIL (optional): password reset and two-factor codes need it

EMAIL_HOST = env('EMAIL_HOST', default='smtp.gmail.com')
EMAIL_PORT = 587
EMAIL_USE_TLS = True
EMAIL_TIMEOUT = 15
EMAIL_HOST_USER = env('EMAIL_HOST_USER')
EMAIL_HOST_PASSWORD = env('EMAIL_HOST_PASSWORD')
EMAIL_ENABLED = bool(EMAIL_HOST_USER and EMAIL_HOST_PASSWORD)
if env('EMAIL_FILE_PATH') and not HOSTED:   # local tests: mails become files
    EMAIL_BACKEND = 'django.core.mail.backends.filebased.EmailBackend'
    EMAIL_FILE_PATH = env('EMAIL_FILE_PATH')
    EMAIL_ENABLED = True

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {'console': {'class': 'logging.StreamHandler'}},
    'root': {'handlers': ['console'], 'level': 'WARNING'},
}
