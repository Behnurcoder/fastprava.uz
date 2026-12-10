from django.test import RequestFactory, TestCase

from apps.accounts.models import AuditLog, User, UserRole

from .models import SystemMonitoring
from .utils import get_client_ip


class GetClientIpTests(TestCase):
    def setUp(self):
        self.factory = RequestFactory()

    def test_prefers_first_forwarded_address(self):
        request = self.factory.get('/', HTTP_X_FORWARDED_FOR='203.0.113.7, 10.0.0.1')
        self.assertEqual(get_client_ip(request), '203.0.113.7')

    def test_invalid_forwarded_value_falls_back_to_remote_addr(self):
        request = self.factory.get('/', HTTP_X_FORWARDED_FOR='unknown', REMOTE_ADDR='198.51.100.4')
        self.assertEqual(get_client_ip(request), '198.51.100.4')

    def test_returns_none_when_nothing_is_valid(self):
        request = self.factory.get('/', REMOTE_ADDR='')
        self.assertIsNone(get_client_ip(request))


class MonitoringMiddlewareTests(TestCase):
    def test_long_path_and_bad_ip_are_still_logged(self):
        user = User.objects.create_user('mon_admin', password='secret123', role=UserRole.SUPERADMIN)
        self.client.force_login(user)
        long_path = '/api/system/' + 'x' * 150 + '/'

        self.client.post(long_path, HTTP_X_FORWARDED_FOR='not-an-ip')

        self.assertTrue(SystemMonitoring.objects.filter(endpoint=long_path[:250]).exists())
        log = AuditLog.objects.get(actor=user)
        self.assertEqual(len(log.action), 100)
