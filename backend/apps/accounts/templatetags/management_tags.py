from django import template

register = template.Library()


@register.filter
def permission_value(admin, field):
    permissions = getattr(admin, 'admin_permissions', None)
    return bool(permissions and getattr(permissions, field, False))
