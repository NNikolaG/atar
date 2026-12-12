# syntax=docker/dockerfile:1
# Produkcijski image API-ja: jedan statički binarni fajl (migracije i SQL su ugrađeni).
# Isti image pokreće server (podrazumevano), radnika (queue:work) i migracije (migrate --force).
# Gradi se za linux/arm64 i linux/amd64 bez emulacije: Go kompajlira za ciljnu arhitekturu.

FROM --platform=$BUILDPLATFORM golang:1.27.5-bookworm@sha256:d4287285014a0f2664e06158c254c19ac707abbdc2120e66cf6a5b6b6d29ed8f AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY . .
ARG TARGETOS TARGETARCH
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -trimpath -ldflags="-s -w" -o /out/app . \
 && mkdir -p /out/storage/logs /out/storage/app/public /out/storage/app/private /out/storage/framework/sessions

# distroless/static: CA sertifikati i vremenske zone, bez shell-a; radi kao korisnik nonroot (65532).
FROM gcr.io/distroless/static-debian12:nonroot@sha256:afa5c872c891853ca7fcf1f12c3edb23f7eeef36189728842dd51042ff57f7ab
WORKDIR /app
COPY --from=build /out/app /app/app
COPY --from=build --chown=nonroot:nonroot /out/storage /app/storage
ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    SERVER_HOST=0.0.0.0 \
    SERVER_PORT=8000
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=3 \
    CMD ["/app/app", "health", "--url=http://127.0.0.1:8000/up"]
ENTRYPOINT ["/app/app"]
