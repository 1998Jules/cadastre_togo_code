from pydantic import BaseModel
from typing import Optional
from shapely.geometry import mapping
from geojson_pydantic.geometries import Geometry
from fastapi_users import schemas
import uuid

class ParcelleCreate(BaseModel):
    nup: str
    nom_section: Optional[str]
    ilot_id: Optional[int]
    parc_num: Optional[int]
    geom: dict  # GeoJSON format {"type":"Polygon","coordinates":[...]}

class ParcelleOut(ParcelleCreate):
    id: int

    class Config:
        from_attributes = True   # 👈 au lieu de orm_mode


from pydantic import BaseModel

class ParcelleCreateWithUser(ParcelleCreate):
    modifie_par: str

# Pour la fusion
class FusionParcellesRequest(BaseModel):
    parcelle_ids: list[int]
    new_nup: str
    modifie_par: str

# Pour la division
class DivisionParcellesRequest(BaseModel):
    parcelle_id: int
    new_parcelles: list[ParcelleCreate]
    modifie_par: str

# ... vos schémas existants ...

# ⭐⭐⭐ AJOUTEZ CE NOUVEAU SCHÉMA ICI ⭐⭐⭐
class DivisionAutomatiqueRequest(BaseModel):
    parcelle_id: int
    modifie_par: str
    division_line: Geometry

#Creation utilisateur

class UserRead(schemas.BaseUser[uuid.UUID]):
    username: str
    email: str

class UserCreate(schemas.BaseUserCreate):
    username: str
    email: str
    password: str

class UserUpdate(schemas.BaseUserUpdate):
    username: Optional[str] = None
    email: Optional[str] = None
