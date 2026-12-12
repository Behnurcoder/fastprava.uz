"""MongoDB (Atlas) helpers shared by the whole project.

Primary keys are MongoDB ObjectIds (24 hex characters), not integers. This
module keeps that detail in one place: URL converter, singleton lookup,
database ping and the Django REST framework glue that turns ObjectIds into
plain strings in JSON.
"""

from bson import ObjectId
from bson.errors import InvalidId
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import connection
from rest_framework import serializers
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.renderers import JSONRenderer
from rest_framework.utils.encoders import JSONEncoder


def is_object_id(value) -> bool:
    if isinstance(value, ObjectId):
        return True
    try:
        ObjectId(str(value))
    except (InvalidId, TypeError):
        return False
    return True


class ObjectIdConverter:
    """``<oid:pk>`` path converter: matches only valid ObjectIds."""

    regex = '[0-9a-fA-F]{24}'

    def to_python(self, value):
        return value

    def to_url(self, value):
        return str(value)


def get_singleton(model):
    """Return the single settings row of ``model``, creating it when missing.

    SQL databases used ``pk=1`` for these rows; MongoDB has no integer ids,
    so the oldest row is the singleton.
    """
    obj = model.objects.order_by('pk').first()
    if obj is None:
        obj = model.objects.create()
    return obj


def first_singleton(model):
    """Like :func:`get_singleton` but never creates a row."""
    return model.objects.order_by('pk').first()


def today_bounds():
    """(start, end) of today in the project time zone, as aware datetimes.

    MongoDB cannot apply ``__date`` lookups in a non-UTC time zone, so "today"
    filters use ``field__gte=start, field__lt=end`` instead.
    """
    from datetime import datetime, time, timedelta

    from django.utils import timezone

    local_today = timezone.localdate()
    start = timezone.make_aware(datetime.combine(local_today, time.min))
    return start, start + timedelta(days=1)


def ping_database():
    """Round-trip to MongoDB; raises on failure."""
    connection.ensure_connection()
    connection.connection.admin.command('ping')


class ObjectIdJSONEncoder(JSONEncoder):
    def default(self, obj):
        if isinstance(obj, ObjectId):
            return str(obj)
        return super().default(obj)


class MongoJSONRenderer(JSONRenderer):
    encoder_class = ObjectIdJSONEncoder


class ObjectIdSerializerField(serializers.CharField):
    def to_representation(self, value):
        return str(value)


def exception_handler(exc, context):
    """DRF exception handler: invalid ObjectIds become 400 instead of 500."""
    # Imported here: rest_framework.views reads REST_FRAMEWORK settings, which
    # point back at this module.
    from rest_framework.views import exception_handler as drf_exception_handler

    if isinstance(exc, DjangoValidationError):
        exc = DRFValidationError(detail=exc.messages)
    return drf_exception_handler(exc, context)


def patch_rest_framework():
    """Serialize ObjectId model fields as strings in every ModelSerializer."""
    from django_mongodb_backend.fields import ObjectIdAutoField, ObjectIdField

    mapping = serializers.ModelSerializer.serializer_field_mapping
    mapping[ObjectIdAutoField] = ObjectIdSerializerField
    mapping[ObjectIdField] = ObjectIdSerializerField
