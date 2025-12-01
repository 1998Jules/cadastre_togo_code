from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from shapely.geometry import mapping
from geoalchemy2.shape import to_shape
from app.database import Base, engine, get_db
from app.models import Parcelle
from app.schemas import ParcelleCreate, ParcelleOut, ParcelleCreateWithUser,DivisionAutomatiqueRequest
from app.crud import (
    create_parcelle,
    update_parcelle,
    delete_parcelle,
    fusion_parcelles,
    division_parcelle
)
from app.schemas import (
    ParcelleCreate,
    ParcelleCreateWithUser,
    ParcelleOut,
    FusionParcellesRequest,
    DivisionParcellesRequest
)

from fastapi.middleware.cors import CORSMiddleware

# -----------------------------
# Créer l'instance FastAPI
# -----------------------------
app = FastAPI(title="Gestion du plan cadastral")

# -----------------------------
# Configurer CORS
# -----------------------------
origins = [
    "http://localhost",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "http://localhost:8080",
    "http://localhost:8086",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # 🔹 autorise toutes les origines en développement
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -----------------------------
# Crée les tables si elles n'existent pas
# -----------------------------
Base.metadata.create_all(bind=engine)

# Pour l'autehntification
# --- imports utilitaires en haut du fichier ---
from passlib.context import CryptContext
import jwt
from datetime import datetime, timedelta
from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.models import User
# get_db est déjà défini dans app.database

# --- configuration JWT / crypt ---
SECRET_KEY = "CHANGE_ME_POUR_PROD_RENDS_FORT"   # change absolument en prod
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: timedelta | None = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def decode_access_token(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.PyJWTError:
        return None

# --- endpoints d'authentification ---
from pydantic import BaseModel

class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str

@app.post("/auth/register", response_model=dict)
def register(req: RegisterRequest, db: Session = Depends(get_db)):
    # vérifier si username ou email existent
    if db.query(User).filter((User.username == req.username) | (User.email == req.email)).first():
        raise HTTPException(status_code=400, detail="Utilisateur déjà existant")
    hashed = hash_password(req.password)
    user = User(username=req.username, email=req.email, hashed_password=hashed, is_active=True)
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"msg": "ok", "username": user.username}

@app.post("/auth/login", response_model=TokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Identifiants invalides")
    token = create_access_token({"sub": str(user.id), "username": user.username})
    return TokenResponse(access_token=token, username=user.username)

# --- dépendance pour récupérer l'utilisateur courant depuis le header Authorization ---
from fastapi import Header

def get_current_user(authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    """
    Extrait token du header Authorization: Bearer <token>
    Retourne l'instance User ou raise 401.
    """
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")
    parts = authorization.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(status_code=401, detail="Invalid Authorization header")
    token = parts[1]
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token payload")
    user = db.query(User).get(user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# Routes CRUD et Historisation
# -----------------------------
@app.post("/parcelles", response_model=ParcelleOut)
def api_create_parcelle(parcelle: ParcelleCreateWithUser, db: Session = Depends(get_db)):
    return create_parcelle(db, parcelle, parcelle.modifie_par)


@app.put("/parcelles/{parcelle_id}", response_model=ParcelleOut)
def api_update_parcelle(parcelle_id: int, parcelle: ParcelleCreate, modifie_par: str, db: Session = Depends(get_db)):
    updated = update_parcelle(db, parcelle_id, parcelle, modifie_par)
    if not updated:
        raise HTTPException(status_code=404, detail="Parcelle non trouvée")
    return updated

@app.delete("/parcelles/{parcelle_id}", response_model=ParcelleOut)
def api_delete_parcelle(parcelle_id: int, modifie_par: str, db: Session = Depends(get_db)):
    deleted = delete_parcelle(db, parcelle_id, modifie_par)
    if not deleted:
        raise HTTPException(status_code=404, detail="Parcelle non trouvée")
    return deleted

@app.post("/parcelles/fusion", response_model=ParcelleOut)
def api_fusion_parcelles_endpoint(req: FusionParcellesRequest, db: Session = Depends(get_db)):
    result = fusion_parcelles(db, req.parcelle_ids, req.new_nup, req.modifie_par)
    if not result:
        raise HTTPException(status_code=404, detail="Parcelles non trouvées")
    return result


@app.post("/parcelles/division", response_model=list[ParcelleOut])
def api_division_parcelle_endpoint(req: DivisionParcellesRequest, db: Session = Depends(get_db)):
    result = division_parcelle(db, req.parcelle_id, req.new_parcelles, req.modifie_par)
    if not result:
        raise HTTPException(status_code=404, detail="Parcelle non trouvée")
    return result


@app.get("/test")
def test():
    return {"message": "FastAPI fonctionne"}


@app.get("/parcelles/all", response_model=List[ParcelleOut])
def api_get_all_parcelles(db: Session = Depends(get_db)):
    parcelles = db.query(Parcelle).all()
    # Convertir les géométries en GeoJSON
    for p in parcelles:
        p.geom = mapping(to_shape(p.geom))
    return parcelles


# ⭐⭐⭐ AJOUTEZ CETTE NOUVELLE ROUTE ICI ⭐⭐⭐
@app.post("/parcelles/division-automatique", response_model=list[ParcelleOut])
def api_division_automatique(req: DivisionAutomatiqueRequest, db: Session = Depends(get_db)):
    from app.crud import division_parcelle_automatique
    result = division_parcelle_automatique(db, req.parcelle_id, req.modifie_par, req.division_line)
    if not result:
        raise HTTPException(status_code=404, detail="Parcelle non trouvée ou erreur de division")
    return result