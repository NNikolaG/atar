# PostgreSQL 18 + PostGIS + pg_cron + pgmq.
# Zvanični postgis/postgis image postoji samo za amd64, a Mac i Oracle Ampere su arm64,
# pa se polazi od višearhitekturnog postgres image-a i paketa iz PGDG repoa.
FROM postgres:18-bookworm

ARG PGMQ_VERSION=1.13.2

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      postgresql-18-postgis-3 \
      postgresql-18-postgis-3-scripts \
      postgresql-18-cron \
 && rm -rf /var/lib/apt/lists/*

# pgmq nije u PGDG repou; čist je SQL, pa se instaliraju samo control i SQL fajl iz izdanja.
ADD https://raw.githubusercontent.com/pgmq/pgmq/v${PGMQ_VERSION}/pgmq-extension/pgmq.control \
    /usr/share/postgresql/18/extension/pgmq.control
ADD https://raw.githubusercontent.com/pgmq/pgmq/v${PGMQ_VERSION}/pgmq-extension/sql/pgmq.sql \
    /usr/share/postgresql/18/extension/pgmq--${PGMQ_VERSION}.sql
RUN chmod 644 /usr/share/postgresql/18/extension/pgmq*

# pg_cron mora da se učita pri pokretanju servera.
CMD ["postgres", "-c", "shared_preload_libraries=pg_cron", "-c", "cron.database_name=noro", "-c", "cron.timezone=Europe/Belgrade"]
