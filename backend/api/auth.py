import hashlib
import time
from typing import Mapping, Optional
import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from backend.config import settings
from backend.core.logging import get_logger

logger = get_logger("hive.auth")
security = HTTPBearer(auto_error=False)

# In-memory cache for Supabase JWKS with TTL so rotated signing keys refresh automatically
_jwks_cache = None
_jwks_cached_at: float = 0.0
_JWKS_TTL_SECONDS = 6 * 60 * 60  # 6 hours


def get_client_ip(headers: Mapping[str, str], client_host: Optional[str]) -> str:
    """Extracts the real client IP behind reverse proxies (e.g. HF Spaces / Cloudflare)."""
    lowered = {k.lower(): v for k, v in headers.items()}
    cf_ip = lowered.get("cf-connecting-ip", "").strip()
    if cf_ip:
        return cf_ip

    forwarded_for = lowered.get("x-forwarded-for", "").strip()
    if forwarded_for:
        first_ip = forwarded_for.split(",")[0].strip()
        if first_ip:
            return first_ip

    real_ip = lowered.get("x-real-ip", "").strip()
    if real_ip:
        return real_ip

    return client_host or "unknown"


def hash_ip(client_ip: str) -> str:
    """Returns a stable SHA-256 hash for an IP address."""
    return hashlib.sha256(client_ip.encode("utf-8")).hexdigest()


def resolve_owner_id(user_id: str, client_ip: str) -> str:
    """Maps guest users to an IP-scoped owner ID while keeping authenticated UUIDs intact."""
    if user_id == "guest_user":
        return f"guest:{hash_ip(client_ip)}"
    return user_id


def get_jwks(supabase_url: str, force_refresh: bool = False):
    global _jwks_cache, _jwks_cached_at
    now = time.monotonic()
    is_expired = (now - _jwks_cached_at) > _JWKS_TTL_SECONDS

    if force_refresh or _jwks_cache is None or is_expired:
        try:
            url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
            resp = httpx.get(url, timeout=5.0)
            resp.raise_for_status()
            _jwks_cache = resp.json()
            _jwks_cached_at = now
        except Exception as e:
            raise ValueError(f"Failed to fetch JWKS from Supabase: {e}")
    return _jwks_cache


def _find_jwk_by_kid(jwks: dict, kid: str):
    for key in jwks.get("keys", []):
        if key.get("kid") == kid:
            return key
    return None


def verify_token(token: str) -> str:
    """
    Decodes and verifies a JWT token (symmetric or asymmetric) and returns the 'sub' user ID.
    Raises ValueError on verification failure.
    """
    if token == "guest_token":
        return "guest_user"

    if not settings.SUPABASE_URL and not settings.SUPABASE_JWT_SECRET:
        return "local_dev_user"

    payload = None

    # 1. Try Asymmetric Key Verification using JWKS if SUPABASE_URL is provided
    if settings.SUPABASE_URL:
        try:
            unverified_header = jwt.get_unverified_header(token)
            kid = unverified_header.get("kid")
            if not kid:
                raise ValueError("Token header is missing 'kid'")

            jwks = get_jwks(settings.SUPABASE_URL)
            jwk = _find_jwk_by_kid(jwks, kid)
            if not jwk:
                # Refresh JWKS once in case Supabase rotated signing keys
                jwks = get_jwks(settings.SUPABASE_URL, force_refresh=True)
                jwk = _find_jwk_by_kid(jwks, kid)

            if not jwk:
                raise ValueError(f"Key with ID {kid} not found in JWKS")

            payload = jwt.decode(
                token,
                jwk,
                algorithms=["ES256", "RS256"],
                options={"verify_aud": False},
            )
        except Exception as e:
            if not settings.SUPABASE_JWT_SECRET:
                raise ValueError(f"Asymmetric token verification failed: {e}")

    # 2. Fall back to Symmetric Key Verification using JWT Secret
    if payload is None and settings.SUPABASE_JWT_SECRET:
        try:
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
        except JWTError as e:
            raise ValueError(f"Symmetric token verification failed: {e}")

    if payload is None:
        raise ValueError("Token verification failed (no valid keys found/configured)")

    user_id = payload.get("sub")
    if not user_id:
        raise ValueError("Token payload is missing user ID (sub)")

    return user_id


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> str:
    """
    Decodes the Supabase JWT token and extracts the user UUID ('sub' claim).
    Supports asymmetric ECC P-256 keys by fetching JWKS from SUPABASE_URL,
    and falls back to symmetric HS256 verification using SUPABASE_JWT_SECRET.
    Falls back to 'local_dev_user' if neither is configured.
    """
    if not settings.SUPABASE_URL and not settings.SUPABASE_JWT_SECRET:
        return "local_dev_user"

    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Header",
        )

    try:
        return verify_token(credentials.credentials)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired token: {str(e)}",
        )
