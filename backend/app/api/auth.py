import logging

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from firebase_admin import auth

router = APIRouter(prefix="/auth", tags=["Authentication"])

security = HTTPBearer()
logger = logging.getLogger(__name__)


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """
    Verify the firebase ID token sent by the frontend.
    """
    token = credentials.credentials

    try:
        return auth.verify_id_token(token, clock_skew_seconds=30)

    # Signing certificate failure is a server connection error
    except auth.CertificateFetchError:
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable: unable to fetch signing certificates",
        ) from None

    except Exception as e:
        # Verification errors do not contain the raw token; never log credentials.
        logger.warning("Firebase token verification failed (%s): %s", type(e).__name__, e)
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired authentication token",
        )


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):

    return {"uid": current_user.get("uid"), "email": current_user.get("email")}


optional_security = HTTPBearer(auto_error=False)


def get_optional_id_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(optional_security),
) -> str | None:
    if credentials is None:
        return None
    try:
        get_current_user(credentials)
    except HTTPException as error:
        if error.status_code == 401:
            return None
        raise
    return credentials.credentials
