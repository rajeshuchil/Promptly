from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# Fixed everywhere: the Drizzle column is vector(768).
EMBEDDING_DIMENSIONS = 768


class Settings(BaseSettings):
    # Reads retrieval-service/.env, then falls back to the Next.js app's
    # .env.local so DATABASE_URL / GEMINI_API_KEY need not be duplicated.
    # Real environment variables always win.
    model_config = SettingsConfigDict(
        env_file=(".env.local", "../.env.local", ".env"),
        extra="ignore",
    )

    database_url: str = Field(min_length=1)
    gemini_api_key: str = Field(min_length=1)
    retrieval_api_key: str = Field(min_length=16)

    embedding_model: str = "gemini-embedding-2"
    embedding_timeout_seconds: float = 20.0
    embedding_batch_size: int = 20
    embedding_max_retries: int = 2
    gemini_base_url: str = "https://generativelanguage.googleapis.com/v1beta"


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
