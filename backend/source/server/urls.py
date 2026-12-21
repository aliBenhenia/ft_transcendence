from django.urls import include, path

from realtime.photos import avatar
from realtime.views import features, health

urlpatterns = [
    path('api/health/', health),
    path('api/features/', features),
    path('api/register/', include('register.urls')),
    path('api/login/', include('login.urls')),
    path('api/secure/', include('security.urls')),
    path('api/account/', include('account.urls')),
    path('api/friends/', include('friends.urls')),
    path('api/chat/', include('chat.urls')),
    path('api/pingpong/', include('pingpong.urls')),
    path('api/notification/', include('notification.urls')),
    path('media/avatars/<str:name>', avatar),
]
