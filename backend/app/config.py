# app/config.py
class Settings:
    # Configuration PostgreSQL directe
    DB_HOST = "localhost"    # → Votre propre machine
    DB_PORT = "5432"         # → Port par défaut de PostgreSQL
    DB_NAME = "plan"         # → Nom de la base à créer
    DB_USER = "postgres"     # → Votre nom d'utilisateur PostgreSQL
    DB_PASSWORD = "1234"     # → Votre mot de passe PostgreSQL
    
    DATABASE_URL = f"postgresql+psycopg2://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"

# ⚠️ CETTE LIGNE EST ESSENTIELLE !
settings = Settings()