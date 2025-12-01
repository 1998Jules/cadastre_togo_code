from sqlalchemy import Column, String, Integer, DateTime,Boolean
from geoalchemy2 import Geometry
from .database import Base
from datetime import datetime
from fastapi_users.db import SQLAlchemyBaseUserTableUUID
import uuid


class Parcelle(Base):
    __tablename__ = "parcelles"

    id = Column(Integer, primary_key=True, index=True)
    nup = Column(String(20), unique=True, index=True, nullable=False)
    nom_section = Column(String(50), nullable=True)
    ilot_id = Column(Integer, nullable=True)
    parc_num = Column(Integer, nullable=True)
    geom = Column(Geometry("POLYGON", srid=4326))


class HistoriqueParcelle(Base):
    __tablename__ = "historique_parcelles"

    id = Column(Integer, primary_key=True, index=True)
    parcelle_id = Column(Integer)
    nup = Column(String(20))
    nup_mere = Column(String(200)) 
    nom_section = Column(String(50))
    ilot_id = Column(Integer)
    parc_num = Column(Integer)
    geom = Column(Geometry("POLYGON", srid=4326))
    type_modification = Column(String(20))  # creation, modification, fusion, division, suppression
    modifie_par = Column(String(100))
    date_modification = Column(DateTime, default=datetime.utcnow)


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    is_superuser = Column(Boolean, default=False)
