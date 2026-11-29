# Shopify Analytics Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement task by task in this session.

**Goal:** Deliver a locally runnable read-only Shopify MCP connector with verifiable analytics.

**Architecture:** A single-shop stdio server exposes a small semantic tool API. Shopify GraphQL is the source of truth; local deterministic calculations compare periods. Harness owns the model and conversation.

**Tech Stack:** Node.js 22+, TypeScript, official MCP SDK, Zod, decimal.js, Node test runner.

**Spec:** `docs/superpowers/specs/2026-11-29-shopify-analytics-design.md`

## Global Constraints

- Single trusted local user and configured shop; no hosted multi-user endpoint.
- Read-only, pinned Shopify Admin API 2026-10; no credentials in protocol output.
- Each period is 1–30 inclusive calendar days in store timezone.
- Explicit metadata, no silent fallback or invented zero values.

## Review Focus

- Untrusted identifiers/unknown fields must never become ShopifyQL.
- Date boundaries and store-local today must not depend on host timezone.
- A truncated ranking must not become a purported complete contribution analysis.
- Transport failures, missing permissions and null numeric cells must not look like zero sales.
- Credentials must not leak through upstream errors, redirects, process logs or MCP content.

## Task 1: Validated query contracts

Files: `src/config.ts`, `src/errors.ts`, `src/catalog.ts`, `src/query.ts`, `tests/query.test.ts`.
Produces: `loadConfig(env): Config`, `querySchema`, `compareSchema`, `buildQuery(input): string`, `validatePeriod(period, today): void`, `localDate(now, timezone): string`.

- [x] Write boundary tests for configuration, injection, invalid/oversized dates, overlapping comparisons, and exact generated dates.
- [x] Run `npm test`; observe missing behavior, then implement fixed query builder and validation.
- [x] Run `npm run typecheck` and `npm test`; expect pass.

## Task 2: Shopify transport and analytics

Files: `src/shopify.ts`, `src/analytics.ts`, `src/comparison.ts`, `src/report.ts`, `tests/analytics.test.ts`, `tests/fixtures.ts`.
Consumes Task 1 contracts. Produces `ShopifyClient`, `AnalyticsService.status/query/compare`, stable structured results.

- [x] Add tests against fake HTTP responses for successful analytics, permission/errors/timeouts, cache expiry/refresh, exact comparison and completeness.
- [x] Observe failing tests; implement metadata/scopes probe, typed transport, bounded cache and decimal calculations.
- [x] Run the full test suite and typecheck; expect pass.

## Task 3: MCP integration and operator handoff

Files: `src/server.ts`, `src/cli.ts`, `tests/server.test.ts`, `scripts/demo.ts`, `examples/`, `README.md`, `docs/acceptance.md`.
Consumes Task 2 service. Produces `createServer(service): McpServer`, executable stdio/doctor commands and DSH config.

- [x] Add protocol tests for tool discovery, successful comparison, invalid arguments and safe error output; add real stdio startup test.
- [x] Observe failing tests; implement server/CLI and offline demonstration.
- [x] Document local credential setup, DSH configuration, 20 real-world acceptance questions and limitations.
- [x] Run `npm run check`, `npm run demo`, and `npm pack --dry-run`; expect success and no secrets in package list.
- [x] Perform independent review, fix consequential issues and record evidence in `docs/validation.md`.

## Progress

Design confirmed in conversation. No existing repository or code to preserve. Work starts in the original user-selected empty project directory. Live credentials remain optional for implementation, required for live verification.

All three implementation tasks complete. Final verification: 34 tests, typecheck and build passed. Five independent-review findings reproduced and fixed. Live Shopify/Harness acceptance awaits local credentials.
