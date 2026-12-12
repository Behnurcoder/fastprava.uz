from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    RegisterView, LoginView, CurrentUserView, ChangePasswordView,
    UserManagementViewSet, AdminManagementViewSet, AdminActionsView,
    AuditLogListView, SuperAdminDashboardStatsView, AdminDashboardStatsView,
    UserDashboardStatsView
)

router = DefaultRouter()
router.register(r'users', UserManagementViewSet, basename='user-management')
router.register(r'admins', AdminManagementViewSet, basename='admin-management')

urlpatterns = [
    # Auth
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('me/', CurrentUserView.as_view(), name='current_user'),
    path('change-password/', ChangePasswordView.as_view(), name='change_password'),
    
    # Dashboards
    path('dashboard/user-stats/', UserDashboardStatsView.as_view(), name='user_dashboard_stats'),
    path('dashboard/admin-stats/', AdminDashboardStatsView.as_view(), name='admin_dashboard_stats'),
    path('dashboard/superadmin-stats/', SuperAdminDashboardStatsView.as_view(), name='superadmin_dashboard_stats'),
    
    # User actions by Admin
    path('users/<oid:pk>/<str:action>/', AdminActionsView.as_view(), name='user_admin_actions'),
    
    # Audit log
    path('audit-logs/', AuditLogListView.as_view(), name='audit_logs'),
    
    # Router
    path('', include(router.urls)),
]
