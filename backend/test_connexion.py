# test_connexion.py
from app.config import settings
from app.database import engine
import psycopg2

print("🔍 Test de connexion à PostgreSQL...")

# Test 1 : Connexion directe avec psycopg2
try:
    conn = psycopg2.connect(
        host=settings.DB_HOST,
        database="postgres",  # Base par défaut pour tester
        user=settings.DB_USER,
        password=settings.DB_PASSWORD,
        port=settings.DB_PORT
    )
    print("✅ Connexion PostgreSQL réussie !")
    conn.close()
except Exception as e:
    print(f"❌ Erreur de connexion: {e}")

# Test 2 : Connexion via SQLAlchemy
try:
    with engine.connect() as conn:
        print("✅ Connexion SQLAlchemy réussie !")
except Exception as e:
    print(f"❌ Erreur SQLAlchemy: {e}")