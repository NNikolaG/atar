# api/: Atar API (Laravel for Go)

Samo API, bez frontenda. Veb klijent je u `../web`, a mobilni u `../ios` i `../android`; svi rade preko ugovora `../contracts/openapi.yaml`. Slojevi, domeni i izvori podataka: `../docs/api-arhitektura.md`.

## Pokretanje (iz korena repoa, sve u Dockeru)

```
make up          # baza, S3, TiTiler
make migrate     # migracije iz database/migrations (SQL u sql/)
make api         # API na http://localhost:8000 (rute pod /v1, zdravlje na /up)
make api-test    # go test ./...
```

Na Mac ne instaliraš ni Go ni Laravel CLI. Komande okvira idu kroz kontejner, npr. `docker compose -f infra/compose.yaml --profile api run --rm api go run . route:list`.

## Pravila za ovaj folder

1. Šema baze se menja samo kroz SQL fajlove u `database/migrations/sql/`. Pravila i razlozi: `database/CLAUDE.md`. Pre rada na bazi pročitaj ga.
2. Rute su pod `/v1` (`APIPrefix` u `bootstrap/app.go`). Nova ruta prvo ide u `../contracts/openapi.yaml`.
3. Frontend iz šablona (Inertia, React, Vite) je uklonjen i ne vraća se.
4. API okvira se ne pogađa: dokumentacija instalirane verzije je u modulu `go.laravel.com` (`go list -m -f '{{.Dir}}/docs' go.laravel.com`), a uputstva su u `.agents/skills/`.

Konvencije okvira (raspored, handleri, testovi) su u `AGENTS.md`, na engleskom, onako kako ih okvir isporučuje.

@AGENTS.md
