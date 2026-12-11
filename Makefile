COMPOSE = docker compose -f infra/compose.yaml --env-file $(if $(wildcard infra/.env),infra/.env,infra/.env.example)

.PHONY: help up down logs migrate migrate-new psql web web-install web-build

help:            ## Spisak komandi
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

up:              ## Podigni bazu, S3 i TiTiler
	$(COMPOSE) up -d --build --wait postgres s3 titiler

down:            ## Zaustavi sve servise
	$(COMPOSE) down

logs:            ## Prati logove
	$(COMPOSE) logs -f

migrate:         ## Primeni db/migrations
	$(COMPOSE) run --rm migrate --wait up

migrate-new:     ## Nova migracija: make migrate-new name=create_parcels
	$(COMPOSE) run --rm migrate new $(name)

psql:            ## Konzola baze
	$(COMPOSE) exec postgres psql -U atar -d atar

web-install:     ## Instaliraj zavisnosti veb aplikacije
	cd web && npm ci

web:             ## Angular dev server (http://localhost:4200)
	cd web && npm start

web-build:       ## Produkcijski build veb aplikacije
	cd web && npm run build
