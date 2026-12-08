from rest_framework import permissions
from .models import UserRole

class IsSuperAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and (request.user.role == UserRole.SUPERADMIN or request.user.is_superuser))

class IsAdminOrSuperAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and 
            request.user.is_authenticated and 
            (request.user.role in [UserRole.ADMIN, UserRole.SUPERADMIN] or request.user.is_superuser)
        )

class HasGranularPermission(permissions.BasePermission):
    """
    Checks specific permission on AdminPermission model.
    Superadmin always bypasses this check.
    """
    permission_field = None

    def has_permission(self, request, view):
        # This permission is combined with IsAuthenticated/IsAdminOrSuperAdmin
        # depending on the endpoint. Anonymous users are left for the other
        # permission class to decide; regular authenticated users do not need
        # admin-specific permissions.
        if not request.user or not request.user.is_authenticated:
            return True
        if request.user.role == UserRole.SUPERADMIN or request.user.is_superuser:
            return True
        if request.user.role != UserRole.ADMIN:
            return True

        action = getattr(view, 'action', None)
        if action is None:
            action = getattr(view, 'kwargs', {}).get('action')
        if action is None and getattr(request, 'resolver_match', None):
            action = request.resolver_match.kwargs.get('action')

        permission_map = getattr(view, 'required_permissions', {})
        perm_name = permission_map.get(action) or getattr(view, 'required_permission', self.permission_field)
        if not perm_name:
            return True

        admin_perm = getattr(request.user, 'admin_permissions', None)
        if not admin_perm:
            return False

        return getattr(admin_perm, perm_name, False)
