"""Gemini embeddings (gemini-embedding-2, 768 dims) over the REST API.

gemini-embedding-2 does not support `task_type`; instead the task is given as
a prefix inside the text. Documents and queries MUST use these exact formats:
  document: "title: {name} | text: {content}"
  query:    "task: search result | query: {query}"
Output is auto-normalized by the API for non-default dimensions.
"""
import time

import httpx

from .config import EMBEDDING_DIMENSIONS, Settings
from .errors import ServiceError


def format_document(name: str, content: str) -> str:
    return f"title: {name or 'none'} | text: {content}"


def format_query(query: str) -> str:
    return f"task: search result | query: {query}"


class Embedder:
    def __init__(self, settings: Settings):
        self.s = settings
        self.model = settings.embedding_model
        self.client = httpx.Client(timeout=settings.embedding_timeout_seconds)
        self.calls = 0  # number of HTTP calls made (observability / idempotency check)

    def close(self) -> None:
        self.client.close()

    def _post(self, method: str, body: dict) -> dict:
        url = f"{self.s.gemini_base_url}/models/{self.model}:{method}"
        headers = {"x-goog-api-key": self.s.gemini_api_key, "Content-Type": "application/json"}
        last: ServiceError | None = None
        for attempt in range(self.s.embedding_max_retries + 1):
            if attempt:
                time.sleep(min(2**attempt, 8))
            self.calls += 1
            try:
                r = self.client.post(url, json=body, headers=headers)
            except httpx.TimeoutException:
                last = ServiceError(504, "embedding_timeout", "Embedding provider timed out")
                continue
            except httpx.HTTPError as e:
                last = ServiceError(502, "embedding_unreachable", f"Embedding provider unreachable: {type(e).__name__}")
                continue

            if r.status_code == 200:
                return r.json()

            detail = ""
            try:
                detail = r.json().get("error", {}).get("message", "")
            except Exception:
                pass
            if r.status_code == 429:
                last = ServiceError(429, "embedding_rate_limited", "Embedding provider rate limit exceeded", retry_after=10)
                continue
            if r.status_code >= 500:
                last = ServiceError(502, "embedding_provider_error", f"Embedding provider error ({r.status_code})")
                continue
            if r.status_code in (401, 403):
                # Our misconfiguration, not the caller's; do not leak key details.
                raise ServiceError(502, "embedding_auth_failed", "Embedding provider rejected the API key")
            raise ServiceError(502, "embedding_request_rejected", f"Embedding provider rejected request ({r.status_code}): {detail[:300]}")
        assert last is not None
        raise last

    @staticmethod
    def _vector(obj: dict) -> list[float]:
        values = obj.get("values")
        if not isinstance(values, list) or len(values) != EMBEDDING_DIMENSIONS:
            got = len(values) if isinstance(values, list) else "none"
            raise ServiceError(502, "embedding_bad_dimensions", f"Expected {EMBEDDING_DIMENSIONS}-dim embedding, got {got}")
        return values

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        """Embed already-formatted texts, one vector per text, in order."""
        out: list[list[float]] = []
        for i in range(0, len(texts), self.s.embedding_batch_size):
            chunk = texts[i : i + self.s.embedding_batch_size]
            body = {
                "requests": [
                    {
                        "model": f"models/{self.model}",
                        "content": {"parts": [{"text": t}]},
                        "outputDimensionality": EMBEDDING_DIMENSIONS,
                    }
                    for t in chunk
                ]
            }
            data = self._post("batchEmbedContents", body)
            embs = data.get("embeddings")
            if not isinstance(embs, list) or len(embs) != len(chunk):
                raise ServiceError(502, "embedding_bad_response", "Embedding provider returned an unexpected response")
            out.extend(self._vector(e) for e in embs)
        return out

    def embed_documents(self, items: list[tuple[str, str]]) -> list[list[float]]:
        return self.embed_texts([format_document(n, c) for n, c in items])

    def embed_query(self, query: str) -> list[float]:
        return self.embed_texts([format_query(query)])[0]


def to_pgvector(vec: list[float]) -> str:
    return "[" + ",".join(repr(float(x)) for x in vec) + "]"
