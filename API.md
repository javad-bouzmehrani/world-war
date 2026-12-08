# World War API

Base URL: the worker URL printed by `wrangler deploy`, for example `https://world-war.<account>.workers.dev`.

All requests and responses are JSON (`Content-Type: application/json`). CORS is open, so a browser-based admin panel can call the API directly.

## Authentication

| Who | Header |
| --- | --- |
| Player | `Authorization: Bearer ww_<token>` — the token returned by `POST /api/players` |
| Admin | `Authorization: Bearer <ADMIN_TOKEN>` — the secret set with `npx wrangler secret put ADMIN_TOKEN` |

Only a SHA-256 hash of each player token is stored, so a token cannot be recovered from the database. If a player loses their token, the admin has to issue a new referral code.

## Errors

Every failure has the same shape:

```json
{ "error": { "code": "insufficient_funds", "message": "This costs $600,000,000 and you have $400,000,000" } }
```

| Status | `code` | Meaning |
| --- | --- | --- |
| 400 | `bad_request` / `invalid_json` | Validation failed; `details.field` names the field |
| 401 | `unauthorized` | Missing or wrong token |
| 402 | `insufficient_funds` | The purchase costs more than the balance |
| 403 | `forbidden` | Attacking your own country, or admin API without a configured secret |
| 404 | `not_found` | Unknown route, country, item or referral code |
| 409 | `conflict` | Referral code already used, duplicate country, reused idempotency key |
| 429 | `too_many_requests` | Attack cooldown; `details.retryAfterSeconds` says how long |
| 500 | `internal_error` | A bug; the details stay in the logs |

## Joining

### `POST /api/players`

No auth. Creates a player, gives them the country of the referral code and $500,000,000, and returns the token the app must keep.

```json
{ "name": "Alireza", "referralCode": "T5MJUGXN" }
```

```json
{
  "token": "ww_9f2c...",
  "player": { "id": "0b0f4c8e-...", "name": "Alireza", "money": 500000000 },
  "country": { "id": "iran", "name": "Iran", "nameFa": "ایران", "flag": "🇮🇷", "integrity": 5000, "maxIntegrity": 5000 }
}
```

`name`: 2–24 characters, letters, digits, space, `.` `_` `-`. `referralCode`: 4–32 characters, `A–Z`, `0–9`, `-`. A code can be used once; a second attempt answers `409`.

## Player state

### `GET /api/me`

Player auth. Credits any income that accrued since the last call and returns the current state.

```json
{
  "id": "0b0f4c8e-...",
  "name": "Alireza",
  "money": 405000000,
  "incomePerDay": 10000000,
  "moneyEarned": 5000000,
  "attacksWon": 0,
  "attacksLost": 0,
  "createdAt": 1796730466,
  "countries": [{ "id": "iran", "name": "Iran", "nameFa": "ایران", "flag": "🇮🇷", "integrity": 5000, "maxIntegrity": 5000 }],
  "inventory": [{ "itemId": "mine_gold", "quantity": 1 }]
}
```

`moneyEarned` is what this specific call added; `incomePerDay` is the running rate of all owned mines.

## Shop

### `GET /api/shop`

No auth. The catalog is served from the worker, so the app never hard-codes prices.

```json
{
  "items": [
    { "id": "mine_gold", "kind": "mine", "name": "Gold mine", "nameFa": "معدن طلا", "price": 100000000, "dailyIncome": 10000000 },
    { "id": "missile_1", "kind": "missile", "name": "Missile M1", "nameFa": "موشک M1", "price": 3000000, "tier": 1, "damage": 120 },
    { "id": "mine_diamond", "kind": "mine", "name": "Diamond mine", "nameFa": "معدن الماس", "price": 600000000, "dailyIncome": 75000000 }
  ]
}
```

The full catalog has 10 items: 3 mines, 3 missiles, 3 air defenses and 1 tank.

### `POST /api/shop/buy`

Player auth. Optional `Idempotency-Key` header.

```json
{ "itemId": "mine_gold", "quantity": 1 }
```

```json
{
  "item": { "id": "mine_gold", "kind": "mine", "name": "Gold mine", "nameFa": "معدن طلا", "price": 100000000, "dailyIncome": 10000000 },
  "quantity": 1,
  "cost": 100000000,
  "player": { "money": 400000000, "incomePerDay": 10000000, "countries": [], "inventory": [] }
}
```

`quantity`: 1–50. Answer is `201`, or `402` when the balance is short.

## The map

### `GET /api/countries`

No auth. All countries with their owner and current integrity (integrity slowly regenerates for owned countries).

```json
{
  "countries": [
    { "id": "iran", "name": "Iran", "nameFa": "ایران", "flag": "🇮🇷", "ownerId": "0b0f4c8e-...", "ownerName": "Alireza", "integrity": 5000, "maxIntegrity": 5000 }
  ]
}
```

### `GET /api/countries/:id`

No auth. One country, same shape without the wrapping object.

## Combat

### `POST /api/attacks`

Player auth. Optional `Idempotency-Key` header. Up to 50 missiles per attack, one attack every 30 seconds.

```json
{ "countryId": "japan", "missiles": [{ "itemId": "missile_1", "quantity": 10 }] }
```

```json
{
  "id": "9d1a...",
  "at": 1796730512,
  "country": { "id": "japan", "name": "Japan", "nameFa": "ژاپن" },
  "defenderId": "7c2e...",
  "incoming": 10,
  "intercepted": 10,
  "rawDamage": 1200,
  "armorAbsorbed": 0,
  "damage": 0,
  "tanksLost": 0,
  "integrityBefore": 5000,
  "integrityAfter": 5000,
  "captured": false,
  "ownerIdAfter": "7c2e..."
}
```

How the numbers are produced, in this order:

1. **Defense.** Each defense unit stops up to its capacity of the strongest remaining missiles it can reach — a tier 1 defense only sees tier 1 missiles, a tier 3 defense sees all of them. Defenses are reusable.
2. **Tanks.** Tanks of the defender absorb what got through, 200 damage each, and are destroyed doing it.
3. **Integrity.** Remaining damage hits the country. At zero, `captured` is `true`, the attacker becomes the owner and integrity returns to 5000.
4. **Stock.** The launched missiles are always consumed, intercepted or not.

Errors: `403` for your own country, `429` while the cooldown runs, `400` when a missile type is not in the inventory or the batch is larger than 50, `404` for an unknown country.

### `GET /api/attacks?limit=20`

Player auth. Battles where the player attacked or was attacked, newest first. `limit`: 1–50.

```json
{
  "battles": [
    {
      "id": "9d1a...",
      "at": 1796730512,
      "attackerId": "0b0f...",
      "attackerName": "Alireza",
      "defenderId": "7c2e...",
      "defenderName": "Reza",
      "countryId": "japan",
      "countryName": "Japan",
      "intercepted": 10,
      "damage": 0,
      "tanksLost": 0,
      "captured": false,
      "integrityAfter": 5000
    }
  ]
}
```

## Leaderboard

### `GET /api/leaderboard`

No auth. The 50 richest players.

```json
{ "entries": [{ "id": "7c2e...", "name": "Reza", "money": 480000000, "countries": 1, "attacksWon": 0 }] }
```

## Admin

Everything under `/api/admin` needs the `ADMIN_TOKEN` secret. Without that secret the API answers `403` instead of half-working.

### `POST /api/admin/referrals`

```json
{ "countryId": "iran", "note": "for Alireza" }
```

```json
{
  "code": "T5MJUGXN",
  "countryId": "iran",
  "countryName": "Iran",
  "countryNameFa": "ایران",
  "countryFlag": "🇮🇷",
  "note": "for Alireza",
  "createdAt": 1796730466,
  "usedBy": null,
  "usedAt": null,
  "link": "/?ref=T5MJUGXN"
}
```

`404` for an unknown country, `409` when the country already has an owner.

### `GET /api/admin/referrals`

Every code with `usedBy` / `usedAt`, newest first — this is how the panel shows who joined with which invite.

### `POST /api/admin/countries`

```json
{ "name": "Persia", "nameFa": "پارس", "flag": "🏛️" }
```

`id` is optional (slug of the name by default). Answers `201` with the created row, `409` when the id exists.

### `GET /api/admin/overview`

```json
{ "players": 12, "countries": 40, "owned_countries": 12, "open_referrals": 3, "battles": 27 }
```

## Retries and idempotency

`POST /api/shop/buy` and `POST /api/attacks` accept an `Idempotency-Key` header. The same key with the same body returns the original answer and does not charge money or spend missiles twice, which matters on a flaky mobile connection. The same key with a different body answers `409`.

## Client flow for the mobile app

1. `GET /api/shop` and `GET /api/countries` on start — nothing secret.
2. Ask "are you in the game?" then `POST /api/players` with the name and the referral code the player received; store the returned token in secure storage.
3. `GET /api/me` on every screen that shows money, income or countries.
4. `POST /api/shop/buy` for purchases, `POST /api/attacks` to fire, `GET /api/attacks` for the report list.
