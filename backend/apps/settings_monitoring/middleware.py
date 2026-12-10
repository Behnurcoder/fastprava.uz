import os
import random
import time
from datetime import timedelta

from django.utils import timezone
from django.middleware.gzip import GZipMiddleware
from django.utils.deprecation import MiddlewareMixin

from .models import SystemMonitoring
from .utils import get_client_ip

# Request metrics are only shown for the last 24 hours; older rows are pruned
# now and then so the table (one row per API call) does not grow forever.
MONITORING_RETENTION_DAYS = int(os.getenv('MONITORING_RETENTION_DAYS', '14'))
PRUNE_PROBABILITY = 0.005


def prune_old_monitoring_rows():
    cutoff = timezone.now() - timedelta(days=MONITORING_RETENTION_DAYS)
    SystemMonitoring.objects.filter(timestamp__lt=cutoff).delete()

class MonitoringAndAuditMiddleware(MiddlewareMixin):
    def process_request(self, request):
        request.start_time = time.time()

    def process_response(self, request, response):
        if not hasattr(request, 'start_time'):
            return response

        duration_ms = (time.time() - request.start_time) * 1000.0

        # Only track /api/ endpoints to avoid cluttering static files
        if request.path.startswith('/api/'):
            client_ip = get_client_ip(request)
            try:
                SystemMonitoring.objects.create(
                    response_time_ms=round(duration_ms, 2),
                    endpoint=request.path[:250],
                    method=request.method,
                    status_code=response.status_code,
                    error_message=getattr(request, 'error_message', None),
                    client_ip=client_ip
                )
            except Exception:
                pass

            if random.random() < PRUNE_PROBABILITY:
                try:
                    prune_old_monitoring_rows()
                except Exception:
                    pass

            # Auto Audit Log for Admin / SuperAdmin actions or state changes
            if request.method in ['POST', 'PUT', 'PATCH', 'DELETE'] and hasattr(request, 'user') and request.user.is_authenticated:
                # Do not log sensitive credentials
                if not any(k in request.path for k in ['token', 'login', 'password']):
                    try:
                        from apps.accounts.models import AuditLog
                        details = f"Method: {request.method}, Path: {request.path}, Status: {response.status_code}"
                        AuditLog.objects.create(
                            actor=request.user,
                            # PostgreSQL enforces max_length (SQLite did not).
                            action=f"{request.method} {request.path}"[:100],
                            model_name=(request.path.split('/')[2] if len(request.path.split('/')) > 2 else 'API')[:100],
                            details=details,
                            ip_address=client_ip
                        )
                    except Exception:
                        pass

        return response

    def process_exception(self, request, exception):
        request.error_message = str(exception)
        return None


class TextGZipMiddleware(GZipMiddleware):
    """GZip only text-like responses (HTML, JSON, JS, CSS, SVG).

    Media, images and the APK are already compressed; gzipping them again only
    costs CPU and removes Content-Length from downloads.
    """

    COMPRESSIBLE_PREFIXES = (
        'text/',
        'application/json',
        'application/javascript',
        'application/manifest+json',
        'image/svg+xml',
    )

    def process_response(self, request, response):
        content_type = response.get('Content-Type', '').lower()
        if not content_type.startswith(self.COMPRESSIBLE_PREFIXES):
            return response
        return super().process_response(request, response)
