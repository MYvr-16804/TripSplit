# 🧭 TripSplit

**Plan the route together. Split the costs fairly.**

TripSplit is a mobile-first web app for group trips. The trip screen is a car: everyone who joins takes a seat, and tapping a passenger logs something they paid for. Below the car, the route is drawn like a map from start to destination with every stop and travel mode on the way. Bills only land on the people who were actually on the trip at the time, and at the end the group gets a short list of who pays whom, with as few transfers as possible.

Built solo for **PromptWars × GDG IIT Patna (Hack2Skill)**.

- **Live app:** _add your deployed URL here_
- **Try it:** create a trip, open the invite link in a second browser (or incognito) and join as someone else. The new person appears in the next free seat of the car.

## Screenshots

| Home | Trip home (desktop) | Trip home (phone) | Tap a passenger to add | Route editor | Settle up |
|---|---|---|---|---|---|
| ![](docs/screenshots/home.png) | ![](docs/screenshots/car-d.png) | ![](docs/screenshots/car-m.png) | ![](docs/screenshots/pick.png) | ![](docs/screenshots/route.png) | ![](docs/screenshots/insights.png) |

## Features (core requirements)

### Trip & group management
- Create a trip with name, origin, destination, dates and base currency.
- Invite via **shareable link**, **6-letter join code**, WhatsApp share, native share sheet, or **QR code**.
- People can join an ongoing trip at any time; the **join date/time is recorded**.
- Admin can mark anyone as **left from a given time** (not charged after that) and correct join times.
- Roles: **Trip Admin** (manage members, roles, trip settings, close/reopen) and **Member**. Multiple admins are allowed; the last admin cannot be demoted.
- All members see the same data. **Real-time sync** via Server-Sent Events (green dot in the header), with automatic polling + refresh-on-focus as a fallback.

### Multi-stop route planning
- Origin, destination and **any number of intermediate stops**.
- Add, edit, remove and **reorder** stops at any time; **“＋ stop here”** inserts a stop between any two existing stops.
- A travel mode for **every leg**: car/cab, bus, train, flight, bike/two-wheeler, walking. Each leg is stored by its (from, to) pair, so changing a mode only affects that journey.
- Each stop carries arrival/departure date-time, duration of stay (auto-calculated from arrival/departure), and notes.

### Expense tracking
- Title, amount, category (stay, food, transport, activities, shopping, other), date-time, one payer, and the people it is split among.
- **Equal split** or **Exact amounts** per person (with live “left to assign” counter and a one-tap “rest” button).
- **Fixed / pre-booked costs** (hotel, tickets, rentals) can be entered up front with the list of people who must pay; they are marked 📌.
- **Late-joiner rule** enforced on the server (see below).
- **Exact rounding**: shares always add up to the total, to the paisa.

### Live balances
- Each person’s running net balance (owed / owes) with a diverging bar chart.
- **Time travel:** view balances “as of the end of Day N”.

### End-of-trip analysis & settlement
- Admin closes the trip → final report: total cost, per-person spend, **category donut chart**, **day-wise bar chart**, **paid vs consumed** table + chart, and the **minimised settlement plan** (“Karan pays Aman ₹X”).
- The live settlement is also visible before closing. Closed trips lock expenses; admin can reopen.

## How the late-joiner and settlement logic works

All money logic lives in [`server/logic.js`](server/logic.js), is **deterministic code (no LLM)**, uses **integer minor units** (paise/cents, never floats), and is shared by the server (which validates and computes) and the client (which shows previews). Unit tests: [`test/logic.test.js`](test/logic.test.js).

**Time model.** Each trip stores its time zone. Join/leave times and expense times are stored as wall-clock strings (`YYYY-MM-DDTHH:mm`) in that zone, so comparisons are exact and unaffected by server time zones.

**Late joiners / early leavers.** A member is *active* at time `t` if `joinedAt ≤ t` and (no `leftAt` or `t < leftAt`).
- When you add an expense, the split defaults to people who were active at the expense’s date-time. So Neha (joined Day 4, 09:30) is not in the Day 2 dinner or the Day 1 hotel, and anyone who left is not in later expenses.
- People who weren’t active are shown greyed out (“not joined yet” / “had left”). **Only the Admin** can explicitly include them; the server rejects such a split from a non-admin.

**Splitting & rounding.** Equal split: `base = floor(total / n)`; the remainder `total − base·n` (< n paise) is given one paisa each to the first participants in member order. Exact split: the server requires the per-person amounts to sum exactly to the total. Either way, Σ shares = total.

**Balances.** For every expense, the payer is credited the full amount and each participant is debited their share. A payer who is also in the split is therefore only owed the *other* people’s shares. `net = paid − consumed (+ settlements sent − received)`. Positive = is owed money.

**Debt simplification.** Take all non-zero nets; repeatedly match the largest debtor with the largest creditor and transfer `min(debt, credit)`. Each step zeroes at least one person, so there are **at most n − 1 payments**, and circular debts (A→B→C→A) cancel out because only net positions matter. Ties are broken by member order, so the result is deterministic. Recorded “Mark paid” payments feed back into balances.

**Concurrency (no data loss).** Every change is sent as a small *operation* (e.g. `addStop after X`, `moveStop id → index`, `setLegMode(from,to)`, `addExpense`), never as a whole-document overwrite. The server applies each operation to the **latest** copy of the trip inside a Postgres transaction with `SELECT … FOR UPDATE`, so two people editing at the same time both get their changes, and route order stays consistent for everyone.

## Extra features
0. **The car**: a 3D, roof-off car where each member has a seat (the organiser drives). It grows a row as people join, shows each person's running balance, and tapping someone opens a pre-filled "X paid for…" form.
0. **Route board**: map-style drawing of the journey under the car, with a pin for every stop, the travel mode on each leg and the next stop pulsing.
1. **Real-time sync**: Server-Sent Events push on a long-running server, 4-second polling on Vercel, plus refresh-on-focus.
2. **Interactive route map** (Leaflet + OpenStreetMap), numbered pins, and a different line style per travel mode. Places are geocoded with OSM Nominatim (no API key); if it fails, the app keeps working.
3. **Google Maps directions** link for every leg with the chosen travel mode.
4. **Balances time-travel**: see who owed whom at the end of any day.
5. **“Mark paid”** settlement tracking with undo; balances update for everyone.
6. **Trip budget** (optional, set when creating the trip) with a progress bar.
7. **Activity feed**: who added, edited, moved or deleted what.
8. **CSV export** of all expenses with each person’s share.
9. **Copy settlement summary** to paste in a group chat.
10. **Claim your name**: the admin can add friends who aren’t using the app; they can later open the invite link and tap “I’m Neha” to take over that profile.
11. **QR code, WhatsApp and native share** for invites.
12. **Search and filter** expenses by category and person; “your share” on every expense.
14. Mobile-first UI: bottom tab bar, quick-add floating button, bottom-sheet forms, loading skeletons, empty states and friendly error messages.

## Tech stack
- **Frontend:** React 18, React Router, Vite, Recharts, Leaflet. Hand-written CSS design system (Inter, teal palette).
- **Backend:** Node.js + Express, Server-Sent Events.
- **Database:** PostgreSQL (`pg`). Falls back to a local JSON file when `DATABASE_URL` is not set (development only).
- **Deployment:** Vercel (static frontend + Express API as a serverless function, see [`vercel.json`](vercel.json)) with a free Neon Postgres database. A Render blueprint ([`render.yaml`](render.yaml)) is included as an alternative.

## Setup

```bash
git clone <this repo>
cd tripsplit
npm install
cp .env.example .env   # optional: set DATABASE_URL to use Postgres locally
npm run dev            # API on :3001, Vite dev server on :5173
npm test               # unit tests for split, balance and settlement logic
```

Production: `npm run build && npm start` (serves the built frontend and API on `$PORT`).

### Deploy on Vercel
1. Import this repository in Vercel (framework preset: **Other**; build and output settings come from `vercel.json`).
2. In the project, open **Storage → Create Database → Neon (Postgres)** and connect it. This sets `DATABASE_URL` / `POSTGRES_URL` automatically. (Or paste any Postgres URL into `DATABASE_URL`.)
3. Redeploy. The table is created automatically on first request.

On Vercel, real-time updates use 4-second polling (serverless functions can't hold Server-Sent Event connections); on a long-running server (`npm start`, Render) SSE push is used.

### Deploy on Render (alternative)
**New → Blueprint** → select this repository. `render.yaml` creates the web service and a free Postgres database.

## Environment variables
See [`.env.example`](.env.example). No API keys are needed.

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` (or `POSTGRES_URL`) | In production | PostgreSQL connection string (set automatically by Vercel's Neon integration) |
| `PGSSL` | No | `true` if your Postgres needs SSL (Neon, Supabase, external URLs) |
| `PORT` | No | Server port (default 3001; set by the host) |

## Open-source libraries used
React, React Router, Vite, Express, node-postgres, Recharts, Leaflet, OpenStreetMap tiles & Nominatim, goqr.me QR API. All app code was written during the event.
