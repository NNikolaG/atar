# 0007: RustFS kao lokalni S3

Datum: 11. 12. 2026.

**Kontekst:** MinIO više ne objavljuje Docker image zajednice. Treba S3-kompatibilno skladište za COG snimke, lokalno i na serveru.

**Odluka:** RustFS 1.0 (Apache 2.0, S3-kompatibilan, image za arm64 i amd64). Kod koristi samo standardni S3 API, pa se skladište može zameniti (Garage, Hetzner Object Storage, Cloudflare R2) promenom promenljivih okruženja.

**Posledice:** Nema koda vezanog za RustFS; samo `S3_ENDPOINT`, ključevi i ime bucketa.
