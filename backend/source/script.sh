#!/bin/sh
set -e
cd /server
python manage.py migrate --noinput
exec uvicorn server.asgi:application --host 0.0.0.0 --port 8001 --proxy-headers --forwarded-allow-ips "*"
