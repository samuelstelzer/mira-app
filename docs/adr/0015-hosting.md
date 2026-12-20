---
id: ADR-0015
status: accepted
date: 2026-12-14
---

# Shared host with isolated environments

## Context

A solo operator needs reproducible deployments and early real integration.

## Decision

Target one additional Hetzner VPS with Compose, Caddy, OpenTofu, Ansible and GitHub Actions under [these boundaries](../operations.md).

## Consequences

Shared host failure remains possible. Ordering requires separate cost approval.
