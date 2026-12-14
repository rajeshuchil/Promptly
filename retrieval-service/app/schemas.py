from typing import Any, Optional

from pydantic import BaseModel, Field, field_validator


class CatalogEntry(BaseModel):
    entry_id: str = Field(min_length=1, max_length=200)
    name: str = Field(min_length=1, max_length=300)
    category: str = Field(min_length=1, max_length=50)
    content: str = Field(min_length=1, max_length=30_000)
    metadata: dict[str, Any] = Field(default_factory=dict)


class IngestRequest(BaseModel):
    entries: list[CatalogEntry] = Field(min_length=1, max_length=200)

    @field_validator("entries")
    @classmethod
    def unique_ids(cls, v: list[CatalogEntry]) -> list[CatalogEntry]:
        ids = [e.entry_id for e in v]
        if len(ids) != len(set(ids)):
            raise ValueError("duplicate entry_id in request")
        return v


class IngestResponse(BaseModel):
    received: int
    skipped: int  # unchanged hash, no embedding call
    upserted: int  # new or changed rows written
    embedding_calls: int  # HTTP calls made to the embedding API
    model: str
    dimensions: int


class RetrieveRequest(BaseModel):
    query: str = Field(min_length=1, max_length=4000)
    top_k: int = Field(default=5, ge=1, le=50)
    category: Optional[str] = None


class RetrieveResult(BaseModel):
    entry_id: str
    name: str
    category: str
    content: str
    metadata: dict[str, Any]
    similarity_score: float  # cosine similarity (1 - cosine distance)


class RetrieveResponse(BaseModel):
    query: str
    results: list[RetrieveResult]
