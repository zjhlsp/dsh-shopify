# DSH Shopify Desktop Plugin Implementation Plan

**Goal:** Deliver an installable native DSH bundle with a shop/token configuration page and conversational Shopify tools.

**Architecture:** A Cordis Host plugin registers native tools and an authenticated Connection route. A Client module contributes the bundle settings page. Existing analytics code stays shared with the MCP CLI.

**Tech Stack:** TypeScript, React, DSH 0.2.2-rc.5, esbuild, Node test runner.

**Spec:** `docs/superpowers/specs/2026-11-29-desktop-plugin-design.md`

## Constraints

No public publication, no new ports, no model credentials, no secret responses. DSH owns installation and credential storage. Preserve existing desktop settings. All business requests remain read-only.

## Tasks

- [x] Add `src/plugin/controller.ts`: atomic validated connection storage, safe status, serialized configuration writes, cancellation and cache invalidation. Cover with focused tests before implementation.
- [x] Add `src/plugin/index.ts`: native tool registration and owner-only Connection route with disposal; exercise using real Cordis/DSH services where feasible.
- [x] Add `client/index.tsx`: bundle configuration slot, store/token fields, validation, saved state, check and disconnect actions. Bundle through DSH's module-factory contract and run type/build checks.
- [x] Update manifest, bundle patch, locale metadata, build script and installation guide. Produce a portable tgz and inspect its contents.
- [x] Install in an isolated DSH profile and validate activation, persistence, tools and disable behavior; perform a read-only live connection test and report desktop UI verification separately.

## Review focus

Wrong-shop token reuse; token in returned errors; failed/cancelled save replacing a working connection; late requests returning data after disconnect; plugin unload leaving callable tools or configuration routes.

## Execution notes

The user has explicitly confirmed the native plugin installation/configuration scope; continue implementation in the existing feature checkout without repeating scope approval. Existing design and acceptance criteria for analytics remain in force.
