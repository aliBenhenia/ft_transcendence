import logging

from django.core.mail import send_mail

from server.settings import EMAIL_HOST_USER

log = logging.getLogger('email')


def send_email(recipient, subject, message):
    try:
        send_mail(str(subject), str(message), EMAIL_HOST_USER or None, [recipient])
        return True
    except Exception as error:
        log.error('email not sent: %s', type(error).__name__)
        return False
