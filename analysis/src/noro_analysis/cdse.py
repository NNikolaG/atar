"""Copernicus Data Space (Sentinel Hub): OAuth token i Statistical API preko čistog HTTP-a.

Isto kako će ga zvati API adapter (`sources/sentinelhub`), da prototip pokaže tačan zahtev.
Kvota: 10.000 zahteva i 10.000 PU mesečno, 300 u minuti; `pu_spent` broji potrošeno.
"""

from __future__ import annotations

import os
import time
from pathlib import Path

import requests
from dotenv import load_dotenv

TOKEN_URL = (
    "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token"
)
STATISTICS_URL = "https://sh.dataspace.copernicus.eu/statistics/v1"
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
ATTEMPTS = 5
TIMEOUT_S = 300


class Client:
    def __init__(self) -> None:
        load_dotenv(ENV_FILE)
        self._client_id = os.environ["CDSE_CLIENT_ID"]
        self._client_secret = os.environ["CDSE_CLIENT_SECRET"]
        self._session = requests.Session()
        self._token: str | None = None
        self._expires_at = 0.0
        self.pu_spent = 0.0

    def _authorization(self) -> str:
        if self._token is None or time.monotonic() > self._expires_at - 60:
            r = self._session.post(
                TOKEN_URL,
                data={
                    "grant_type": "client_credentials",
                    "client_id": self._client_id,
                    "client_secret": self._client_secret,
                },
                timeout=30,
            )
            r.raise_for_status()
            body = r.json()
            self._token = body["access_token"]
            self._expires_at = time.monotonic() + body["expires_in"]
        return f"Bearer {self._token}"

    def statistics(self, body: dict) -> dict:
        """Jedan Statistical API zahtev; ponavlja posle 429, 5xx, isteklog tokena i prekida veze."""
        for attempt in range(ATTEMPTS):
            try:
                r = self._session.post(
                    STATISTICS_URL,
                    json=body,
                    headers={"Authorization": self._authorization()},
                    timeout=TIMEOUT_S,
                )
            except (requests.ConnectionError, requests.Timeout):
                # Server ponekad zatvori vezu bez odgovora usred dugog preuzimanja.
                time.sleep(2**attempt)
                continue
            if r.status_code == 429:
                time.sleep(float(r.headers.get("Retry-After", 2**attempt)))
                continue
            if r.status_code >= 500:  # "Too many execution errors" i slično prođe samo od sebe
                time.sleep(2**attempt)
                continue
            if r.status_code == 401:
                self._token = None
                continue
            if r.status_code >= 400:
                raise RuntimeError(f"Statistical API {r.status_code}: {r.text[:500]}")
            self.pu_spent += float(r.headers.get("x-processingunits-spent", 0))
            return r.json()
        raise RuntimeError(f"Statistical API: odustajem posle {ATTEMPTS} pokušaja")
