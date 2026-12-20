---
id: ADR-0011
status: accepted
date: 2026-12-15
---

# Shared Mondwacht theme

## Context

Interactive controls need keyboard and focus behavior with custom styling.

## Decision

Use unstyled Reka UI controls and Dart Sass. Share [theme variables](../../frontend/src/app/theme.scss) between app and stories, scope component styles and use Grid or Flexbox.

## Consequences

Maintain both modes and verify them against [Mondwacht](../../examples/mondwacht/README.md).
