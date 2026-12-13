from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Application, User, AlumniProfile, Company, Posting, Review, WorkExperience


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    ordering = ("email",)
    list_display = ("email", "full_name", "role", "is_verified", "is_staff")
    search_fields = ("email", "full_name")
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Profile", {"fields": ("full_name", "role", "graduation_year", "is_verified")}),
        ("Permissions", {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
    )
    add_fieldsets = (
        (None, {
            "classes": ("wide",),
            "fields": ("email", "full_name", "role", "password1", "password2"),
        }),
    )

admin.site.register(AlumniProfile)


@admin.register(WorkExperience)
class WorkExperienceAdmin(admin.ModelAdmin):
    list_display = ("profile", "company", "role", "is_current")
    list_filter = ("is_current",)
    search_fields = ("profile__user__email", "company__name")

@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ("name", "industry")
    search_fields = ("name",)


@admin.register(Posting)
class PostingAdmin(admin.ModelAdmin):
    list_display = ("title", "company", "type", "role_type", "status", "created_at")
    list_filter = ("type", "role_type", "status")
    search_fields = ("title", "company__name")


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ("applicant", "posting", "status", "created_at", "status_updated_at")
    list_filter = ("status", "posting__type")
    search_fields = ("applicant__email", "posting__title")

@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    # The reviewer is visible to admins only, for moderation (NFR4)
    list_display = ("company", "reviewer", "culture_rating", "learning_rating",
                    "compensation_rating", "created_at")
    search_fields = ("company__name", "reviewer__email")