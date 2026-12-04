from pydantic import BaseModel, Field
from typing import Optional 

class StoreResponse(BaseModel):
    id:str
    storeName: str
    storeLocation: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None   
    
class StoreCreate(BaseModel):
    storeName: str = Field(..., min_length=1)
    storeLocation: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None