# World War API

Base URL: the worker URL printed by `wrangler deploy`, for example `https://world-war.<account>.workers.dev`.

All requests and responses are JSON (`Content-Type: application/json`). CORS is open, so a browser-based admin panel can call the API directly.

## Authentication

Browsers sign in with Google and then carry an `HttpOnly` cookie (`ww_session`, 30 days). Scripts and API clients
send the session token as a bearer token instead.

| Who | How |
| --- | --- |
| Browser | the `ww_session` cookie set by the sign-in endpoints below |
| Script / app | `Authorization: Bearer ws_<token>` — the `token` returned by `POST /api/auth/complete` or `POST /api/auth/password` |
| Admin | `Authorization: Bearer <ADMIN_TOKEN>` — the secret set with `npx wrangler secret put ADMIN_TOKEN` |

Only SHA-256 hashes of session tokens are stored, so a token cannot be recovered from the database. `POST
/api/auth/logout` drops one device's session and leaves the others alone.

## Errors

Every failure has the same shape:

```json
{ "error": { "code": "insufficient_funds", "message": "This costs $600,000,000 and you have $400,000,000" } }
```

| Status | `code` | Meaning |
| --- | --- | --- |
| 400 | `bad_request` / `invalid_json` | Validation failed; `details.field` names the field |
| 401 | `unauthorized` | Missing, expired or wrong token / session |
| 402 | `insufficient_funds` | The purchase costs more than the balance |
| 403 | `forbidden` | Attacking your own country, or admin API without a configured secret |
| 404 | `not_found` | Unknown route, country or item |
| 409 | `conflict` | Country already taken, email already linked, duplicate country, reused idempotency key |
| 429 | `too_many_requests` | Attack cooldown; `details.retryAfterSeconds` says how long |
| 500 | `internal_error` | A bug; the details stay in the logs |
| 502 | `google_rejected` / `google_unavailable` | Google refused the code or could not be reached |
| 503 | `google_not_configured` | The worker has no `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` |

## Signing in

### `GET /api/auth/google/start`

No auth. Answers `302` to Google's consent screen (`scope=openid email profile`, `prompt=select_account`) and sets a
ten minute `ww_oauth` cookie holding the one-time `state`. The redirect URI is `<origin>/api/auth/google/callback`
unless the `GOOGLE_REDIRECT_URI` secret overrides it. Without the two Google secrets the endpoint answers `503
google_not_configured`.

### `GET /api/auth/google/callback?code=…&state=…`

Google calls this. The `state` must match both the cookie and its stored row; a replay answers `302
/?auth_error=state`. A known account is signed straight in (`302 /` plus the session cookie). A first visit creates
the account row and answers `302 /?setup=<ticket>` for the password step. Other failures come back as
`/?auth_error=cancelled|state|conflict|google`.

### `POST /api/auth/complete`

No auth; needs the one-time ticket from the callback. Sets the password, creates the player with $500,000,000 and a
free country, and signs the browser in with `201`.

```json
{ "ticket": "st_…", "password": "world-war-1", "name": "Alireza", "countryId": "iran" }
```

```json
{
  "token": "ws_9f2c…",
  "account": { "email": "alireza@gmail.com", "name": "Alireza" },
  "player": { "id": "0b0f4c8e-…", "name": "Alireza", "money": 500000000 },
  "country": {
    "id": "iran",
    "name": "Iran",
    "nameFa": "ایران",
    "flag": "🇮🇷",
    "integrity": 5000,
    "maxIntegrity": 5000,
    "profile": { "areaKm2": 1648195, "population": 91567738, "climate": "arid", "regime": "theocracy", "gdpPerCapita": 4503, "region": "middle-east" },
    "traits": [{ "id": "persian-missiles", "nameFa": "توان موشکی", "descFa": "…", "effects": { "damagePct": 12 } }],
    "effects": { "incomePct": 6, "taxPct": 6, "damagePct": 12, "…": 0 }
  }
}
```

`countryId` is optional: without it the server hands out a random free country. `password`: 8–128 characters with at
least one letter and one digit. `name`: 2–24 characters, letters, digits, space, `.` `_` `-`. The ticket is spent by
the first success, so a retry answers `400`; an expired ticket does the same.

### `POST /api/auth/password`

```json
{ "email": "alireza@gmail.com", "password": "world-war-1" }
```

Signs in with the password chosen at sign-up and answers `200` with the same body as `POST /api/auth/complete`. An
unknown email and a wrong password both answer `401 unauthorized`.

### `GET /api/auth/session`

The signed-in account and player for the cookie or bearer token, `401` when there is none.

```json
{ "account": { "email": "alireza@gmail.com", "name": "Alireza", "hasPassword": true }, "player": { "id": "0b0f4c8e-…", "name": "Alireza", "money": 512300000 } }
```

### `POST /api/auth/logout`

Drops the session behind the cookie or token and clears the cookie. Answers `{ "ok": true }`.

## Player state

### `GET /api/me`

Player auth. Credits any income that accrued since the last call and returns the current state.

```json
{
  "id": "0b0f4c8e-...",
  "name": "Alireza",
  "money": 405000000,
  "incomePerDay": 13600000,
  "mineIncomePerDay": 10600000,
  "taxPerDay": 3000000,
  "siteIncomePerDay": 27410000,
  "services": {
    "happiness": 0,
    "incomePerDay": 27410000,
    "oil": 1,
    "goods": 1,
    "research": 1,
    "sea": true,
    "air": true,
    "standing": [{ "kind": "port", "nameFa": "بندر", "count": 4, "healthPct": 100 }]
  },
  "taxRateCents": 2,
  "upkeepPerDay": 80000,
  "interestPerDay": 0,
  "netPerDay": 13520000,
  "offlineCapSeconds": 86400,
  "moneyEarned": 5000000,
  "debt": 0,
  "creditLimit": 1224000000,
  "loanRateBpPerDay": 30,
  "inflationBp": 0,
  "attacksWon": 0,
  "attacksLost": 0,
  "createdAt": 1796730466,
  "capitalCountryId": "iran",
  "capital": {
    "id": "iran",
    "name": "Iran",
    "nameFa": "ایران",
    "flag": "🇮🇷",
    "areaKm2": 1648195,
    "population": 91567738,
    "climate": "arid",
    "regime": "theocracy",
    "gdpPerCapita": 4503,
    "region": "middle-east",
    "traits": [{ "id": "persian-missiles", "nameFa": "توان موشکی", "descFa": "…", "effects": { "damagePct": 12 } }],
    "effects": { "incomePct": 6, "taxPct": 6, "damagePct": 12, "…": 0 }
  },
  "countries": [{ "id": "iran", "name": "Iran", "nameFa": "ایران", "flag": "🇮🇷", "integrity": 5000, "maxIntegrity": 5000, "isCapital": true }],
  "inventory": [{ "itemId": "mine_gold", "quantity": 1 }]
}
```

`moneyEarned` is what this specific call added, after the army was paid and the bank took its
interest. `incomePerDay` is mines plus tax plus the country's own centres; `siteIncomePerDay` is
that last part on its own, and `services` says how well those centres work: their standing share,
the mood points their absence costs (`happiness`, never positive), the share of oil refining,
production and research still supported, and whether a port and an airport are standing at all.
`upkeepPerDay` is the daily cost of every unit in
service; `netPerDay` is what actually reaches the balance. `debt`, `creditLimit` and
`loanRateBpPerDay` are the state of the World Bank line, and `inflationBp` is the current inflation
in basis points (100 bp = 1%).

The `capital` is the country the player was handed at sign-up; when it falls in war the flag moves
to another country they still hold. A player who holds no country at all is removed from the game and
their token stops working (`401`).

## Tax

Every person in the capital pays the same number of cents a day, so the takings follow the population:
at the 2-cent default Iran (91.5M people) collects about $1.9M a day and Singapore (5.8M) about $117k.
The country's `taxPct` trait applies on top.

### `POST /api/policy/tax`

Player auth. Sets the tax per person per day, in cents, from `0` to `100`.

```json
{ "cents": 20 }
```

```json
{ "taxRateCents": 20, "taxPerDay": 19412361, "incomePerDay": 19412361 }
```

## The market

Prices are not fixed. Every purchase takes stock off the world market and adds demand, so the next
unit costs more; the world produces more stock every day and demand fades, so prices come back. On
top of that sits **inflation**: money printed by World Bank loans and by unpaid army salaries raises
every price, and fades on its own.

### `GET /api/market`

No auth. The price list with the numbers behind it.

```json
{
  "inflationBp": 512,
  "items": [
    { "itemId": "missile_1", "basePrice": 3000000, "price": 3300000, "supply": 12, "demand": 8, "changePct": 10 }
  ]
}
```

## World Bank

### `GET /api/bank`

Player auth. The credit line (ninety days of income, capped at $3B), what is still available, the
daily interest — 0.30% at the start of the line, up to 1.20% when it is nearly used up — and the
open loans.

```json
{
  "debt": 100000000,
  "creditLimit": 174723240,
  "available": 74723240,
  "rateBpPerDay": 81,
  "minAmount": 10000000,
  "money": 600000000,
  "loans": [{ "id": "…", "principal": 100000000, "balance": 100000000, "rateBpPerDay": 81, "takenAt": 1796730466, "dueAt": 1797335266 }]
}
```

### `POST /api/bank/borrow`

Player auth. `{ "amount": 100000000 }` — at least $10M and no more than `available`. Borrowing adds
money and debt and prints new money, which shows up as inflation on the next market tick.

### `POST /api/bank/repay`

Player auth. `{ "amount": 40000000 }` — pays the oldest loan first and lowers `debt`.

## Army salaries

Every unit in service costs money every day (`UPKEEP_PER_DAY` in `src/config.ts`): a battery needs a
crew on duty and power for its radar, a tank burns fuel, a missile needs storage and handling. If the
balance cannot pay the bill, the shortfall becomes World Bank debt rather than free units.

| Unit | Cost a day |
| --- | --- |
| M1 / M2 / M3 missile | $40k / $120k / $400k |
| D1 / D2 / D3 battery | $200k / $600k / $1.5M |
| Tank | $250k |

## News

The world wakes up to stories. A **world** story touches every player; a **country** story touches
only the country it names, so anyone standing on that country feels it. A new world story is filed
every six hours and a country story every four, the old ones expire on their own after a few hours,
and at most three world and six country stories run at once. The catalogue of 26 stories and their
numbers live in `src/news-catalogue.ts`; the running ones in `news_events`.

What they move, on top of the country sheet: mine income, the tax take, army upkeep, missile and air
defense prices, missile damage, interception capacity and integrity (an earthquake or a flood takes a
bite out of the bar the moment it is filed). World stories also carry inflation, which reaches every
price and leaves with the story.

### `GET /api/news`

No auth. Everything running right now; with a player token it also says what the headlines are doing
to that player's own country.

```json
{
  "now": 1796800000,
  "worldInflationBp": 150,
  "effects": { "minePct": 25, "inflationBp": 150 },
  "news": [
    { "id": "…", "template": "oil-shock", "kind": "economy", "scope": "world", "countryId": null,
      "severity": 2, "titleFa": "…", "bodyFa": "…", "effects": { "minePct": 25, "inflationBp": 150 },
      "startedAt": 1796790000, "endsAt": 1796811600 }
  ]
}
```

## The people

Every country has its people in `country_people`: the live population (seeded from the real-world
figure, then births and deaths move it), their mood from 0 to 100, the war dead, the refugees and the
manpower left. Rich countries grow slower than poor ones (`growthBpPerDay`), a happy country loses
fewer people, and anyone under the revolt line (`HAPPINESS_REVOLT_AT`) takes the country's integrity
down with them.

Mood drifts toward a target set by the regime, the tax rate above the default, inflation and the
headlines. The tax take follows the living population and is scaled by mood (1.0× at 50), so a war
that kills people costs money twice.

Battles now cost lives as well as hardware: civilians die in proportion to the damage that lands, and
every tank or battery destroyed takes its crew (`SOLDIERS_PER_TANK`, `SOLDIERS_PER_DEFENSE`) with it.
A tier-3 missile outclasses D1 batteries, any strike that lands 10% of the integrity bar takes a
battery with it, and a captured country loses its whole garrison. The battle response carries
`civilianLosses`, `militaryLosses` and the country's `people`.

### `GET /api/people`

Optional player token; `?country=` names the country, otherwise the player's capital is used.

```json
{
  "now": 1796800000,
  "country": { "id": "japan", "name": "Japan", "nameFa": "ژاپن", "flag": "🇯🇵" },
  "integrity": 5000, "maxIntegrity": 5000,
  "population": 123217342,
  "growthPerDay": -1230,
  "happiness": 44, "happinessTarget": 48,
  "casualties": 132171, "refugees": 0,
  "manpower": 985738,
  "garrison": 800,
  "inflationBp": 150,
  "domesticNews": [ { "template": "epidemic", "titleFa": "…", "effects": { "populationPct": -0.3, "happinessPct": -6 }, "endsAt": 1796900000 } ],
  "effects": { "taxPct": -15 }
}
```

## Diplomacy

A player speaks through their capital country. Trust between two countries runs -100..+100 and drifts
back toward 0 by 2 a day. Treaties (`non-aggression`, `trade-pact`, `defense-pact`, `alliance`) cost
$1M..$6M a day and need 0/10/40/60 trust; an unpaid or broken treaty costs trust (and breaking one
costs 15 world standing).

Sanctions come in 3 levels at $50M a level: every level cuts the target's income 6%, tax 4% and mood
3, for 7 days. A Security Council resolution needs 10 voters and 60% of them; one veto kills a
sanction or expulsion. `sanction` imposes a level-3 embargo, `ceasefire` ends the named country's
wars, `condemn` costs 10 standing, `aid` pays $100M, `expel` drops standing to zero.

War is declared with `POST /api/diplomacy/war-declarations`, which is public and free: no
standing and no trust lost, but the front stays closed for **24 hours** so the target can move
its batteries. Firing without a declaration is a surprise attack on a country at peace and costs
**40 standing and 40 trust**; a normal strike costs 3. Standing below 15
makes a player an outcast. Spy networks cost $10M/$30M/$80M to set up and $1.5M/$4M/$9M a day;
level 1 reports garrisons and tanks, level 2 the arsenal, level 3 intentions.

### Endpoints

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/api/diplomacy` | The player's seat: relations, treaties, sanctions, open resolutions, spy reports, standing |
| `GET` | `/api/diplomacy/relations/:a/:b` | Trust and war footing between two countries |
| `POST` | `/api/diplomacy/treaties` | `{kind, targetId}` — sign a treaty ($10M) |
| `POST` | `/api/diplomacy/treaties/:id/break` | Break a treaty (-50 trust, -15 standing) |
| `POST` | `/api/diplomacy/sanctions` | `{targetId, severity 1..3, reason}` ($50M a level) |
| `POST` | `/api/diplomacy/sanctions/:id/lift` | Lift a sanction you imposed |
| `GET` | `/api/diplomacy/sanctions` | Active sanctions, `?country=` filters |
| `POST` | `/api/diplomacy/resolutions` | `{kind, countryId?, titleFa, bodyFa}` ($10M) |
| `POST` | `/api/diplomacy/resolutions/:id/vote` | `{vote: for/against/abstain/veto}` |
| `GET` | `/api/diplomacy/resolutions` | `?open=1` for the voting ones |
| `POST`/`GET` | `/api/diplomacy/war-declarations` | `{targetId}` — an official war, free, opens in 24h; `GET` lists the clock |
| `GET`/`POST` | `/api/diplomacy/networks` | Spy networks: list, or `{targetId, level 1..3}` |

`POST /api/attacks` answers with `surprise: true` when no declaration was on file, and refuses
(400 with `secondsLeft`) while the 24-hour notice still runs. The world remembers everything in
`players.world_standing`.

## Country sheets and traits

Every country has a real sheet: land area in km², population, climate, regime, GDP per head and
region, stored in `country_profiles` (`migrations/0003_country_profiles.sql`). Population and land
are the UN / World Bank figures.

On top of that every country has exactly two **national traits** (`src/country-traits.ts`): real
advantages such as a missile industry, a merchant fleet or mountain passes. A trait is a set of
percentages on one of the levers below, and every trait is tuned to the same power budget
(`TRAIT_POWER` in `src/config.ts`), so no country starts ahead:

| Effect | What it moves |
| --- | --- |
| `incomePct` | mine income per day |
| `taxPct` | the tax the country's people pay |
| `damagePct` | damage of every missile fired by the owner |
| `interceptPct` | interceptions of the country's own air defenses |
| `armorPct` | armour of the tanks stationed in that country |
| `missileCostPct` / `defenseCostPct` | shop price of missiles / air defenses |
| `cooldownPct` | attack cooldown (negative is faster) |
| `regenPct` | integrity regenerated per day |
| `offlineCapPct` | how much offline time still earns money |
| `captureResistPct` | share of the integrity bar still standing when captured |
| `startMoneyPct` | starting money at join |

Attackers use their own capital's traits; the attacked country defends with its own sheet.

## Shop

### `GET /api/shop`

The catalog is served from the worker, so the app never hard-codes prices. The `price` is the current
market price (see `GET /api/market`), so it moves with supply, demand and inflation.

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

With a player token the same endpoint answers in the player's prices: an item a country builds at home
comes cheaper, and `basePrice` shows the catalogue figure next to it.

```json
{ "items": [{ "id": "missile_1", "price": 2490000, "basePrice": 3000000, "…": "…" }] }
```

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

No auth. All countries with their owner, current integrity (integrity slowly regenerates for owned countries) and their real sheet with both traits.

```json
{
  "countries": [
    {
      "id": "iran",
      "name": "Iran",
      "nameFa": "ایران",
      "flag": "🇮🇷",
      "ownerId": "0b0f4c8e-...",
      "ownerName": "Alireza",
      "integrity": 5000,
      "maxIntegrity": 5000,
      "profile": {
        "areaKm2": 1648195,
        "population": 91567738,
        "climate": "arid",
        "regime": "theocracy",
        "gdpPerCapita": 4503,
        "region": "middle-east"
      },
      "traits": [
        { "id": "persian-missiles", "nameFa": "توان موشکی", "descFa": "…", "effects": { "damagePct": 12 } },
        { "id": "strait-control", "nameFa": "تسلط بر تنگه", "descFa": "…", "effects": { "incomePct": 6, "taxPct": 6 } }
      ],
      "effects": { "incomePct": 6, "taxPct": 6, "damagePct": 12, "…": 0 }
    }
  ]
}
```

`effects` is the sum of the two traits, ready to use without adding anything up on the client. A country
added through the admin API has `profile: null`, no traits and neutral effects until its sheet is seeded.

### `GET /api/countries/:id`

No auth. One country, same shape without the wrapping object.

## Combat

### `POST /api/attacks`

Player auth. Optional `Idempotency-Key` header. Up to 50 missiles per attack, one attack every 30 seconds
(17% faster for a country with a fast-reaction trait).

The attacker's capital adds its `damagePct` to every warhead and its `cooldownPct` to the cooldown; the
attacked country defends with its own sheet: `interceptPct` on its air defenses, `armorPct` on the tanks
stationed there and `captureResistPct` as the share of its bar that must be emptied before it changes hands.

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
  "ownerIdAfter": "7c2e...",
  "defenderEliminated": false
}
```

How the numbers are produced, in this order:

1. **Defense.** Each defense unit stops up to its capacity of the strongest remaining missiles it can reach — a tier 1 defense only sees tier 1 missiles, a tier 3 defense sees all of them. Defenses are reusable.
2. **Tanks.** Tanks of the defender absorb what got through, 200 damage each, and are destroyed doing it.
3. **Integrity.** Remaining damage hits the country. When it falls to the capture threshold (zero for a country without resistance) `captured` is `true`, the attacker becomes the owner and integrity returns to 5000.
4. **Stock.** The launched missiles are always consumed, intercepted or not.

`defenderEliminated` is `true` when that was the defender's last country: they are removed from the
game, their inventory and battles go with them, and their token stops working.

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

## War on the ground

A country is not one health bar any more. It is provinces (`country_provinces`, seeded for all 40
countries in `migrations/0008_war.sql` with their real regions, share of the population and economic
weight), and every province holds the infrastructure a war aims at in `country_assets`: one
`refinery` where the country pumps oil, `capital` plus `airport` in the seat of government, and for
every province a `power-plant` and a barracks. On top of that a country fields at least 15 barracks
and 20 centres, and every one of them sits inside its own border on a spot of its own
(`migrations/0018_site_layout.sql`, generated by `scripts/build-site-layout.mjs`). Ports are the real
ones: two to four per coastal country, each on its own coast, and none at all for a landlocked one.
Health runs 100 down to 0 and stays there until someone pays to rebuild it.

### `GET /api/countries/:id/provinces`

Public. The provinces of one country with their people, the soldiers who would defend them, who
occupies them now, and the health of every asset.

```json
{
  "countryId": "iran",
  "provinces": [
    {
      "id": "tehran",
      "nameFa": "تهران",
      "isCapital": true,
      "weight": 9,
      "population": 16482000,
      "garrison": 59335,
      "occupiedBy": null,
      "occupiedByName": null,
      "assets": [
        { "id": "iran-tehran-barracks", "kind": "barracks", "nameFa": "پادگان تهران", "health": 100, "destroyed": false },
        { "id": "iran-tehran-capital", "kind": "capital", "nameFa": "کاخ حکومت تهران", "health": 100, "destroyed": false }
      ]
    }
  ]
}
```

The garrison is the province's own adults under arms (`MANPOWER_SHARE × GARRISON_READINESS`), raised
by a standing barracks and by the capital's prepared defences.

### `POST /api/attacks` with `targets`

The same attack as above, with an optional `targets` list. Every missile that gets through the
batteries and the tanks is aimed at one of the targets in order (the list is cycled when there are
more missiles than targets); each takes `damage / ASSET_DAMAGE_PER_MISSILE` health points — 10 for an
M1, 33 for an M2, 83 for an M3.

```json
{
  "countryId": "iraq",
  "missiles": [{ "itemId": "missile_1", "quantity": 4 }],
  "targets": [{ "kind": "refinery" }, { "provinceId": "baghdad", "kind": "power-plant" }]
}
```

The response carries the ordinary battle fields plus `targets`, one entry per asset that was hit:

```json
{
  "targets": [
    { "assetId": "iraq-eastern-refinery", "kind": "refinery", "nameFa": "پالایشگاه شرقیه",
      "provinceId": "eastern", "healthBefore": 100, "healthAfter": 60, "destroyed": false }
  ]
}
```

A hit refinery cuts mine income by up to 30%, a destroyed power plant cuts tax by 25% and mood by 12,
a broken port or airport takes 30% off the country's interception, damaged barracks weaken every
garrison by up to 35%, and rubble in the capital adds up to 60% more civilian deaths per strike. All
of it lands on the owner of the country through `GET /api/me` (`war`) and `accrueIncome`. The whole
country-wide barrage without `targets` behaves exactly as before.

Beyond the battle, the centres are the country's services, and `GET /api/countries/:id/sites`
returns them as `services`:

- every standing centre pays `incomePerDay` (from a capital's 900k to a refinery's 1.4M, weighted by
  health), which is the `siteIncomePerDay` of `GET /api/me`;
- no refinery, no oil: extraction stores oil × the refinery share; a half-wrecked refinery stores half;
- no factory, no production: the lines' daily progress is multiplied by the factory share;
- no university, no research: the programme pays nothing and makes no progress;
- water, hospitals, telecom, universities, rail, airports, the capital and the dam each add mood
  points when they fall (up to `SERVICE_MOOD_FLOOR`, −60, in total);
- sea cargo needs a standing port at both ends and air cargo a standing airport at both ends — a
  country whose harbours are rubble trades no goods by sea and lands no carrier group, even when the
  sea route itself exists; land convoys are untouched;
- a dam that goes from standing to rubble floods: `population × 0.0015` dead downstream, 8 mood
  points, and a flood headline.

Civilian deaths around the targets are added to the battle's `civilianLosses`, and a strike or battle
that kills a large share of a nation (`WAR_CRIME_SHARE`, 0.5%) is recorded as a war crime: world
standing falls, the attacker's own people lose 8 mood, and twice that share (`ATROCITY_SHARE`, 2%)
also brings a Security Council sanction on the country attacked.

### `POST /api/invasions`

Player auth, `Idempotency-Key` supported. Ground war: only soldiers take land. The attacker sends
`soldiers` from its own people (`MANPOWER_SHARE` of the home country's population can be called up) and
`tanks` from its depots (`tank_1`, 400 soldiers of assault strength each). The defender answers with
the province garrison plus any tanks its owner still has.

```json
{ "countryId": "kuwait", "provinceId": "capital", "tanks": 2, "troops": 80000 }
```

```json
{
  "id": "inv_lx2k_9a1b",
  "at": 1796730512,
  "country": { "id": "kuwait", "name": "Kuwait", "nameFa": "کویت" },
  "province": { "id": "capital", "nameFa": "العاصمه" },
  "won": true,
  "attackerTroops": 80000,
  "defenderGarrison": 11037,
  "attackerPower": 80800,
  "defenderPower": 11037,
  "tanks": 2,
  "tanksLost": 1,
  "attackerLosses": 2694,
  "defenderLosses": 7726,
  "civilianLosses": 4914,
  "occupied": true,
  "countryCaptured": false
}
```

`won` is `attackerPower / (attackerPower + defenderPower) >= INVASION_WIN_RATIO` (0.55) — no dice. A
won battle marks the province `occupied_by` the attacker and keeps it until the country changes hands.
When **every** province of a country is occupied by the same player, the country is handed over:
owner, full integrity, provinces cleared, the defender's `attacks_lost` incremented and, if that was
their last country, removed from the game. Both sides bury their dead in `country_people`, and the
civilians of the province are counted against the attacker (same war-crime rules as above).

Errors: `400` without a tank, without `INVASION_MIN_TROOPS` soldiers, for more soldiers than you can
call up or more tanks than you own, and for your own country or one you already hold; `404` for an
unknown country or province; `409` for a province your troops already hold.

### `POST /api/infrastructure/repair`

Player auth. Rebuilds an asset in a country you hold: `{ "assetId": "iran-tehran-power", "points": 25 }`
(`points` optional, capped at 25). Costs `points × $500,000`.

```json
{ "assetId": "iran-tehran-power", "nameFa": "نیروگاه تهران", "healthBefore": 40,
  "healthAfter": 65, "points": 25, "cost": 12500000, "money": 487500000 }
```

Errors: `404` when the asset is not in a country you own, `409` when it is already whole, `400` when
the balance cannot pay.

### `GET /api/war`

Player auth. Everything a commander needs: the provinces of the countries held (`provinces`), the
land occupied in other countries (`occupied`), the daily `tribute` those provinces pay, the war crimes
on record (`crimes`) and the last 20 ground battles (`invasions`).

```json
{
  "occupied": [{ "countryId": "kuwait", "countryName": "کویت", "provinceId": "capital",
    "nameFa": "العاصمه", "since": 1796730512, "garrison": 11037 }],
  "tribute": { "perDay": 7426190, "provinces": [{ "countryId": "kuwait", "provinceId": "capital",
    "nameFa": "العاصمه", "perDay": 7426190 }] },
  "crimes": [{ "kind": "atrocity", "countryId": "iraq", "civilianDeaths": 1000000,
    "shareBp": 232, "at": 1796730512 }]
}
```

Tribute is `TRIBUTE_DAILY_BP` (0.01%) of the occupied province's wealth a day and is credited with
the rest of the income; `GET /api/me` reports it as `tributePerDay`.

## World events

The event engine (`src/event-catalogue*.ts` hold the stories, `src/services/events.ts` the rules)
files what the world throws at a country: earthquakes, floods, droughts, heatwaves, wildfires,
volcanic eruptions, tsunamis, blizzards, landslides, outbreaks, pandemics, elections, coups, protests,
corruption, separatism, refugee waves, mineral and oil finds, harvests, currency crashes, bank runs,
tech booms, tourist seasons, brain drain, ageing, cyber attacks, constitutional crises, foreign
investment, returning refugees, and world-wide shocks (recession, oil price, climate summit, solar
storm, food crisis, AI boom, a global sports festival).

Every template carries the real condition that makes it possible — a fault belt (`iran`, `japan`,
`turkey`…), a monsoon or desert climate, a densely populated country, a democracy for elections, a
poor country for cholera, a coastline for a tsunami, the season (July for a heatwave in Iran, January
for Australia). `match` is the only gate: if the world does not fit, the event cannot happen.

Each event lands with an immediate effect — `populationPct` killed, `moneyPct` off the treasury,
health points off every asset, defence integrity, mood, inflation, world standing — and stays open for
`EVENT_RESPONSE_WINDOW_SECONDS` (3 days) with 1–3 answers, each with a price and a consequence. The
engine files a world event every 3 days and reaches each owned country about once a day, always the
two countries that waited longest first (`tickEvents`, called from the daily economy tick). Every
template has its own cooldown per country, so the same earthquake cannot return next week.

### `GET /api/events`

Player auth. Refreshes the daily tick and returns the desk:

```json
{
  "world": [],
  "country": [
    {
      "id": "ev_m4x2kq7a",
      "template": "virus-outbreak",
      "kind": "health",
      "scope": "country",
      "countryId": "iran",
      "severity": 2,
      "titleFa": "شیوع ویروس",
      "bodyFa": "ویروسی واگیر در ایران شایع شد؛ بیمارستان‌ها پر شدند و بازارها خلوت.",
      "effects": { "populationPct": -0.02, "happiness": -8, "moneyPct": -0.8 },
      "choices": [
        {
          "id": "vaccine",
          "labelFa": "ساخت پادزهر و واکسن",
          "descFa": "سرمایه‌گذاری روی آزمایشگاه؛ بعد از ساخت، واکسن را به کشورهای درگیر هم می‌فروشی.",
          "costPct": 6,
          "outcomeFa": "واکسن ساخته شد و به کشورهای همسایه فروش رفت؛ کشور از این بحران سود هم کرد.",
          "effects": { "moneyPct": 10, "happiness": 7, "standing": 4 }
        },
        { "id": "quarantine", "labelFa": "قرنطینه سراسری", "costPct": 1.5, "…": "…" },
        { "id": "none", "labelFa": "بی‌تفاوتی", "…": "…" }
      ],
      "startedAt": 1796730512,
      "expiresAt": 1796989712,
      "resolvedAt": null,
      "answered": false
    }
  ],
  "recent": []
}
```

`answered` tells the player whether they already replied; `recent` holds the last 15 events on record.

### `POST /api/events/:id/respond`

Player auth, `Idempotency-Key` supported. Body `{ "choiceId": "vaccine" }`. The price is
`cost + costPct% of the treasury`, taken before the answer's effects land: paying 6% for the labs and
then selling the vaccine for 10% of the treasury leaves the country richer, with better mood and
standing.

```json
{
  "eventId": "ev_m4x2kq7a",
  "choiceId": "vaccine",
  "outcomeFa": "واکسن ساخته شد و به کشورهای همسایه فروش رفت؛ کشور از این بحران سود هم کرد.",
  "cost": 30000000,
  "effects": { "moneyPct": 10, "happiness": 7, "standing": 4 },
  "money": 520000000
}
```

A country event closes once answered (`resolvedAt`, `resolvedBy`) and then appears under `recent`. A
world event is answered country by country: every player may reply once, each to its own country
(effects are computed per country, so an oil shock enriches exporters and hurts importers in the same
tick).

Errors: `404` for an unknown event, `409` for one already answered or past its window, `403` for an
event in a country you do not hold, `400` for an answer that is not on the list, `402` when the
treasury cannot pay.

## Statecraft: parliament, alliances, blackmail, cyber

### `GET /api/dashboard`

The whole state tab in one request, so opening it costs one quota unit instead of eleven: the
parliament, the alliances, the blackmail desk, the cyber menu, diplomacy, the bank, the market, the
people and the tax preview, under those keys. Blocks the player cannot see (no capital, no diplomacy,
a loan desk that fails) come back as `null` instead of failing the whole response.

```json
{
  "parliament": { "countryId": "iran", "seatsTotal": 100, "parties": [] },
  "blocs": { "blocs": [], "mine": null },
  "demands": { "…": "demandDesk" },
  "cyber": { "operations": [{ "id": "…", "titleFa": "…", "chance": 0.4, "cost": 12 }] },
  "diplomacy": { "country": "iran", "worldStanding": 0, "relations": [] },
  "bank": { "money": 750000000, "debt": 0 },
  "market": { "inflationBp": 150, "items": [] },
  "people": { "population": 123217342, "happiness": 44 },
  "tax": { "…": "taxPreview" }
}
```

Each block is the body its own endpoint returns, so `GET /api/parliament`, `/api/bank`, `/api/people`
and the rest still answer exactly the same and can be used on their own.

### `GET /api/parliament` or `GET /api/parliament/:countryId`

The chamber: parties and their seats (always 100), the mood, the laws on the books, and the laws
still on the table. Seats drift when the people are unhappy: anger moves benches to the opposition.

```json
{
  "countryId": "iran", "countryName": "ایران", "regime": "theocracy", "happiness": 58, "seatsTotal": 100,
  "parties": [{ "id": "conservative", "nameFa": "محافظه‌کاران", "seats": 48 }],
  "laws": [{ "id": "…", "lawId": "healthcare", "status": "passed", "votesFor": 100, "votesAgainst": 0 }],
  "catalogue": [{ "id": "tax-cut", "titleFa": "کاهش مالیات", "costPct": 1.5, "appeal": 0.45 }]
}
```

### `POST /api/laws`

```json
{ "lawId": "healthcare" }
```

Ten laws: `tax-cut`, `fiscal-discipline`, `education`, `healthcare`, `conscription`, `labor-reform`,
`green-energy`, `deregulation`, `press-freedom`, `surveillance`. Each costs a campaign fee, is voted
bench by bench, and needs 51 seats. A passed law repeals the same law passed before it, and pays its
effects every day (tax, income, manpower, research, happiness) until something replaces it.

### `GET /api/laws/bonus`

The daily pull of every law in force: percentages plus the list of active law ids.

### `GET /api/blocs`, `POST /api/blocs`, `POST /api/blocs/:id/join`, `POST /api/blocs/:id/leave`

An alliance costs 40M to found and holds between 2 and 8 members; `kind` is always `defense`.
Joining needs trust of 80 or more with **every** current member (otherwise `409`). The benefits only
switch on once the alliance has two members.

Once it is active:
- A missile aimed at a member is engaged by the air defence of the other members whose ground the
  missile crosses, on top of the target's own batteries.
- When a member is attacked, every other member fires 50% of its missile silo at the attacker
  automatically (those volleys skip the normal cooldown).
- A ground invasion of a member pulls in allied tank support, which adds to the defender's power.
- Attacking a fellow member expels the attacker from the alliance and costs 50 trust.
- Every member gains 10 trust per 24 hours.

Walking out costs 12 standing.

### `GET /api/radars`, `POST /api/radars`

An early warning radar costs 80M, sees 1,500 km, and may stand anywhere inside a border the player
holds — their own country, or an ally's while the alliance is active. Four per country.

```json
{ "lat": 35.7, "lon": 51.4, "defenseItemId": "defense_3" }
```

The point must fall inside one of the allowed borders (`400` otherwise), and the treasury has to
carry the price (`402`). `GET` returns the price, the range, the allowed countries, the battery
types, and the dishes already standing.

From then on, any missile whose path crosses the circle **and whose target is the owner's country**
is met by batteries the station buys itself: enough of the chosen type to stop the salvo, capped at
100 missiles per strike, and never more than the owner's balance allows. The purchase is real — the
money leaves the treasury, the batteries land in the inventory, and a battery lost in that battle is
lost from the shelf like any other. The battle record carries `radar: { units, spent }`.

### `GET /api/demands`, `POST /api/demands`, `POST /api/demands/:id/answer`, `POST /api/tributes/collect`

Blackmail replaces the peace table. A demand is not an offer: a country names a price in money,
crude, or both, per day, for a number of days (up to 30), and the weaker side either starts paying
or the two go to war.

```json
{ "toPlayerId": "9b1f…", "terms": { "moneyPerDay": 2000000, "oilPerDay": 0, "days": 5 } }
```

Caps are 50M in money and 2,000 barrels of crude a day. A demand lapses after seven days.
`POST /api/demands/:id/answer` takes `{"answer":"pay"}` or `{"answer":"refuse"}`: paying books the
daily tribute (money and crude leave the payer, land on the demander, every day until the days run
out); refusing declares war on the blackmailer without any standing cost to them — the declaration
is the answer. Only the target may answer (`409` otherwise). A payer who cannot pay loses 10
standing. `GET` returns `demands` (what I asked of others) and `demandsToMe` (what was asked of me,
still open); `POST /api/tributes/collect` runs the daily payments on demand.

### `POST /api/cyber`

```json
{ "targetCountryId": "japan", "kind": "sabotage" }
```

Three operations — `sabotage` (integrity), `propaganda` (happiness), `election` (the target
government's standing and treasury). Each needs the `cyber-warfare` research, costs 12M to 40M, and
has a two-day cooldown. One job in four is traced: the attacker loses 15 standing.

### `GET /api/geo/:from/:to`

Great-circle distance between two capitals, the number a ground invasion is judged against.

```json
{ "from": "iran", "to": "japan", "distanceKm": 7661 }
```

## Industry: commodities, lines and research

### `GET /api/trade` — the board

The commodity exchange. There is no selling to "the world": every trade needs another player on the
other side. The world price (`price = base × (demand/supply)^0.5`, clamped to 0.6×–2.5×, then moved
by active world news such as an oil shock or a harvest failure) sets the reference, and each
commodity keeps the price of its last trade. Prices walk toward the new equilibrium each hourly
survey instead of jumping.

The response holds each commodity's quote (`worldPrice`, `changePct`, `supply`, `demand`,
`production`, `holding`, `lastPrice`, `lastTradeAt`), every open request of other players in
`requests`, your own open `orders`, your `trades`, the public `tape`, and your `money`, `escrow`,
`ordersMax` and `modes`.

### `POST /api/trade/orders`

```json
{ "commodityId": "oil", "side": "sell", "quantity": 200, "price": 82, "modes": ["sea", "air"] }
```

Files a request. `modes` lists every route the requester will accept (`sea`, `land`, `air`, any mix)
and the other side picks one when accepting; a single `mode` is still taken for older clients. When the
board is read, each request also carries `options`: one entry per named route with `ok`, a Persian
`reasonFa` when the route cannot carry the load between the two countries, and the freight estimate. A sell
request takes the goods out of the warehouse at once; a buy request takes `price × quantity` out of
the treasury into escrow. The request then waits in `requests` until another player accepts it. Limits:
12 open requests per player, 10,000 units per request, and a price between 20% and 500% of the world
quote.

### `POST /api/trade/orders/:id/accept`

```json
{ "quantity": 100, "mode": "air" }
```

Accepts all or part of somebody else's request at its price. The accepter is the buyer of a sell
request and the seller of a buy request: money leaves the buyer's treasury, goods leave the seller's
warehouse, and a shipment is dispatched from the seller's country to the buyer's. `mode` must be one
of the `modes` the requester named — `sea` needs a shore at both ends, `land` needs the two countries
to touch, `air` always flies; leaving it out takes the requester's first pick, and any other choice is
refused with a message. A load larger than one hold sails in several convoys (600/150/30). Money stays
in escrow until the cargo lands, when the buyer's warehouse fills and the seller is paid
`value − 2% fee − freight`. Freight is a share of the cargo value that grows with the route distance,
so it never swallows the load. Part of a request may be accepted and the rest left open; a request
past 500% or below 20% of the world quote is refused.

### `POST /api/trade/orders/:id/cancel`

Cancels an open or partially filled request and returns its escrow — money for a buy, goods for a sell.

### `GET /api/industry`, `POST /api/production`

```json
{ "itemId": "missile_1" }
```

A production line turns money into hardware every day: `missile_1` 6/day, `missile_2` 3, `missile_3`
1, `defense_2` 2, `tank_1` 1. Six lines per player; setting one up costs three units of the item. Every
unit built also eats steel, explosives, ammunition and parts from the warehouse, which
`GET /api/industry` reports per line as `inputs` (`units` wanted, `have` in stock); a short warehouse
pauses the line exactly like an empty treasury.

### `POST /api/factories`

No body. `35,000,000` from the treasury raises one factory, up to 14 a country. The site appears at a
random point inside the country's own border, in the province nearest to it, with full health. It counts
as one of the country's important centres from then on: it pays income and can be hit by a missile.

```json
{ "factory": { "id": "iran-factory-...", "nameFa": "کارخانه فولادسازی اصفهان", "provinceFa": "اصفهان",
  "lat": 30.664, "lon": 51.482, "health": 100, "destroyed": false },
  "spent": 35000000, "centers": 44,
  "sheet": { "price": 35000000, "max": 14, "count": 4, "standing": 4, "sites": [] } }
```

### `GET /api/research`, `POST /api/research`

```json
{ "techId": "cyber-warfare" }
```

Six programmes: `missile-guidance` (+20% missile damage), `armor-plating` (+25% tank defence),
`radar` (+15% interception), `logistics` (halves the distance penalty), `cyber-warfare` (unlocks the
cyber desk), `war-economy` (+30% production). Research burns 25M a day and finishes in four days.

## Leaderboard

### `GET /api/leaderboard`

No auth. The 50 richest players.

```json
{ "entries": [{ "id": "7c2e...", "name": "Reza", "money": 480000000, "countries": 1, "attacksWon": 0 }] }
```

## Admin

Everything under `/api/admin` needs the `ADMIN_TOKEN` secret. Without that secret the API answers `403` instead of half-working.

### `POST /api/admin/countries`

```json
{ "name": "Persia", "nameFa": "پارس", "flag": "🏛️" }
```

`id` is optional (slug of the name by default). Answers `201` with the created row, `409` when the id exists.

### `GET /api/admin/overview`

```json
{ "players": 12, "countries": 40, "owned_countries": 12, "accounts": 14, "battles": 27 }
```

## Rooms

A room is a world of its own: its countries are copies of the free map with ids like `48213.iran`, so every table that keys on a country id keeps working. Every route below needs the session cookie (`ww_session`) or a Bearer token.

- `GET /api/rooms` — `{ screen, room, rooms }` where `screen` is `rooms` (the list), `lobby` (a room waiting to start) or `game` (a running game the player can continue). `rooms` holds the public rooms still in the lobby.
- `POST /api/rooms` — `{ name, visibility, countryMode, password?, capacity? }`. `visibility` is `public` or `private` (a password of at least 4 characters), `countryMode` is `random` (the widest and strongest countries are drawn for the seats at start) or `choose` (each new seat lands on the strongest free country and the owner may move it). `capacity` is 5 to 40. Answers `201` with `{ code, room }`.
- `GET /api/rooms/:code/peek` — public facts for the code search: `{ code, name, visibility, status, members, capacity, needsPassword }`.
- `POST /api/rooms/:code/join` — `{ password }`; `403` for a wrong password, `409` for a full, started or already-joined room.
- `GET /api/rooms/:code` — the room page: `room`, `seat`, `countries` (strongest first, with `takenBy`), `messages`, `canStart`, `startProblem`.
- `POST /api/rooms/:code/seats/:accountId/country` — the owner of a `choose` room hands a seat its country.
- `POST /api/rooms/:code/start` — every seat gets a player and a country of its own (at least 5 commanders); the account then plays that commander. A random room deals any countryless seat at this moment, so it never waits for a manual draw.
- `POST /api/rooms/:code/draw` — owner only, random rooms only, before the start: deals the widest and strongest countries of the room to the seats at random (a fresh draw discards the old one) and returns the room detail.
- `POST /api/rooms/:code/messages` and `GET /api/rooms/:code/messages?after=<unix>` — the room chat, 400 characters a message, open while the game runs too. Every message carries `{ id, accountId, name, countryName, flag, body, createdAt, mine }`; `countryName` and `flag` are the country its writer held, so the in-game chat can label each bubble, and are `null` for messages from someone without a country.
- `POST /api/rooms/leave` — leaves the lobby; the owner leaving closes the room and drops its copy of the map.

## Retries and idempotency

`POST /api/shop/buy` and `POST /api/attacks` accept an `Idempotency-Key` header. The same key with the same body returns the original answer and does not charge money or spend missiles twice, which matters on a flaky mobile connection. The same key with a different body answers `409`.

## Client flow for the mobile app

1. `GET /api/shop` and `GET /api/countries` on start — nothing secret.
2. Sign in: open the app's sign-in page, which sends the player to Google (`GET /api/auth/google/start`), then to the password step (`POST /api/auth/complete`). A native app can open the same URL in a browser and keep the returned `token` in secure storage.
3. `GET /api/me` on every screen that shows money, income or countries.
4. `POST /api/shop/buy` for purchases, `POST /api/attacks` to fire, `GET /api/attacks` for the report list.
