# api/: Atar API (Laravel for Go)

Samo API, bez frontenda. Veb klijent je u `../web`, a mobilni u `../ios` i `../android`; svi rade preko ugovora `../contracts/openapi.yaml`. Slojevi, domeni i izvori podataka: `../docs/api-arhitektura.md`.

## Pokretanje (iz korena repoa, sve u Dockeru)

```
make up          # baza, S3, TiTiler
make migrate     # migracije iz database/migrations (SQL u sql/)
make api         # API na http://localhost:8000 i radnik reda (rute pod /v1; /v1/health proverava i bazu, /up samo proces)
make api-test    # go test ./...
make api-image   # produkcijski image (Dockerfile) za arm64 i amd64
make release     # produkcijski image lokalno: http://localhost:8090 i radnik
```

Na Mac ne instaliraš ni Go ni Laravel CLI. Komande okvira idu kroz kontejner, npr. `docker compose -f infra/compose.yaml --profile api run --rm api go run . route:list`.

## Pravila za ovaj folder

1. Šema baze se menja samo kroz SQL fajlove u `database/migrations/sql/`. Pravila i razlozi: `database/CLAUDE.md`. Pre rada na bazi pročitaj ga.
2. Rute su pod `/v1` (`APIPrefix` u `bootstrap/app.go`). Nova ruta prvo ide u `../contracts/openapi.yaml`.
3. Frontend iz šablona (Inertia, React, Vite) je uklonjen i ne vraća se.
4. Prijava je naša, ne okvirova (`identity/`, odluka `../docs/odluke/0009-prijava.md`): `auth.Attempt`, `Login` i `Logout` rade samo uz sesije. Zaštićene rute idu kroz `authenticate` u `routes/`, a korisnika daje `r.User[models.User]()`, sesiju `identity.CurrentSession(r)`.
5. Greške su RFC 9457 `problem+json` (`platform/problem`), poruke validacije su na srpskom: svako pravilo dobija `.Message(...)`.
6. API okvira se ne pogađa: dokumentacija instalirane verzije je u modulu `go.laravel.com` (`go list -m -f '{{.Dir}}/docs' go.laravel.com`), a uputstva su u `.agents/skills/`.

Konvencije okvira (raspored, handleri, testovi) su u `AGENTS.md`, na engleskom, onako kako ih okvir isporučuje.

@AGENTS.md
