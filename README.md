# JISMO Learning Platform

> **Current state (verified 2026-11-21):** early scaffold. The app does not build, has no migrations, and implements only a placeholder home page and `/api/health`. The feature, security, and project-structure lists below describe the **plan**, not what exists. Start with [AGENTS.md](AGENTS.md) and [project-management/CURRENT_STATUS.md](project-management/CURRENT_STATUS.md). The working PDF importer lives in the sibling folder `../jismo-paper-importer`.
>
> Handover system: [AGENTS.md](AGENTS.md) · [DESIGN.md](DESIGN.md) · [project-management/](project-management/) · [docs/DECISIONS/](docs/DECISIONS/README.md) · [docs/DEVELOPMENT_WORKFLOW.md](docs/DEVELOPMENT_WORKFLOW.md)

A comprehensive, production-oriented, self-hosted web application for Mathematics and Science learning using JISMO (Jakarta International School Mathematics Olympiad) past-paper questions.

## Overview

This platform provides:

- **Student Learning Application**: Practice questions, mock exams, and adaptive learning
- **Parent Dashboard**: Monitor children's progress and manage family accounts
- **Administrator Application**: Content management, user administration, and analytics
- **Question Bank**: Centralized repository with versioning and answer verification
- **Practice Engine**: Topic-based and adaptive practice sessions
- **Mock Exam Engine**: Timed exam simulations mirroring JISMO format
- **Adaptive Learning**: Spaced repetition and personalized learning paths
- **Analytics Dashboard**: Detailed progress tracking and insights

## Technology Stack

- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Database**: PostgreSQL 16 with Drizzle ORM
- **Object Storage**: MinIO
- **Jobs, rate limits, cache**: PostgreSQL (Redis removed, [ADR 0004](docs/DECISIONS/0004-postgresql-instead-of-redis.md))
- **Reverse Proxy**: Caddy
- **Container**: Docker Compose

## Prerequisites

- Docker and Docker Compose
- Node.js 20+ (for local development)
- pnpm or npm

## Quick Start

### 1. Clone the Repository

```bash
git clone <repository-url>
cd olympico
```

### 2. Environment Configuration

Copy the example environment file and configure:

```bash
cp .env.example .env
```

Generate secrets for the following variables:

```bash
# Generate secrets
openssl rand -base64 32  # SESSION_SECRET
openssl rand -base64 32  # CSRF_SECRET
openssl rand -base64 32  # POSTGRES_PASSWORD
openssl rand -base64 32  # MINIO_ROOT_PASSWORD
```

Update `.env` with your generated secrets and other configuration.

### 3. Start Services

```bash
docker compose up -d
```

This starts:
- PostgreSQL on port 5432
- MinIO on port 9000 (console on 9001)
- Next.js app on port 3000
- Caddy reverse proxy on ports 80/443

### 4. Run Database Migrations

```bash
npm install
npm run db:push
npm run db:seed
```

### 5. Access the Application

- Application: http://localhost:3000
- MinIO Console: http://localhost:9001

## Development

### Local Development

```bash
npm install
npm run dev
```

### Database Management

```bash
# Generate migrations
npm run db:generate

# Push schema changes
npm run db:push

# Open Drizzle Studio
npm run db:studio

# Seed initial data
npm run db:seed
```

### Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e
```

### Building

```bash
npm run build
```

## Project Structure

```
olympico/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/               # API routes
│   │   ├── (auth)/            # Authentication pages
│   │   ├── (student)/         # Student application
│   │   ├── (parent)/          # Parent dashboard
│   │   └── (admin)/           # Admin application
│   ├── components/             # React components
│   │   ├── ui/                # Base UI components
│   │   ├── student/           # Student components
│   │   ├── parent/            # Parent components
│   │   └── admin/             # Admin components
│   ├── lib/
│   │   ├── auth/              # Authentication logic
│   │   ├── db/                # Database and schema
│   │   ├── storage/           # MinIO storage client
│   └── types/                  # TypeScript types
├── e2e/                        # E2E tests
├── docs/                       # Documentation
├── drizzle/                    # Database migrations
├── JISMO/                      # JISMO past-paper PDFs
├── docker-compose.yml
├── Dockerfile
├── Caddyfile
└── package.json
```

## Documentation

- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Database Relationships](docs/DATABASE_RELATIONSHIPS.md)

## Security Features

- Secure password hashing (argon2id, [ADR 0003](docs/DECISIONS/0003-argon2id-password-hashing.md))
- Session-based authentication with secure cookies
- CSRF protection
- Rate limiting
- Input validation with Zod
- SQL injection prevention via parameterized queries
- XSS protection headers
- Content Security Policy

## User Roles

### Parent
- Register and verify email
- Create family groups
- Invite and manage child accounts
- View children's progress and analytics

### Student
- Practice questions by topic
- Take mock exams
- View personal progress
- Receive adaptive recommendations

### Admin
- Manage questions and answers
- Verify answer keys
- Review AI enrichment
- Monitor system health
- Access audit logs

## License

Private project - All rights reserved

## Contributing

This is a private project. Contact the maintainers for contribution guidelines.
