# world-war

Backend and frontend of the class World War game, running as a [Cloudflare Worker](https://developers.cloudflare.com/workers/) with D1 as the database. Players sign in with Google, choose a password, get a free country and $500,000,000, buy mines, missiles, air defenses and tanks, and attack each other to take countries.

The same worker serves the game at `/` and the owner panel at `/admin`: both pages ship inside the bundle with their styles and scripts inline, so a deploy is the whole release. Every rule of the game is enforced on the server, never on the device.

## Requirements

- Node.js LTS and npm
- A Cloudflare account with a D1 database (free plan is enough to start)
- `npx wrangler login` once

## First deploy

```bash
npm install

# 1. create the database, then copy the printed database_id into wrangler.jsonc
npx wrangler d1 create world-war

# 2. create the tables and seed the 40 countries on the real database
npx wrangler d1 migrations apply world-war --remote

# 3. required before the panel opens: the owner secret
npx wrangler secret put ADMIN_TOKEN

# 4. Google sign-in: the client id and secret from the Google Cloud console
#    (Authorized redirect URI: https://<worker-host>/api/auth/google/callback)
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET

# 5. publish
npx wrangler deploy
```

Every later change is the same loop: `git pull`, `npm run deploy`.

## Local development

```bash
npx wrangler d1 migrations apply world-war --local
npm run dev -- --var ADMIN_TOKEN:dev-token --var GOOGLE_CLIENT_ID:dev-id --var GOOGLE_CLIENT_SECRET:dev-secret
```

The game answers on http://localhost:8787, the panel on http://localhost:8787/admin. The local database lives in `.wrangler/state` and is separate from production. Google refuses a `localhost` redirect URI unless you add it to the client, so local sign-in normally fails at Google's screen; the rest of the game works and the tests mock the token endpoint.

## The web app

- `/` is the game: a gate with «ورود با گوگل» (and a password form for returning players), then a five-slot dock — command (balance, live income, own countries), the raised strike button on the map, war, shop, and a «بیشتر» sheet holding state, industry, events and the leaderboard. The wallet and the daily income stay in the top bar on every screen. Persian, right to left, mobile first from 360 px, with loading skeletons, empty views and errors that can be retried.
- `/admin` is the owner panel: overview counters and adding countries. It is `noindex`, and the owner secret stays in the browser's local storage.
- Both pages are rendered by `src/routes/ui.ts` from the strings in `src/ui/`. Colours, type and spacing come from the tokens in `src/ui/base-css.ts`; there is no second build step, no CDN and no external font.

The panel opens with the `ADMIN_TOKEN` secret and nothing else: the code lives in the worker's secrets, not in this repository. A deploy without it answers `403` until you run `npx wrangler secret put ADMIN_TOKEN`, which also means a stranger cannot take the panel over by reading the source.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local server with hot reload (`wrangler dev`) |
| `npm test` | Vitest suite, 33 tests running against a real D1 inside the Workers runtime |
| `npm run deploy` | Publish to Cloudflare (`wrangler deploy`) |
| `npm run cf-typegen` | Regenerate `worker-configuration.d.ts` after changing bindings |

## How the game works

- **Joining.** The player signs in with Google, picks a password and a commander name, and gets a free country plus $500,000,000; the account, the password hash and the session live in `accounts` and `sessions` (`migrations/0025_accounts.sql`, `src/services/accounts.ts`). A returning player signs in with Google or with the password form, and every device gets its own 30-day session.
- **Country sheets.** Every country carries its real land area, population, climate, regime and GDP per head (`country_profiles`, seeded by `migrations/0003_country_profiles.sql`) plus exactly two national traits (`src/country-traits.ts`): 80 advantages such as a missile industry, a merchant fleet or mountain passes. Every trait is tuned to the same power budget (`TRAIT_POWER`), so no country starts ahead.
- **Tax.** Every person pays the same cents a day (`players.tax_rate_cents`, default 2, player policy via `POST /api/policy/tax`), so the takings follow the population: Iran ~$1.9M a day, Singapore ~$117k.
- **Money and the market.** Mines pay continuously, credited the moment the balance is read. Prices are not fixed: each purchase takes stock off the world market and adds demand, production refills the shelves, and the price comes home on its own (`src/services/market.ts`, `GET /api/market`).
- **Inflation.** World Bank loans and unpaid salaries are new money; the share they add to the money supply becomes inflation in basis points and lifts every price until it fades (`INFLATION_*` in `src/config.ts`).
- **World Bank.** Credit for ninety days of income (capped at $3B), daily interest from 0.30% up to 1.20% as the line is used, `POST /api/bank/borrow` and `POST /api/bank/repay`; the oldest loan is repaid first.
- **Army salaries.** Every missile, battery and tank costs money every day (a D3 battery $1.5M, a tank $250k, an M1 $40k). If the balance cannot pay, the shortfall becomes debt instead of free units (`UPKEEP_PER_DAY` in `src/config.ts`).
- **Shop.** Missiles M1/M2/M3 deal 120/400/1000 damage. Air defenses D1/D2/D3 stop 15/30/50 incoming missiles per battle. Tanks absorb 200 damage each. A signed-in player sees their own prices on top of the market: a country that builds its own missiles pays 17% less for them.
- **Attacks.** A player sends up to 50 missiles at any country they do not own. The attacker's capital adds its damage trait to every warhead; the attacked country defends with its own sheet. Defenses stop the strongest missiles they are able to reach (a D1 only stops tier 1 missiles), tanks absorb the damage that gets through and are destroyed doing it, and the rest hits the country's integrity (5000).
- **Capturing.** A country whose integrity falls to its capture threshold changes owner and returns to full integrity; a country with a resistance trait falls before its bar is empty. The defender keeps their money and their other countries — but losing the last country ends their game and removes them.
- **Cooldown.** One attack every 30 seconds, enforced by the server. Missiles are spent on launch; defenses are reusable.
- **People.** Every country has live people in `country_people` (`GET /api/people`): population from its real-world figure, births and deaths that follow its wealth, a mood that drifts toward its regime minus taxes and inflation, war dead, refugees and manpower. Tax follows the people left and their mood; below the revolt line the country loses integrity. Every strike kills civilians in proportion to the damage and the crews of the tanks and batteries it burns, a landed 10% strike takes a battery with it, and a captured country loses its garrison — the battle response reports `civilianLosses` and `militaryLosses`.
- **Diplomacy.** Trust -100..+100 between every pair of countries, four treaty kinds with daily upkeep, three-level sanctions that cut income, tax and mood, a Security Council of 10 with 60% majority and vetoes, official war declarations versus surprise attacks (-8 vs -25 world standing), and three levels of spy networks with daily bills. All of it on `/api/diplomacy*` (`migrations/0007_diplomacy.sql`).
- **World events.** A daily engine (`migrations/0009_events.sql`, `src/services/events.ts` and the three `src/event-catalogue*.ts` files) files 41 disasters, crises, elections, outbreaks, booms and world shocks, each gated by the real condition that makes it possible — a fault line, a monsoon climate, a democracy, a poor country, the season. Every event lands with an immediate effect, stays open for three days and offers answers with a price and a consequence (build the vaccine for 6% of the treasury and sell it abroad for 10%; rebuild the flood levees; prosecute the ministers). The same event cannot hit the same country again before its cooldown, and each country is reached about once a day. `GET /api/events`, `POST /api/events/:id/respond`.
- **Centres as services.** The sites are not scenery: they are what the country runs on (`src/services/infrastructure.ts`). Every standing centre pays its country every day — ports, refineries, plants, airports, factories, hospitals, universities and the rest — and that is the `siteIncomePerDay` on `GET /api/me`. No refinery means no oil in the warehouse, no factory stops the production lines, no university stops research, and everything from water and hospitals to rail, telecom and the capital pulls the mood down while it is dark (up to −60). Sea cargo and carrier landings need a standing port at both ends, air cargo a standing airport; without one the country is cut off from that route entirely. A dam broken by a missile floods: the water kills `population × 0.0015` downstream and costs the government 8 mood points.
- **Real war.** Every country is split into its real provinces (245 of them, `migrations/0008_war.sql`), each with a share of the population, an economic weight, a garrison drawn from its own adults and infrastructure in `country_assets`: a power plant and a barracks in every province, the government and airport in the capital, and a country that always fields at least 20 centres and 15 barracks. Every point sits inside its own border on a spot of its own — laid out by `scripts/build-site-layout.mjs` into `migrations/0018_site_layout.sql` — and the ports are the real ones, two to four on the coast of each coastal country and none for a landlocked one. A strike can name what it aims at (`targets` in `POST /api/attacks`); broken assets keep cutting income, tax, mood, interception and garrison strength until the owner pays to rebuild them (`POST /api/infrastructure/repair`). Only ground troops take land: `POST /api/invasions` sends soldiers and tanks province by province, the garrison and its barracks defend, a won battle occupies the province, and only when every province has fallen does the country change hands. Occupied land pays tribute every day, and killing too many civilians costs world standing — twice that share brings a Security Council sanction.
- **News.** 33 stories in `src/news-catalogue.ts`: oil shocks, chip shortages, sanctions, droughts, earthquakes, strikes, coups, a war economy. A world story touches everyone (income, taxes, upkeep, prices, inflation, even the damage a warhead does); a country story touches only the country it names. New stories are filed every few hours, expire on their own and cap at three world and six country stories; `GET /api/news` lists what is running and what it does to your own country (`news_events`, `migrations/0005_news.sql`).

- **Parliament and laws.** Every country has a chamber of 100 seats split between liberal, conservative, nationalist, religious and technocrat benches, and the split drifts with the people's mood. Ten laws cost a campaign fee and are voted bench by bench against the 51-seat line; a law that passes pays its effect every day — tax, income, manpower, research, happiness — until something replaces it (`src/services/statecraft.ts`, `POST /api/laws`).
- **Alliances, blackmail and cyber.** Blocs cost 40M, hold six members and come in defensive and economic kinds; a defensive pact drags every member into a war the day one of them is invaded. There is no peace table any more: strength is answered with blackmail — a country names a daily price in money or crude for up to thirty days, and the other side pays it or gets a war declaration with no standing lost by the blackmailer; a payer who cannot pay loses 10 standing. Cyber sabotage, propaganda and election meddling need the `cyber-warfare` programme, cost money and have one chance in four of being traced (`GET /api/demands`, `POST /api/cyber`).
- **Commodities, production and research.** Oil, gas, wheat, gold and rare earths trade at a world price that follows supply and demand; a country's own ground fills its warehouse every day and selling is what pays. Production lines turn money into missiles, batteries and tanks without a shop in between, and six research programmes — missile guidance, composite armour, phased radar, logistics, cyber warfare, war economy — change how every shot and every march lands (`src/services/industry.ts`, `GET /api/trade`, `POST /api/research`).
- **Distance.** Every capital has real coordinates, so an invasion is judged against the great-circle distance it has to cross: twelve thousand kilometres costs a quarter of the attacking army's punch, and the `logistics` programme halves it. A defensive pact answers the same day, and the invasion report tells the player how far the army marched (`GET /api/geo/:from/:to`).

All numbers live in [src/config.ts](src/config.ts): change a price, a damage value or the starting money there, deploy, and the API follows. The traits themselves are in [src/country-traits.ts](src/country-traits.ts).

## API

The full reference with request and response examples is in [API.md](API.md).

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | – | Health check that touches the database |
| `GET` | `/api/auth/google/start` | – | Send the browser to Google's consent screen |
| `GET` | `/api/auth/google/callback` | – | Google's return trip: signs in, or asks for a password |
| `POST` | `/api/auth/complete` | ticket | Set the password, create the player and sign in |
| `POST` | `/api/auth/password` | – | Sign in with email and the chosen password |
| `GET` | `/api/auth/session` | player | The signed-in account and player |
| `POST` | `/api/auth/logout` | player | Drop this device's session |
| `GET` | `/api/me` | player | Balance, income, countries, inventory |
| `GET` | `/api/shop` | – | Catalog |
| `POST` | `/api/shop/buy` | player | Buy an item |
| `GET` | `/api/countries` | – | The map with owners |
| `GET` | `/api/countries/:id` | – | One country |
| `POST` | `/api/attacks` | player | Launch missiles |
| `GET` | `/api/attacks` | player | Battle reports |
| `GET` | `/api/countries/:id/provinces` | – | Provinces, garrisons and infrastructure |
| `POST` | `/api/invasions` | player | Storm one province with troops and tanks |
| `POST` | `/api/infrastructure/repair` | player | Rebuild what was hit |
| `GET` | `/api/war` | player | Provinces, occupations, tribute and war crimes |
| `GET` | `/api/events` | player | Open events and the answers they offer |
| `POST` | `/api/events/:id/respond` | player | Answer an event: pay, choose, close it |
| `GET` | `/api/parliament` | player | The chamber, its seats and the laws in force |
| `POST` | `/api/laws` | player | Put a law to the vote |
| `GET` | `/api/blocs` | player | Alliances and their members |
| `POST` | `/api/blocs` | player | Found an alliance |
| `POST` | `/api/blocs/:id/join` · `leave` | player | Join or walk out |
| `GET` | `/api/demands` | player | Blackmail demands and daily tribute |
| `POST` | `/api/demands` | player | Name a price in money or crude |
| `POST` | `/api/demands/:id/answer` | player | Pay the demand or refuse and fight |
| `POST` | `/api/cyber` | player | Sabotage, propaganda or election meddling |
| `GET` | `/api/trade` | player | World prices and your own output |
| `POST` | `/api/trade` | player | Buy or sell a commodity |
| `GET` | `/api/industry` | player | Production lines and their progress |
| `POST` | `/api/production` | player | Build a production line |
| `GET` | `/api/research` | player | The research tree |
| `POST` | `/api/research` | player | Start a programme |
| `GET` | `/api/geo/:from/:to` | – | Distance between two capitals |
| `GET` | `/api/leaderboard` | – | Richest players |
| `POST` | `/api/admin/countries` | admin | Add a country |
| `GET` | `/api/admin/overview` | admin | Counters for the dashboard |

Player calls send `Authorization: Bearer <token>` with a session token, or simply let the browser send the `ww_session` cookie. Admin calls send the same header with the `ADMIN_TOKEN` secret.

## Project layout

```
src/index.ts            Entry point: builds the router and hands requests to it
src/config.ts           Every game number: prices, income, damage, limits, trait budget
src/country-traits.ts   The 80 national traits and the two each country gets
src/auth.ts             Session cookies, player tokens (hashed in D1) and the admin secret
src/db.ts               Row shapes and shared queries
src/http/               Router, JSON errors, validation, idempotency
src/services/           Game rules: accounts, players, economy, market, bank, shop, combat, news, people, countries, profiles
src/routes/             HTTP endpoints, thin on top of the services
src/routes/ui.ts        Serves the game page and the admin panel
src/ui/                 Page markup, styles as tokens, and the browser scripts
migrations/             D1 schema, the 40 seeded countries, their sheets and the economy tables
test/                   Vitest suites against a real D1
```

## Testing

```bash
npm test
```

The suite runs inside the Workers runtime with `@cloudflare/vitest-plugin`, against a real D1 built from the migrations in `migrations/`. It covers Google sign-in with a mocked token endpoint (state replay, first visit, password step, password sign-in, sign-out), income accrual, purchases, defense interception by tier, tank absorption, capturing a country, the attack cooldown, idempotent retries, battle reports, the admin API, the two pages and the owner panel code.

## Deploying

```bash
npm run deploy
```

Wrangler prints the worker URL. `npx wrangler tail` follows the production logs.
