import ipaddress


def get_client_ip(request):
    """Return the client's IP address, or None when it is not a valid IP.

    Behind the hosting proxy REMOTE_ADDR is the proxy itself, so the first
    X-Forwarded-For entry is preferred. The value is validated because
    GenericIPAddressField is stored as ``inet`` in PostgreSQL, which rejects
    anything that is not a real IP address (SQLite accepted any text).
    """
    candidates = []
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR', '')
    if forwarded:
        candidates.append(forwarded.split(',')[0].strip())
    candidates.append((request.META.get('REMOTE_ADDR') or '').strip())

    for candidate in candidates:
        try:
            return str(ipaddress.ip_address(candidate))
        except ValueError:
            continue
    return None
