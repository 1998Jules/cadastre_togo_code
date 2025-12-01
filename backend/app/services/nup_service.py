# app/services/nup_service.py
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models import Parcelle
import re

class NUPService:  # ← Cette ligne doit être présente
    @staticmethod
    def generer_nup(db: Session, commune_code: str, section: str, prefixe: str) -> str:
        """Génère un NUP unique selon les règles cadastrales"""
        # Validation des formats
        if not re.match(r'^\d{4}$', commune_code):
            raise ValueError("Code commune invalide : 4 chiffres requis")
        if not re.match(r'^[A-Z]{3}$', section.upper()):
            raise ValueError("Section invalide : 3 lettres majuscules requis")
        if not re.match(r'^\d{1}$', prefixe):
            raise ValueError("Préfixe invalide : 1 chiffre requis")
        
        # Trouver le dernier numéro utilisé
        dernier_numero = db.query(func.max(Parcelle.numero)).filter(
            Parcelle.commune_code == commune_code,
            Parcelle.section == section.upper(),
            Parcelle.prefixe == prefixe
        ).scalar()
        
        # Incrémenter ou commencer à 1
        nouveau_numero = int(dernier_numero) + 1 if dernier_numero else 1
        
        # Formater le NUP complet
        return f"{commune_code}{section.upper()}{prefixe}{nouveau_numero:04d}"

    @staticmethod
    def verifier_nup_existe(db: Session, nup: str) -> bool:
        """Vérifie si un NUP existe déjà"""
        return db.query(Parcelle).filter(Parcelle.nup == nup).count() > 0