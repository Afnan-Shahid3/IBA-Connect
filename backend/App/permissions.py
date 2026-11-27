"""Role-based access control (IC-12).

How to use on a view:

    from rest_framework.permissions import IsAuthenticated
    from .permissions import IsVerified, IsAlumniOrReadOnly, IsOwnerOrReadOnly

    class PostingViewSet(ModelViewSet):
        permission_classes = [IsAuthenticated, IsVerified, IsAlumniOrReadOnly, IsOwnerOrReadOnly]
        owner_field = "posted_by"   # the field on the model that points to the User

Results:
    no token or a bad token          -> 401
    logged in student, POST/PUT/...  -> 403
    logged in alumni                 -> allowed
"""

from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import User


def _is_logged_in(request):
    return bool(request.user and request.user.is_authenticated)


class IsVerified(BasePermission):
    """User has confirmed their IBA email.

    The login endpoint already blocks unconfirmed users, but the default
    SimpleJWT token endpoint does not, so this closes that gap.
    """

    message = "Confirm your IBA email before using this feature."

    def has_permission(self, request, view):
        return _is_logged_in(request) and request.user.is_verified


class IsAlumni(BasePermission):
    """Only alumni can use this view at all."""

    message = "Only alumni can do this."

    def has_permission(self, request, view):
        return _is_logged_in(request) and request.user.role == User.Role.ALUMNI


class IsAlumniOrReadOnly(BasePermission):
    """Everyone logged in can read. Only alumni can create, edit or delete."""

    message = "Only alumni can create or change postings."

    def has_permission(self, request, view):
        if not _is_logged_in(request):
            return False
        if request.method in SAFE_METHODS:
            return True
        return request.user.role == User.Role.ALUMNI


class IsOwnerOrReadOnly(BasePermission):
    """Only the user who created an object can change it.

    Set `owner_field` on the view if the field is not called `posted_by`.
    """

    message = "You can only change your own items."

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        owner_field = getattr(view, "owner_field", "posted_by")
        return getattr(obj, f"{owner_field}_id", None) == request.user.pk
