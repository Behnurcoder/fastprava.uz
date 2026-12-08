import time
import json
from django.utils.deprecation import MiddlewareMixin
from .models import SystemMonitoring

class MonitoringAndAuditMiddleware(MiddlewareMixin):
    def process_request(self, request):
        request.start_time = time.time()

    def process_response(self, request, response):
        if not hasattr(request, 'start_time'):
            return response

        duration_ms = (time.time() - request.start_time) * 1000.0

        # Only track /api/ endpoints to avoid cluttering static files
        if request.path.startswith('/api/'):
            try:
                client_ip = self.get_client_ip(request)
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

            # Auto Audit Log for Admin / SuperAdmin actions or state changes
            if request.method in ['POST', 'PUT', 'PATCH', 'DELETE'] and hasattr(request, 'user') and request.user.is_authenticated:
                # Do not log sensitive credentials
                if not any(k in request.path for k in ['token', 'login', 'password']):
                    try:
                        from apps.accounts.models import AuditLog
                        details = f"Method: {request.method}, Path: {request.path}, Status: {response.status_code}"
                        AuditLog.objects.create(
                            actor=request.user,
                            action=f"{request.method} {request.path}",
                            model_name=request.path.split('/')[2] if len(request.path.split('/')) > 2 else 'API',
                            details=details,
                            ip_address=self.get_client_ip(request)
                        )
                    except Exception:
                        pass

        return response

    def process_exception(self, request, exception):
        request.error_message = str(exception)
        return None

    def get_client_ip(self, request):
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0].strip()
        else:
            ip = request.META.get('REMOTE_ADDR')
        return ip
