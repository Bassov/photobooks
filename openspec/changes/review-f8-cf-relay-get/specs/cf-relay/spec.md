## MODIFIED Requirements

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
