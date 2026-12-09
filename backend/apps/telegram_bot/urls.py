from django.urls import path

from .views import (
    SiteNotificationListView,
    TelegramBotAdminsView,
    TelegramBroadcastView,
    TelegramButtonStyleView,
    TelegramChannelsView,
    TelegramEmojiView,
    TelegramHealthView,
    TelegramMaintenanceView,
    TelegramSiteAdminsView,
    TelegramStatusView,
    TelegramSupportThreadDetailView,
    TelegramSupportThreadsView,
    TelegramTokenView,
)

urlpatterns = [
    path('notifications/', SiteNotificationListView.as_view(), name='site-notifications'),
    path('health/', TelegramHealthView.as_view(), name='telegram-health'),
    path('token/', TelegramTokenView.as_view(), name='telegram-token'),
    path('status/', TelegramStatusView.as_view(), name='telegram-status'),
    path('maintenance/', TelegramMaintenanceView.as_view(), name='telegram-maintenance'),
    path('broadcast/', TelegramBroadcastView.as_view(), name='telegram-broadcast'),
    path('support/threads/', TelegramSupportThreadsView.as_view(), name='telegram-threads'),
    path('support/threads/<int:thread_id>/', TelegramSupportThreadDetailView.as_view(), name='telegram-thread'),
    path('admins/bot/', TelegramBotAdminsView.as_view(), name='telegram-bot-admins'),
    path('admins/site/', TelegramSiteAdminsView.as_view(), name='telegram-site-admins'),
    path('channels/', TelegramChannelsView.as_view(), name='telegram-channels'),
    path('emoji/', TelegramEmojiView.as_view(), name='telegram-emoji'),
    path('button-style/', TelegramButtonStyleView.as_view(), name='telegram-button-style'),
]
