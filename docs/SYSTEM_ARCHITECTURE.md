# JISMO Learning Platform - System Architecture

> **Status note (added 2026-11-21, recovery session).** This describes the intended architecture written by a previous agent. Verified reality: only the health endpoint, client wrappers (Postgres, Redis, MinIO), and session helpers exist; the app does not build; Docker Compose has never been run on this machine. **Redis has been removed** (ADR 0004, 2026-11-21): every Redis mention below is superseded, and jobs, rate limits and caching use PostgreSQL. **MinIO specifically** is provisional (the requirement is self-hosted S3-compatible object storage; MinIO image is unpinned, KI-018). The Python importer (`../jismo-paper-importer`) is a separate system that produces a Question Pack and a SQLite database; a bridge into PostgreSQL does not exist yet (MASTER_PLAN phase 3). See `project-management/CURRENT_STATUS.md`.

## Overview

The JISMO Learning Platform is a comprehensive educational application built on modern web technologies. This document describes the system architecture, components, and their interactions.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                           Users                                      │
│         (Students, Parents, Administrators)                         │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Caddy Reverse Proxy                               │
│              (SSL Termination, Rate Limiting)                        │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Next.js Application                               │
│                                                                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │
│  │   Student    │  │    Parent    │  │    Admin     │              │
│  │      App     │  │  Dashboard   │  │     App      │              │
│  └──────────────┘  └──────────────┘  └──────────────┘              │
│                                                                        │
│  ┌──────────────────────────────────────────────────────┐          │
│  │                    API Layer                          │          │
│  │  (Authentication, Questions, Quiz, Analytics, etc.)  │          │
│  └──────────────────────────────────────────────────────┘          │
│                                                                        │
│  ┌──────────────────────────────────────────────────────┐          │
│  │                  Service Layer                        │          │
│  │  (Auth, Question Bank, Quiz Engine, AI Integration)  │          │
│  └──────────────────────────────────────────────────────┘          │
└─────────────────────────────────────────────────────────────────────┘
         │                    │                    │
         ▼                    ▼                    ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│ PostgreSQL  │     │    Redis    │     │    MinIO    │
│  Database   │     │   (Cache)   │     │  (Storage)  │
└─────────────┘     └─────────────┘     └─────────────┘
```

## Core Components

### 1. Reverse Proxy (Caddy)

**Purpose**: SSL termination, reverse proxy, security headers

**Features**:
- Automatic HTTPS with Let's Encrypt
- HTTP/2 support
- Rate limiting
- Security headers (CSP, XSS Protection, Frame Options)
- Gzip compression

**Configuration**: `Caddyfile`

### 2. Next.js Application

**Purpose**: Full-stack web application

**Architecture**:
- **App Router**: Modern Next.js routing with layouts
- **Server Components**: For data fetching and SEO
- **Client Components**: For interactivity
- **API Routes**: RESTful endpoints

**Key Modules**:

#### Authentication Module
- Session-based authentication using iron-session
- Secure cookie storage
- CSRF protection
- Password hashing with bcrypt
- Email verification workflow

#### Question Bank Module
- Question storage and versioning
- Answer key management
- Verification workflow
- Topic classification
- Asset management

#### Quiz Engine Module
- Practice sessions
- Timed quizzes
- Response tracking
- Progress analytics

#### Mock Exam Module
- Full exam simulation
- Section-based timing
- Score calculation
- Results analysis

#### Adaptive Learning Module
- Mastery tracking
- Spaced repetition (SM-2 algorithm)
- Difficulty adjustment
- Learning path generation

#### Analytics Module
- Study session tracking
- Topic performance
- Daily/weekly summaries
- Progress reports

### 3. PostgreSQL Database

**Purpose**: Primary data store

**Schema**:
- Users & Authentication
- Family Management
- Academic Structure
- Question Bank
- Quiz & Exam Sessions
- Adaptive Learning
- Analytics
- AI Integration
- Administration

**Features**:
- ACID compliance
- Row-level security potential
- Full-text search capability
- JSON support for flexible data

**ORM**: Drizzle ORM for type-safe queries

### 4. Redis

**Purpose**: Caching, session storage, job queues

**Use Cases**:
- Session cache
- Rate limiting counters
- Background job queues
- Real-time analytics
- Spaced repetition calculations

### 5. MinIO

**Purpose**: Object storage for files

**Buckets**:
- `question-assets`: Question images, diagrams
- `user-uploads`: User profile images, avatars
- `temporary`: Temporary file uploads

**Access Pattern**:
- Private by default
- Presigned URLs for secure access
- CDN-ready architecture

## Data Flow

### Authentication Flow

```
User → Login Form → API /api/auth/login
                          │
                          ▼
                    Verify Password (bcrypt)
                          │
                          ▼
                    Create Session (PostgreSQL)
                          │
                          ▼
                    Set Cookie (iron-session)
                          │
                          ▼
                    Return Success
```

### Question Practice Flow

```
Student → Select Topic → API /api/practice/start
                              │
                              ▼
                    Fetch Questions (PostgreSQL)
                              │
                              ▼
                    Create Practice Session
                              │
                              ▼
                    Return Questions
                              │
Student ← Submit Answer ← ────┘
                              │
                              ▼
                    Verify Answer
                              │
                              ▼
                    Update Analytics
                              │
                              ▼
                    Update Mastery Score
                              │
                              ▼
                    Update Spaced Repetition
```

### Mock Exam Flow

```
Student → Start Exam → API /api/exam/start
                            │
                            ▼
                    Create Exam Session (PostgreSQL)
                            │
                            ▼
                    Initialize Timer (Redis)
                            │
                            ▼
                    Return Exam Questions
                            │
Student ← Submit Answer ← ───┘
                            │
                            ▼
                    Record Response
                            │
                            ▼
                    Update Timer
                            │
Student → Complete Exam ────┘
                            │
                            ▼
                    Calculate Score
                            │
                            ▼
                    Generate Report
                            │
                            ▼
                    Update Analytics
```

## Security Architecture

### Authentication & Authorization

- **Session-based**: Secure HTTP-only cookies
- **CSRF Protection**: Double-submit cookie pattern
- **Password Security**: bcrypt with cost factor 12
- **Session Expiry**: 7-day sliding window

### Data Protection

- **SQL Injection**: Prevented via parameterized queries (Drizzle ORM)
- **XSS**: Content Security Policy, output encoding
- **CSRF**: Token validation on state-changing requests
- **Input Validation**: Zod schemas for all inputs

### Infrastructure Security

- **HTTPS**: Automatic via Caddy
- **Security Headers**: CSP, XSS Protection, Frame Options
- **Rate Limiting**: At proxy level
- **Isolation**: Container-based deployment

## Scalability Considerations

### Horizontal Scaling

- Stateless application design
- Session storage in Redis (shared)
- Database connection pooling
- Object storage via MinIO (S3-compatible)

### Performance Optimization

- Database indexes on frequently queried fields
- Redis caching for hot data
- CDN-ready static assets
- Edge-compatible architecture

### Future Enhancements

- Read replicas for database
- Redis cluster for high availability
- MinIO distributed mode
- Kubernetes deployment

## Deployment Architecture

### Development

```
Developer Machine
    │
    ├── Next.js Dev Server (port 3000)
    ├── PostgreSQL (port 5432)
    ├── Redis (port 6379)
    └── MinIO (port 9000, 9001)
```

### Production

```
                    ┌─────────────┐
                    │   Internet  │
                    └─────────────┘
                          │
                          ▼
                    ┌─────────────┐
                    │   Caddy     │
                    │  (HTTPS)    │
                    └─────────────┘
                          │
            ┌─────────────┼─────────────┐
            ▼             ▼             ▼
      ┌─────────┐   ┌─────────┐   ┌─────────┐
      │  App    │   │  App    │   │  App    │
      │Instance │   │Instance │   │Instance │
      └─────────┘   └─────────┘   └─────────┘
            │             │             │
            └─────────────┼─────────────┘
                          ▼
            ┌─────────────────────────┐
            │   Shared Services       │
            │   - PostgreSQL Cluster  │
            │   - Redis Cluster       │
            │   - MinIO Cluster       │
            └─────────────────────────┘
```

## Monitoring & Observability

### Health Checks

- Application: `/api/health`
- Database: PostgreSQL connection test
- Redis: PING command
- MinIO: Health endpoint

### Logging

- Structured JSON logs
- Error tracking
- Request tracing
- Audit logging

### Metrics (Future)

- Application performance monitoring
- Database query performance
- Cache hit rates
- Storage utilization

## Development Workflow

1. **Local Development**: Run services via Docker Compose
2. **Testing**: Unit tests (Vitest), E2E tests (Playwright)
3. **Database Changes**: Drizzle migrations
4. **Code Quality**: ESLint, TypeScript strict mode
5. **Deployment**: Docker containers via CI/CD

## Technology Decisions

| Component | Technology | Rationale |
|-----------|------------|-----------|
| Framework | Next.js 14 | App Router, Server Components, API routes |
| Language | TypeScript | Type safety, better DX |
| Database | PostgreSQL | ACID, reliability, JSON support |
| ORM | Drizzle | Type-safe, lightweight, migrations |
| Cache | Redis | Fast, versatile, job queues |
| Storage | MinIO | S3-compatible, self-hosted |
| Proxy | Caddy | Automatic HTTPS, simple config |
| Auth | iron-session | Stateless, secure cookies |
| Validation | Zod | Runtime type checking |
| Testing | Vitest + Playwright | Fast unit tests, reliable E2E |
