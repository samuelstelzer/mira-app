---
id: ADR-0020
status: accepted
date: 2026-12-19
---

# Fastify on Node.js

## Context

Browser previews and future server validation must share TypeScript Mechanics.

## Decision

Replace the FastAPI and Uvicorn prototype with Fastify on Node.js without NestJS. Confine Fastify to startup and HTTP adapters.

## Consequences

Map domain errors at the API boundary. Use cases stay executable without an HTTP server.
