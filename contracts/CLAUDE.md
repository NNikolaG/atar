# contracts/: ugovor API-ja

`openapi.yaml` (OpenAPI 3.1) je jedini izvor istine za API. Iz njega se generišu klijenti za `web/`, `ios/` i `android/`, a `api/` mora da mu odgovara (test u fazi 1).

## Komande

```
npx @redocly/cli lint openapi.yaml
```

## Pravila

1. Izmena ugovora ide pre koda, u istom commitu ili PR-u kao izmena API-ja i klijenata.
2. Putanje: množina, `kebab-case`, resurs po `public_id`: `/parcels/{parcelId}/alerts`.
3. Polja u JSON-u: `snake_case`. `operationId`: `camelCase` glagol + resurs (`listParcels`, `createParcel`).
4. Svaka operacija ima tag domena iz `docs/arhitektura.md` i `default` odgovor `Problem` (RFC 9457).
5. Liste: kursor (`cursor`, `limit`) i `PageMeta`, nikad `offset`.
6. Geometrija samo kao GeoJSON (`MultiPolygon`), WGS84.
7. Vreme: RFC 3339 u UTC (`format: date-time`).
8. Bez breaking izmena u `/v1` kad ga koriste objavljene mobilne aplikacije: polje se dodaje, ne briše i ne menja tip.
