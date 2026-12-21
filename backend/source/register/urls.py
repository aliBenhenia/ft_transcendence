from django.urls import path
from .views import register_account, intra_register

urlpatterns = [
    # REGISTER ACCOUNT URLS CONFIGURATIONS
    path('create-account/', register_account),
    path('intra-42/', intra_register),
]
