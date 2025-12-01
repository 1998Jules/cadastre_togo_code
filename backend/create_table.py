# create_tables.py
from app.database import engine
from app.models import Base

def create_all_tables():
    print("🔍 Création des tables...")
    try:
        Base.metadata.create_all(bind=engine)
        print("✅ Tables créées avec succès !")
        
        # Liste des tables créées
        from sqlalchemy import inspect
        inspector = inspect(engine)
        tables = inspector.get_table_names()
        print("📋 Tables disponibles :")
        for table in tables:
            print(f"   - {table}")
            
    except Exception as e:
        print(f"❌ Erreur : {e}")

if __name__ == "__main__":
    create_all_tables()