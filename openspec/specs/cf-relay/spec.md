# cf-relay Specification

## Purpose

A stateless same-origin relay on the site Worker (`src/worker/`) that lets the editor call the Cloudflare API during hosting setup (api.cloudflare.com sends no CORS headers) without the relay storing, logging or echoing users' setup tokens.

## Requirements

### Requirement: Same-origin Cloudflare API relay

The Worker SHALL serve `/api/cf/*` with a stateless relay to `https://api.cloudflare.com/client/v4`; every other path SHALL stay assets-only. The relay SHALL store, log and echo nothing from a request, and every relay response SHALL carry `Cache-Control: no-store`.

#### Scenario: Cross-origin call

- **WHEN** `Sec-Fetch-Site` is not `same-origin`, or `Origin` is present and differs from its own origin, or a non-GET request has no `Origin`
- **THEN** the relay answers 403 and calls nothing upstream

#### Scenario: Browser same-origin GET

- **WHEN** a GET carries `Sec-Fetch-Site: same-origin` and no `Origin` (browsers omit it on same-origin GETs)
- **THEN** the relay treats it as same-origin and goes on to the allowlist

#### Scenario: Unlisted route

- **WHEN** method + path is not on the allowlist (`:a` 32 hex, `:b` bucket name, `/zones` query keys `account.id`, `status`, `per_page`, `page` only)
- **THEN** the relay answers 404 and calls nothing upstream

### Requirement: Narrow relay bodies and headers

The relay SHALL accept JSON bodies of at most 16 KB checked against closed schemas, SHALL forward only `Authorization` and `Content-Type`, and SHALL drop all upstream response headers except `Content-Type` (adding only `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`), and SHALL never follow an upstream redirect.

#### Scenario: Broader token request

- **WHEN** `POST /user/tokens` has more than one policy, a group other than Bucket Item Write, a resource other than one `com.cloudflare.edge.r2.bucket.<a>_default_<b>`, a `condition`, or a name over 120 characters
- **THEN** the relay answers 403 and calls nothing upstream

#### Scenario: Deleting a token

- **WHEN** `DELETE /user/tokens/:id` arrives
- **THEN** the relay forwards it only when its own verify call with the same token returns that id, else 403
