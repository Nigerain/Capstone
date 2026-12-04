from fastapi import APIRouter, Query, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.auth import get_current_user, security
from app.schemas.store import StoreResponse, StoreCreate
from app.service.dataconnect import (
    search_stores,
    create_store,
    get_nearby_stores,
    DataConnectError,
)

router = APIRouter(prefix="/stores", tags=["Stores"])


@router.get("/search", response_model=list[StoreResponse])
def search_stores_endpoint(
    q: str = Query(..., min_length=1),
    current_user: dict = Depends(get_current_user),
    credentials: HTTPAuthorizationCredentials = Depends(security),
):
    try:
        return search_stores(pattern=q, id_token=credentials.credentials)

    except Exception as e:
        print(f"Data Connect error:  {type(e).__name__}: {e}")
        raise HTTPException(
            status_code=502, detail="Unable to retrieve stores from Data Connect"
        )


@router.get("/nearby", response_model=list[StoreResponse])
def nearby_stores_endpoint(
    min_latitude: float = Query(..., ge=-90, le=90),
    max_latitude: float = Query(..., ge=-90, le=90),
    min_longitude: float = Query(..., ge=-180, le=180),
    max_longitude: float = Query(..., ge=-180, le=180),
    current_user: dict = Depends(get_current_user),
    credentials: HTTPAuthorizationCredentials = Depends(security),
):
    if min_latitude > max_latitude or min_longitude > max_longitude:
        raise HTTPException(status_code=400, detail="Invalid boundaries")

    try:
        return get_nearby_stores(
            min_latitude=min_latitude,
            max_latitude=max_latitude,
            min_longitude=min_longitude,
            max_longitude=max_longitude,
            id_token=credentials.credentials,
        )
    except Exception as e:
        print(f"Data Connect error: {type(e).__name__}: {e}")
        raise HTTPException(status_code=502, detail="Unable to retrieve nearby stores")


@router.post("", status_code=status.HTTP_201_CREATED)
def create_store_endpoint(
    store: StoreCreate,
    current_user: dict = Depends(get_current_user),
    credentials: HTTPAuthorizationCredentials = Depends(security),
):
    try:
        return create_store(
            store_name=store.storeName,
            store_location=store.storeLocation,
            latitude=store.latitude,
            longitude=store.longitude,
            id_token=credentials.credentials,
        )

    except Exception as e:
        print(f"Data Connect error: {type(e).__name__}: {e}")
        raise HTTPException(
            status_code=502, detail="Unable to create store in Data Connect"
        )
