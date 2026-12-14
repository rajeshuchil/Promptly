import secrets

from fastapi import Header

from .config import get_settings
from .errors import ServiceError


def require_internal_key(x_internal_api_key: str | None = Header(default=None)) -> None:
    """Shared-secret check for service-to-service calls (constant-time compare)."""
    expected = get_settings().retrieval_api_key
    if not x_internal_api_key or not secrets.compare_digest(
        x_internal_api_key.encode(), expected.encode()
    ):
        raise ServiceError(401, "unauthorized", "Missing or invalid X-Internal-API-Key")
