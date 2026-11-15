from django.urls import path

from .views import LoginView, RegisterView, ConfirmEmailView, PasswordResetConfirmView, PasswordResetRequestView

urlpatterns = [
    path("auth/login/", LoginView.as_view()),
    path("auth/register/", RegisterView.as_view()),
    path("auth/confirm/<str:token>/", ConfirmEmailView.as_view()),
    path("auth/password-reset/", PasswordResetRequestView.as_view()),
    path("auth/password-reset/confirm/", PasswordResetConfirmView.as_view()),
]