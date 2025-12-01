# app/api/parcelles.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, validator  # ← Ajoutez 'validator' ici
from typing import List, Optional
from app.database import get_db
from app.models import Parcelle
from app.services.nup_service import NUPService

router = APIRouter(prefix="/parcelles", tags=["parcelles"])

# Schémas de requête/réponse
class ParcelleBase(BaseModel):
    commune_code: str
    section: str
    prefixe: str
    surface: float

class ParcelleCreate(ParcelleBase):
    # ↓ AJOUTEZ LA VALIDATION ICI ↓
    @validator('commune_code')
    def validate_commune_code(cls, v):
        if not v.isdigit() or len(v) != 4:
            raise ValueError('Le code commune doit contenir 4 chiffres')
        return v
    
    @validator('section')
    def validate_section(cls, v):
        if len(v) > 3:
            raise ValueError('La section ne peut pas dépasser 3 caractères')
        return v.upper()
    
    @validator('prefixe')
    def validate_prefixe(cls, v):
        if not v.isdigit() or len(v) != 1:
            raise ValueError('Le préfixe doit être un chiffre (0-9)')
        return v
    # ↑ FIN DE LA VALIDATION ↑

class ParcelleResponse(ParcelleBase):
    id: int
    nup: str
    statut_code: Optional[str] = None
    has_titre: bool = False
    en_cours_immatriculation: bool = False
    
    class Config:
        from_attributes = True

# ... [le reste du code reste inchangé] ...

# Endpoints
@router.get("/", response_model=List[ParcelleResponse])
def get_parcelles(db: Session = Depends(get_db)):
    """Récupère toutes les parcelles"""
    return db.query(Parcelle).all()

@router.get("/{nup}", response_model=ParcelleResponse)
def get_parcelle(nup: str, db: Session = Depends(get_db)):
    """Récupère une parcelle par son NUP"""
    parcelle = db.query(Parcelle).filter(Parcelle.nup == nup).first()
    if not parcelle:
        raise HTTPException(status_code=404, detail="Parcelle non trouvée")
    return parcelle

@router.post("/", response_model=ParcelleResponse)
def create_parcelle(parcelle: ParcelleCreate, db: Session = Depends(get_db)):
    """Crée une nouvelle parcelle avec NUP auto-généré"""
    try:
        # Générer le NUP
        nup = NUPService.generer_nup(
            db, 
            parcelle.commune_code, 
            parcelle.section, 
            parcelle.prefixe
        )
        
        # Vérifier que le NUP n'existe pas déjà
        if NUPService.verifier_nup_existe(db, nup):
            raise HTTPException(status_code=400, detail="NUP déjà existant")
        
        # Créer la parcelle
        nouvelle_parcelle = Parcelle(
            nup=nup,
            commune_code=parcelle.commune_code,
            section=parcelle.section.upper(),
            prefixe=parcelle.prefixe,
            numero=nup[8:12],  # Les 4 derniers chiffres du NUP
            surface=parcelle.surface,
            statut_code="EN_CREATION"
        )
        
        db.add(nouvelle_parcelle)
        db.commit()
        db.refresh(nouvelle_parcelle)
        
        return nouvelle_parcelle
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/verifier-nup/{nup}")
def verifier_nup(nup: str, db: Session = Depends(get_db)):
    """Vérifie si un NUP existe déjà"""
    existe = NUPService.verifier_nup_existe(db, nup)
    return {"nup": nup, "existe": existe}