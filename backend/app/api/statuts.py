from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import StatutParcelle, StatutTitre, StatutDemande
from pydantic import BaseModel
from typing import List

class StatutResponse(BaseModel):
    code: str
    libelle: str
    description: str = None

router = APIRouter(prefix="/statuts", tags=["statuts"])

@router.get("/parcelles", response_model=List[StatutResponse])
def get_statuts_parcelles(db: Session = Depends(get_db)):
    return db.query(StatutParcelle).order_by(StatutParcelle.ordre).all()

@router.get("/titres", response_model=List[StatutResponse])
def get_statuts_titres(db: Session = Depends(get_db)):
    return db.query(StatutTitre).order_by(StatutTitre.libelle).all()

@router.get("/demandes", response_model=List[StatutResponse])
def get_statuts_demandes(db: Session = Depends(get_db)):
    return db.query(StatutDemande).order_by(StatutDemande.libelle).all()