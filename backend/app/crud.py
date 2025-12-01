from datetime import datetime
from .models import HistoriqueParcelle, Parcelle
from sqlalchemy.orm import Session


def historiser_parcelle(db: Session, parcelle: Parcelle, type_modif: str, modifie_par: str,nup_mere: str = None):
    """Copie l'état courant d'une parcelle dans la table historique"""
    hist = HistoriqueParcelle(
        parcelle_id=parcelle.id,
        nup=parcelle.nup,
        nup_mere=nup_mere,  # 🔴 Ajouté
        nom_section=parcelle.nom_section,
        ilot_id=parcelle.ilot_id,
        parc_num=parcelle.parc_num,
        geom=parcelle.geom,
        type_modification=type_modif,
        modifie_par=modifie_par,
        date_modification=datetime.utcnow()
    )
    db.add(hist)
    db.commit()


def create_parcelle(db: Session, parcelle_data, modifie_par: str):
    """Création d'une parcelle avec historisation"""
    from geoalchemy2.shape import from_shape
    from shapely.geometry import shape

    geom = from_shape(shape(parcelle_data.geom), srid=4326)

    new_parcelle = Parcelle(
        nup=parcelle_data.nup,
        nom_section=parcelle_data.nom_section,
        ilot_id=parcelle_data.ilot_id,
        parc_num=parcelle_data.parc_num,
        geom=geom
    )
    db.add(new_parcelle)
    db.commit()
    db.refresh(new_parcelle)

    # Historisation automatique
    historiser_parcelle(db, new_parcelle, type_modif="creation", modifie_par=modifie_par)
    return new_parcelle


def update_parcelle(db: Session, parcelle_id: int, parcelle_data, modifie_par: str):
    """Modification d'une parcelle avec historisation"""
    parcelle = db.query(Parcelle).get(parcelle_id)
    if not parcelle:
        return None

    # Historiser l'état avant modification
    historiser_parcelle(db, parcelle, type_modif="modification", modifie_par=modifie_par)

    # Mise à jour
    from geoalchemy2.shape import from_shape
    from shapely.geometry import shape

    parcelle.nup = parcelle_data.nup
    parcelle.nom_section = parcelle_data.nom_section
    parcelle.ilot_id = parcelle_data.ilot_id
    parcelle.parc_num = parcelle_data.parc_num
    parcelle.geom = from_shape(shape(parcelle_data.geom), srid=4326)

    db.commit()
    db.refresh(parcelle)
    return parcelle


def delete_parcelle(db: Session, parcelle_id: int, modifie_par: str):
    """Suppression d'une parcelle avec historisation"""
    parcelle = db.query(Parcelle).get(parcelle_id)
    if not parcelle:
        return None

    # Historiser avant suppression
    historiser_parcelle(db, parcelle, type_modif="suppression", modifie_par=modifie_par)

    db.delete(parcelle)
    db.commit()
    return parcelle


def fusion_parcelles(db: Session, parcelle_ids: list, new_nup: str, modifie_par: str):
    """Fusion de plusieurs parcelles en une seule"""
    from geoalchemy2.shape import from_shape, to_shape
    from shapely.ops import unary_union

    parcelles = db.query(Parcelle).filter(Parcelle.id.in_(parcelle_ids)).all()
    if not parcelles:
        return None

    # 1️⃣ Extraire les géométries avant suppression
    geometries = [to_shape(p.geom) for p in parcelles]
    nups_meres = [p.nup for p in parcelles]

    # 2️⃣ Historiser + marquer pour suppression
    for p in parcelles:
        historiser_parcelle(db, p, type_modif="fusion", modifie_par=modifie_par)
        db.delete(p)

    # 3️⃣ Fusion des géométries
    geom_fusion = unary_union(geometries)

    # 4️⃣ Création de la nouvelle parcelle fusionnée
    new_parcelle = Parcelle(
        nup=new_nup,
        nom_section=parcelles[0].nom_section,
        ilot_id=parcelles[0].ilot_id,
        parc_num=parcelles[0].parc_num,
        geom=from_shape(geom_fusion, srid=4326)
    )
    db.add(new_parcelle)
    db.commit()
    db.refresh(new_parcelle)

    # 5️⃣ Historiser la création de la nouvelle parcelle
    historiser_parcelle(db, new_parcelle, type_modif="creation", modifie_par=modifie_par, nup_mere=",".join(nups_meres))
    
    return new_parcelle


def division_parcelle(db: Session, parcelle_id: int, new_parcelles_data: list, modifie_par: str,):
    """Division d'une parcelle en plusieurs nouvelles parcelles"""
    from geoalchemy2.shape import from_shape, to_shape
    from shapely.geometry import shape

    parcelle = db.query(Parcelle).get(parcelle_id)
    if not parcelle:
        return None
    nup_mere = parcelle.nup  # 🔴 récupérer le NUP de la parcelle mère

    # 1️⃣ Extraire la géométrie avant suppression (au cas où)
    _ = to_shape(parcelle.geom)

    # 2️⃣ Historiser + suppression
    historiser_parcelle(db, parcelle, type_modif="division", modifie_par=modifie_par,nup_mere=nup_mere)
    db.delete(parcelle)

    nouvelles = []
    for data in new_parcelles_data:
        geom = from_shape(shape(data.geom), srid=4326)
        new_parcelle = Parcelle(
            nup=data.nup,
            nom_section=data.nom_section,
            ilot_id=data.ilot_id,
            parc_num=data.parc_num,
            geom=geom
        )
        db.add(new_parcelle)
        db.commit()
        db.refresh(new_parcelle)

        # Historiser la création de chaque parcelle issue de la division
        historiser_parcelle(db, new_parcelle, type_modif="creation", modifie_par=modifie_par,nup_mere=nup_mere)
        nouvelles.append(new_parcelle)

    return nouvelles
def division_parcelle_automatique(db: Session, parcelle_id: int, modifie_par: str, division_line):
    """Division automatique d'une parcelle avec une ligne de division"""
    from geoalchemy2.shape import from_shape, to_shape
    from shapely.geometry import shape, LineString
    from shapely.ops import split

    parcelle = db.query(Parcelle).get(parcelle_id)
    if not parcelle:
        return None
    nup_mere = parcelle.nup

    # Convertir les géométries
    parcelle_geom = to_shape(parcelle.geom)
    division_line_geom = shape(division_line)

    # Vérifier que c'est une ligne
    if not isinstance(division_line_geom, LineString):
        raise ValueError("La géométrie de division doit être une LineString")

    # Diviser le polygone avec la ligne
    divided_geoms = split(parcelle_geom, division_line_geom)
    
    # Historiser la parcelle originale
    historiser_parcelle(db, parcelle, type_modif="division", modifie_par=modifie_par,nup_mere=nup_mere)

    # Trouver le prochain numéro disponible dans la section
    next_parcelle_num = trouver_prochain_numero_parcelle(db, parcelle.nup)
    
    nouvelles = []
    for i, geom in enumerate(divided_geoms.geoms):
        if geom.geom_type == 'Polygon' and not geom.is_empty:
            # Générer NUP selon la nomenclature officielle
            nouveau_nup = generer_nup_suivant(parcelle.nup, next_parcelle_num + i)
            
            new_parcelle = Parcelle(
                nup=nouveau_nup,
                nom_section=parcelle.nom_section,
                ilot_id=parcelle.ilot_id,
                parc_num=next_parcelle_num + i,  # Numéro de parcelle séquentiel
                geom=from_shape(geom, srid=4326)
            )
            db.add(new_parcelle)
            db.commit()
            db.refresh(new_parcelle)
            
            historiser_parcelle(db, new_parcelle, type_modif="creation", modifie_par=modifie_par,nup_mere=nup_mere)
            nouvelles.append(new_parcelle)

    # Supprimer la parcelle originale
    db.delete(parcelle)
    db.commit()

    return nouvelles


def trouver_prochain_numero_parcelle(db: Session, nup_mere: str) -> int:
    """Trouve le prochain numéro disponible dans la section"""
    # Extraire la section du NUP mère (ex: 11001AA1305 → AA)
    code_commune = nup_mere[:5]  # 11001
    section = nup_mere[5:7]      # AA
    
    # Trouver le numéro le plus élevé dans cette section
    parcelles_section = db.query(Parcelle).filter(
        Parcelle.nup.like(f"{code_commune}{section}%")
    ).all()
    
    max_num = 0
    for parcelle in parcelles_section:
        try:
            # Extraire les 4 derniers chiffres du NUP
            num = int(parcelle.nup[7:11])
            if num > max_num:
                max_num = num
        except (ValueError, IndexError):
            continue
    
    return max_num + 1


def generer_nup_suivant(nup_mere: str, numero: int) -> str:
    """Génère un NUP suivant la nomenclature à partir du NUP mère"""
    # Format: 5 chiffres (commune) + 2 lettres (section) + 4 chiffres (numéro parcelle)
    code_commune = nup_mere[:5]  # 11001
    section = nup_mere[5:7]      # AA
    numero_formatte = str(numero).zfill(4)  # 1310 → "1310"
    
    return f"{code_commune}{section}{numero_formatte}"