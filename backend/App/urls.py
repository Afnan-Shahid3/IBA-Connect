from django.urls import path

from .views import (
    LoginView, RegisterView, ConfirmEmailView, PasswordResetConfirmView,
    PasswordResetRequestView, ProfileView, ContactLinksView, PostingListView, CompanyListView,
    PostingDetailView, ClosePostingView, PublicUserView,
    ApplyView, MyApplicationListView, ApplicationDetailView, MyPostingListView,
    ManageApplicationListView, ApplicationStatusView, ReviewCreateView,
    CompanyDetailView, MyReviewListView, ReviewDetailView,
    WorkHistoryView, WorkExperienceDetailView,
)

urlpatterns = [
    path("profile/", ProfileView.as_view()),
    path("profile/contact/", ContactLinksView.as_view()),
    path("profile/work/", WorkHistoryView.as_view()),  # IC-36
    path("profile/work/<str:pk>/", WorkExperienceDetailView.as_view()),
    path("alumni-profile/me/", ContactLinksView.as_view()),  # path from the API document
    path("postings/", PostingListView.as_view()),
    path("postings/mine/", MyPostingListView.as_view()),
    path("companies/", CompanyListView.as_view()),
    path("companies/<str:pk>/", CompanyDetailView.as_view()),
    path("reviews/", ReviewCreateView.as_view()),
    path("reviews/mine/", MyReviewListView.as_view()),
    path("reviews/<str:pk>/", ReviewDetailView.as_view()),
    path("postings/<str:pk>/", PostingDetailView.as_view()),
    path("postings/<str:pk>/apply/", ApplyView.as_view()),
    path("postings/<str:pk>/close/", ClosePostingView.as_view()),
    path("applications/", MyApplicationListView.as_view()),
    # mine/ and manage/ must stay above applications/<str:pk>/
    path("applications/mine/", MyApplicationListView.as_view()),
    path("applications/manage/", ManageApplicationListView.as_view()),
    path("applications/<str:pk>/status/", ApplicationStatusView.as_view()),
    path("applications/<str:pk>/", ApplicationDetailView.as_view()),
    path("users/<str:pk>/", PublicUserView.as_view()),
    path("auth/login/", LoginView.as_view()),
    path("auth/register/", RegisterView.as_view()),
    path("auth/confirm/<str:token>/", ConfirmEmailView.as_view()),
    path("auth/password-reset/", PasswordResetRequestView.as_view()),
    path("auth/password-reset/confirm/", PasswordResetConfirmView.as_view()),


]