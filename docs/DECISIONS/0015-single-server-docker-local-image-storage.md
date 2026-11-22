# 0015: One server with Docker Compose; question images on a local volume for the pilot

- Status: Accepted
- Date: 2026-11-22
- Proposed by: Claude Code (T-704); accepted by the product owner on 2026-11-22

## Context
The owner provides one server for a small invited pilot (ADR 0014). AGENTS.md
rule 9 names "S3-compatible object storage" as part of the self-hosted stack,
and the old `docker-compose.yml` ran MinIO. But nothing in the app stores files
in MinIO: question images have been kept on local disk since T-701
(`LocalFileStore`, `src/lib/storage/files.ts`), and the only MinIO use was the
health check. The old `minio/minio:latest` image was unpinned and its
licence/distribution status unverified (KI-018).

## Decision
- Production is one server running Docker Compose: PostgreSQL, the app,
  a `tools` service for migrations and commands, and Caddy for HTTPS.
- Question images live on a Docker volume (`app_storage`) on that server and
  are backed up with the database by `deploy/backup.sh`.
- MinIO is removed from the Compose files. `src/lib/storage/minio.ts` stays
  in the code, unused, for a later switch.
- The health check reports the local image folder instead of MinIO.

## Consequences
- Still fully self-hosted; one fewer service to run, secure and back up.
- Departs from the letter of AGENTS.md rule 9 for the pilot. When the platform
  needs more than one app server, or images grow beyond one disk, add an
  S3-compatible backend behind the `FileStore` interface; nothing else changes.
- Rights evidence documents still cannot be uploaded (KI-092).
- If the owner rejects this: add a pinned, licence-checked S3-compatible
  service to Compose and an S3 `FileStore`; the rest of T-704 stays the same.
