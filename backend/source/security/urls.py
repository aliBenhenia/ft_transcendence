from django.urls import path

from .access import verify_2FA
from .password import request_password_reset, reset_password

urlpatterns = [
    path('verification/check/', verify_2FA),
    path('request-password-reset/', request_password_reset, name='request_password_reset'),
    path('reset-password/', reset_password),
]
