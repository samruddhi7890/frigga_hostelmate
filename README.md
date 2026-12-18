# HostelMate — Student Expense & Roommate Management System

A full-stack **MERN** web application for college students and hostel residents to track personal expenses, split shared bills fairly with roommates, stay within monthly budgets, and hit savings goals — all in one clean, responsive interface.

**Repository:** https://github.com/samruddhi7890/frigga_hostelmate

---

## Table of Contents

1. [Problem Statement & Motivation](#problem-statement--motivation)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [Application Architecture](#application-architecture)
5. [Database Design](#database-design)
6. [Expense Splitting & Balance Algorithm](#expense-splitting--balance-algorithm)
7. [API Reference](#api-reference)
8. [Setup & Installation](#setup--installation)
9. [Running the Application](#running-the-application)
10. [Environment Variables](#environment-variables)
11. [Screenshots](#screenshots)
12. [Testing](#testing)
13. [Known Limitations & Future Improvements](#known-limitations--future-improvements)
14. [AI Development Experience (Code0)](#ai-development-experience-code0)
15. [Demo Link](#demo-link)

---

## Problem Statement & Motivation

Hostel students live on tight monthly allowances and constantly share expenses with roommates — groceries, laundry, outings, college fests. Tracking personal spending is one problem; tracking **who owes whom** across shared bills is another, and it gets messy fast without a system.

HostelMate solves both in one place:

- **Personal finance** — log every expense by category and date, see daily/weekly/monthly totals, set monthly and category-wise budgets with visual warnings, and track savings goals.
- **Shared finance** — create roommate groups, record shared expenses, split equally or with custom shares, and see exactly who owes whom with suggested minimum settlements.

The goal was a complete, reliable MVP that demonstrates correct business logic (splitting, balances, budgets) rather than feature bloat.

---

## Features

### Authentication
- Register and login with email + password
- Passwords hashed with **bcryptjs** (10 salt rounds) — never stored or returned in plaintext
- **JWT-based** authentication with 7-day expiry
- Protected routes on both frontend and backend
- Logout clears token and auth state
- Consistent error messages that don't leak whether an email exists

### Personal Expenses
- Add, edit, delete expenses
- Fields: amount, category, description, date
- Categories: Food, Shopping, Laundry, College fests, Outings, Other
- Filter by **category** and **date range**
- Daily / weekly / monthly spending summaries
- Ownership enforced in the database query — users cannot access another user's expenses

### Roommate Groups
- Create a group and add members by email
- View all groups the user belongs to
- Every group operation is gated by a membership check (`ensureMember`) — non-members get **403**

### Shared Expenses & Splitting
- Record a shared expense: who paid, amount, description, participants
- **Equal split** — divides evenly with rounding remainder given to the last participant so shares sum exactly to the total
- **Custom split** — user enters each person's share; server validates that shares sum to the total (tolerance ₹0.01)
- Invalid splits (duplicate participants, zero participants, negative shares, sum mismatch) are rejected with **400**

### Balances & Settlements
- Per-group net balance for every member, computed server-side from all shared expenses and settlements
- Positive net = is owed money; negative net = owes money
- **Suggested minimum settlements** — greedy algorithm matches largest debtor to largest creditor
- Record settlements (who paid whom, how much); balances update immediately
- Full settlement history per group

### Monthly Budgets
- Set an overall monthly budget for any month (`YYYY-MM`)
- Optional per-category limits
- Live computation of amount spent, remaining, and percentage used
- **Over-budget** and **75%+ used** warnings with colour-coded progress bars
- Upsert behaviour — one budget per `(user, month)` enforced by a unique index

### Savings Goals
- Create goals with name, target amount, and target date
- Record contributions over time
- Progress bar with saved / target / remaining amounts
- Delete goals

### Dashboard
- One API call returns everything the page needs:
  - This month's personal spend + breakdown by category
  - Budget remaining (or over-budget) with progress bar
  - Total shared spend + how much the user owes and is owed
  - Savings progress across all goals
  - Highest spending category
  - Recent 5 transactions (personal + shared combined)

---

## Technology Stack

### Frontend
- **React 18** — component-based UI
- **React Router 6** — client-side routing
- **Axios** — API client with request/response interceptors
- **Bootstrap 5** — responsive styling
- **Vite** — fast dev server and build tool

### Backend
- **Node.js** — runtime
- **Express 4** — REST API framework
- **Mongoose 8** — MongoDB ODM
- **jsonwebtoken** — JWT signing and verification
- **bcryptjs** — password hashing (pure JS, no native compile issues)
- **cors** — cross-origin access from the Vite frontend
- **dotenv** — environment variable loading

### Database
- **MongoDB Atlas** — cloud-hosted MongoDB
- 7 collections: Users, Expenses, RoommateGroups, SharedExpenses, Settlements, Budgets, SavingsGoals

### Development Tools
- **VS Code**
- **Code0** — AI engineering workspace (VS Code extension), used as a review assistant throughout
- **Git & GitHub** — version control
- **Postman** — API testing

---

## Application Architecture

```
hostelmate/
├── backend/
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── server.js               # connects MongoDB, starts HTTP server
│       ├── app.js                  # express middleware + route mounting
│       ├── models.js               # all 7 Mongoose schemas
│       ├── middleware.js           # JWT auth + central error handler
│       ├── routes.js               # all API routes in one file
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── expenseController.js
│       │   ├── sharedExpenseController.js
│       │   ├── budgetController.js
│       │   └── miscController.js   # savings goals + dashboard
│       └── utils/
│           ├── splitCalculator.js  # equal & custom split logic (pure)
│           └── balanceCalculator.js# who-owes-whom + simplifyDebts (pure)
│
├── frontend/
│   ├── package.json
│   ├── .env.example
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx                # React entry — BrowserRouter + AuthProvider
│       ├── App.jsx                 # all <Route>s in one place
│       ├── index.css               # small global styles + utility classes
│       ├── api.js                  # axios instance + token interceptor
│       ├── AuthContext.jsx         # global auth state (user, login, register, logout)
│       ├── constants.js            # CATEGORIES + INR/date formatters
│       ├── components/
│       │   ├── Navbar.jsx
│       │   ├── ProtectedRoute.jsx
│       │   └── ProgressBar.jsx
│       └── pages/
│           ├── Landing.jsx
│           ├── Register.jsx
│           ├── Login.jsx
│           ├── Dashboard.jsx
│           ├── Expenses.jsx
│           ├── Groups.jsx          # groups + shared expenses + settlements
│           ├── Budgets.jsx
│           └── SavingsGoals.jsx
│
├── docs/
│   ├── code0-log.md                # documented Code0 activities
│   └── screenshots/
│
├── .gitignore
└── README.md
```

### Design decisions (and why)

| Decision | Reasoning |
|---|---|
| **`app.js` separate from `server.js`** | `app.js` builds the Express app; `server.js` connects DB and listens. Tests can import `app` with Supertest without starting a real server. |
| **All 7 Mongoose schemas in one `models.js`** | Each schema is 10–20 lines. At this size, one file shows the entire data model at a glance — better locality than 7 tiny files. Would split in a larger app. |
| **All routes in one `routes.js`** | The entire API surface is visible on one screen — useful for both development and explanation. |
| **Pure calculators in `utils/`** | `splitCalculator` and `balanceCalculator` are pure functions — no DB calls, no side effects. Easy to unit test and reason about. Business logic separated from orchestration. |
| **Ownership enforced in queries** | Every personal query filters by `user: req.user.id`. Every group operation first calls `ensureMember()`. No window where data can leak. |
| **Shares persisted at creation** | `SharedExpense.participants` stores exact shares. Balances read stored facts, not recomputed from scratch — safe from future algorithm changes. |
| **One `GET /api/dashboard` endpoint** | Frontend makes one call instead of 5 — faster and gives a consistent snapshot. Uses `Promise.all` inside the controller. |
| **No service layer** | Each feature controller is small; a separate service layer for 5-function controllers would be overengineering for a 72-hour MVP. |

---

## Database Design

### Collections & Relationships

| Collection | Key Fields | Relationships |
|---|---|---|
| **User** | `name`, `email` (unique), `passwordHash` | — |
| **Expense** | `user`, `amount`, `category`, `description`, `date` | → User |
| **RoommateGroup** | `name`, `owner`, `members[{ user, joinedAt }]` | → User (many) |
| **SharedExpense** | `group`, `paidBy`, `amount`, `description`, `date`, `splitType`, `participants[{ user, share }]` | → Group, Users |
| **Settlement** | `group`, `from`, `to`, `amount`, `date` | → Group, Users |
| **Budget** | `user`, `month` (YYYY-MM), `totalLimit`, `categoryLimits` (Map) | → User (unique per user+month) |
| **SavingsGoal** | `user`, `name`, `targetAmount`, `targetDate`, `contributions[{ amount, date }]` | → User |

### Indexes
- `User.email` — unique
- `Expense.user` — indexed (every query filters by user)
- `Budget (user, month)` — **compound unique index** prevents duplicate budgets
- `SharedExpense.group`, `Settlement.group`, `SavingsGoal.user` — indexed for fast lookups

---

## Expense Splitting & Balance Algorithm

### Equal Split — `splitCalculator.js`

```js
const base = Math.floor((amount / n) * 100) / 100;      // round DOWN to paise
const remainder = Math.round((amount - base * n) * 100) / 100;
// last participant gets base + remainder, everyone else gets base
```

Naive division (`amount / n`) can leave a rounding gap. Rounding down and giving the leftover paise to the last participant guarantees the shares sum to **exactly** the total.

**Example:** ₹100 ÷ 3 → `[33.33, 33.33, 33.34]`, sum = 100.00 ✓
**Brief example:** ₹1200 ÷ 4 → `[300, 300, 300, 300]`, sum = 1200.00 ✓

### Custom Split

- Each share must be a non-negative number
- Sum of shares must equal `amount` within tolerance of ₹0.01 (float-safe comparison)
- Duplicate participants, zero participants, and negative shares are all rejected with **400**

### Balance Calculation — `balanceCalculator.js`

**The rule:**
- For each shared expense: **payer's net += amount**, each **participant's net -= share**
- For each settlement (`from → to`): **from's net += amount**, **to's net -= amount**
- Result: `net[user] > 0` → is owed money; `net[user] < 0` → owes money
- **Invariant:** the sum of all net balances is always **0** (money is conserved)

**Worked example (brief scenario):**

A pays ₹1200 for groceries, split equally among A, B, C, D (shares 300 each):

```
net[A] = +1200 - 300 = +900    (A is owed ₹900)
net[B] = -300                   (B owes ₹300)
net[C] = -300
net[D] = -300
sum    = 900 - 300 - 300 - 300 = 0  ✓
```

Now B pays A ₹300 (settlement):

```
net[A] = +900 - 300 = +600      (A is still owed ₹600)
net[B] = -300 + 300 = 0         (B is settled)
net[C] = -300
net[D] = -300
sum    = 0  ✓
```

### `simplifyDebts` — Suggested Minimum Settlements

Greedily matches the largest debtor with the largest creditor, subtracts the minimum of the two, and repeats until everyone is settled. This produces a near-minimal set of payments (optimal min-payments is NP-hard; greedy is standard for this problem size and easy to reason about).

**Example:** A is owed ₹900; B, C, D each owe ₹300 → suggestions: `B→A ₹300`, `C→A ₹300`, `D→A ₹300`.

---

## API Reference

All endpoints are prefixed with `/api`. Protected endpoints require `Authorization: Bearer <token>`.

### Auth
| Method | Endpoint | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` | Returns `{ token, user }` |
| POST | `/auth/login` | `{ email, password }` | Returns `{ token, user }` |
| GET | `/auth/me` | — | Protected; returns current user |

### Personal Expenses (all protected)
| Method | Endpoint | Body / Query | Notes |
|---|---|---|---|
| GET | `/expenses?category=&from=&to=` | — | Filter by category/date |
| POST | `/expenses` | `{ amount, category, description, date? }` | Creates expense |
| PUT | `/expenses/:id` | `{ amount?, category?, description?, date? }` | Updates own expense only |
| DELETE | `/expenses/:id` | — | Deletes own expense only |
| GET | `/expenses/summary?range=daily\|weekly\|monthly` | — | Totals + by-category |

### Groups & Shared Expenses (all protected)
| Method | Endpoint | Body / Query | Notes |
|---|---|---|---|
| POST | `/groups` | `{ name, memberEmails[] }` | Owner implicit from token |
| GET | `/groups` | — | Groups user belongs to |
| GET | `/groups/:id/balances` | — | `{ balances, suggestions, members }` |
| POST | `/shared-expenses` | `{ groupId, amount, description, paidBy?, splitType, participantIds?, customShares? }` | Split validated server-side |
| GET | `/shared-expenses?groupId=` | — | Group's shared expenses |
| POST | `/settlements` | `{ groupId, toUserId, amount }` | From = current user |
| GET | `/settlements?groupId=` | — | Group's settlement history |

### Budgets (all protected)
| Method | Endpoint | Body / Query | Notes |
|---|---|---|---|
| GET | `/budgets?month=YYYY-MM` | — | Returns budget + live spending |
| POST | `/budgets` | `{ month, totalLimit, categoryLimits? }` | Upsert |

### Savings Goals (all protected)
| Method | Endpoint | Body | Notes |
|---|---|---|---|
| GET | `/savings-goals` | — | Each goal includes saved + remaining |
| POST | `/savings-goals` | `{ name, targetAmount, targetDate }` | |
| POST | `/savings-goals/:id/contribute` | `{ amount }` | Adds contribution |
| DELETE | `/savings-goals/:id` | — | Deletes own goal |

### Dashboard (protected)
| Method | Endpoint | Returns |
|---|---|---|
| GET | `/dashboard` | `{ personal, budget, shared, savings, highestCategory, recentTransactions }` |

### Health
| Method | Endpoint | Returns |
|---|---|---|
| GET | `/health` | `{ ok: true, service: 'hostelmate-backend' }` |

---

## Setup & Installation

### Prerequisites
- **Node.js ≥ 18**
- **MongoDB Atlas** cluster (free tier works) with your IP whitelisted
- **Git**
- A terminal / VS Code

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/hostelmate.git
cd hostelmate
```

### 2. Install dependencies

```bash
cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

### 3. Configure environment variables

**Backend:** copy `backend/.env.example` to `backend/.env`:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/hostelmate?retryWrites=true&w=majority
JWT_SECRET=<long-random-hex-string>
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
```

- Generate a JWT secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- In **MongoDB Atlas → Network Access**, add `0.0.0.0/0` (allow from anywhere) for development.
- **If your DB password contains special characters** (`@ : / ? # % + &`), URL-encode them, or use an alphanumeric-only password.

**Frontend:** copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

### 4. Run the backend

```bash
cd backend
npm run dev
```

Expected output:
```
MongoDB connected
HostelMate backend running on http://localhost:5000
```

Verify: open `http://localhost:5000/api/health` → `{ "ok": true, "service": "hostelmate-backend" }`

### 5. Run the frontend (in a new terminal)

```bash
cd frontend
npm run dev
```

Open **http://localhost:5173**.

---

## Running the Application

### First run
1. Go to `http://localhost:5173` → click **Get Started**
2. **Register** a user (name, email, password ≥ 6 chars)
3. You land on the **Dashboard**

### Suggested demo flow (5–7 minutes)

1. **Register** a fresh user — show the validation (try a 3-char password first).
2. **Expenses** — add 3 expenses across 2 categories, edit one, delete one, filter by category and date range.
3. **Budgets** — set a monthly total (e.g. ₹10,000) + a category limit (e.g. Food ₹3,000). Add expenses to push past 75% → show the warning.
4. **Goals** — create "New Laptop" (₹60,000), contribute ₹5,000 → progress bar moves.
5. **Second browser profile** — register user B with a different email.
6. **Groups** — from user A, create "Room 101" with B's email → add a shared expense ₹1200 paid by A, equal split → show balances (`A +600, B -600`) → B settles A ₹600 → balances update to zero.
7. **Dashboard** — refresh, show the recent transactions include the shared expense and the who-owes-whom stats.
8. **Logout** — show `hm_token` disappears from localStorage in DevTools.

---

## Environment Variables

| Variable | Where | Purpose | Example |
|---|---|---|---|
| `MONGO_URI` | `backend/.env` | MongoDB Atlas connection string | `mongodb+srv://user:pass@cluster.mongodb.net/hostelmate` |
| `JWT_SECRET` | `backend/.env` | Signing key for JWTs | long random hex string |
| `JWT_EXPIRES_IN` | `backend/.env` | Token expiry | `7d` |
| `PORT` | `backend/.env` | HTTP server port | `5000` |
| `CLIENT_ORIGIN` | `backend/.env` | CORS allowed origin | `http://localhost:5173` |
| `NODE_ENV` | `backend/.env` | Environment label | `development` |
| `VITE_API_URL` | `frontend/.env` | Backend base URL | `http://localhost:5000/api` |

**`.env` files are gitignored.** Only `.env.example` is tracked. Never commit real credentials.

---

## Screenshots

Screenshots are in [`docs/screenshots/`](docs/screenshots/):

| Screenshot | Description |
|---|---|
| `01-landing.png` | Landing page |
| `02-register.png` | Register page (with a validation error visible) |
| `03-login.png` | Login page |
| `04-dashboard.png` | Dashboard with sample data |
| `05-expenses.png` | Expenses list with filters |
| `06-budgets.png` | Budget with progress bars + warning |
| `07-goals.png` | Savings goals with progress |
| `08-groups.png` | Group balances + shared expenses |
| `09-settlements.png` | Settlement history after settling up |

---

## Testing

All endpoints and UI flows were verified manually during development using the browser UI, browser DevTools, and direct API calls. No automated test suite or Postman collection is included in the repo — manual verification focused on correctness of the business logic (splits, balances, budgets) and access control.

### Manual UI test flow

1. **Register** → land on Dashboard; confirm navbar shows "Hi, <name>" and Logout.
2. **Expenses** → add 3 expenses across 2 categories, edit one, delete one, filter by category and date range.
3. **Budgets** → set a total limit + a category limit; verify progress bar, 75% warning, and over-budget alert.
4. **Savings Goals** → create a goal, contribute, verify saved/remaining and progress bar.
5. **Second user** (separate browser profile) → register user B.
6. **Groups** → from user A, create a group with B's email → add a shared expense (₹1200, equal split) → verify balances (`A +600, B -600`) → record a settlement → verify balances settle to 0.
7. **Dashboard** → refresh; totals, recent transactions, and shared balances reflect latest state.
8. **Logout** → token removed from `localStorage`, redirected to `/`.

### Manual API verification (via browser / DevTools)

Verified directly against the running backend (`http://localhost:5000/api`):

- **Auth**
  - Register → 201 with `{ token, user }`
  - Register duplicate email → 409
  - Register short password (< 6 chars) → 400
  - Login valid → 200 with `{ token, user }`
  - Login wrong password → 401 "Invalid credentials"
  - Login unknown email → 401 **same** message (no email enumeration)
  - `/auth/me` with valid Bearer token → 200
  - `/auth/me` without token → 401 "No token provided"
  - `/auth/me` with invalid token → 401 "Invalid or expired token"

- **Expenses**
  - Create, list, update, delete, filter by category, filter by date range, summary endpoint
  - Ownership: user A cannot GET/PUT/DELETE user B's expense (queries filter by `user: req.user.id`) → 404

- **Groups & Shared Expenses**
  - Create group (with and without members), list groups
  - Non-member requesting `/groups/:id/balances` → 403
  - Equal split rounding: ₹1200 ÷ 4 → 300 × 4 (sum 1200); ₹100 ÷ 3 → 33.33, 33.33, 33.34 (sum 100.00)
  - Custom split valid → 201; custom split with sum mismatch → 400
  - Duplicate participants → 400; zero participants → 400; negative share → 400; amount ≤ 0 → 400

- **Settlements**
  - Create settlement → balances update correctly; all nets sum to 0
  - Self-settlement rejected → 400
  - After all members settle → all nets become 0

- **Budgets**
  - Set total + category limits → get returns spent / remaining correctly
  - Upsert behaviour: one budget per `(user, month)` (enforced by unique index)
  - Over-budget and 75%+ warnings appear in UI

- **Savings Goals**
  - Create goal, contribute, delete
  - Progress = sum(contributions); remaining = max(target − saved, 0)

- **Dashboard**
  - Single `GET /api/dashboard` returns personal totals, budget status, shared totals + owes/owed, savings summary, highest category, and recent 5 transactions

### Edge cases verified manually

| Case | Expected | Result |
|---|---|---|
| ₹100 ÷ 3 equal split | shares sum to 100.00 | ✅ `[33.33, 33.33, 33.34]` |
| ₹1200 ÷ 4 equal split | shares sum to 1200.00 | ✅ `[300, 300, 300, 300]` |
| Custom split sum ≠ total | 400 rejected | ✅ |
| Duplicate participants | 400 rejected | ✅ |
| Zero participants | 400 rejected | ✅ |
| Negative custom share | 400 rejected | ✅ |
| User A accesses user B's expense | 404 (no leak) | ✅ |
| Non-member accesses group balances | 403 | ✅ |
| Self-settlement | 400 rejected | ✅ |
| Settlement over-settles a debt | net flips sign, sum stays 0 | ✅ |
| Refresh on protected route while logged in | no redirect flash | ✅ |
| Corrupted token in localStorage | cleared → redirect to /login | ✅ |
| Balance sum invariant | always 0 | ✅ |

## Known Limitations & Future Improvements

### Known limitations (deliberately deferred for the 72-hour MVP)

1. **Money stored as JS `Number` (rupees).** For production, store integer paise to eliminate float drift entirely. All calculations currently round to paise.
2. **JWT in `localStorage`.** Simple and works; httpOnly cookies would be safer against XSS.
3. **No rate limiting** on auth endpoints — add `express-rate-limit` for production.
4. **Group members must already have accounts.** No invite links or pending invitations yet.
5. **No editing/deleting shared expenses** — add-only for the MVP.
6. **No charts on Dashboard.** A category donut/bar chart would improve analytics; the data is already in the dashboard response.
7. **No cross-group netting.** Settlements net only within a group (by design — different groups are different social circles).
8. **No group member removal.** A future version would prevent removal when a member has a non-zero balance, or snapshot their balance at removal.

---

## AI Development Experience (Code0)

I used **Code0**, the AI engineering workspace (VS Code extension), throughout development as a **review assistant** — not as a blind code generator. Every suggestion was reviewed, accepted/rejected with reasoning, and the two critical business-logic modules (`splitCalculator`, `balanceCalculator`) were independently verified with manual test scenarios before being trusted.

**Five activities where Code0 helped:**

1. **Architecture review** — reviewed the simplified folder structure (single `models.js`, single `routes.js`, no service layer). Rejected Code0's suggestions to split files and add a service layer with reasoning.
2. **Auth security review** — reviewed JWT + bcrypt flow. Accepted the NaN-guard improvement; deferred rate limiting, httpOnly cookies, and stricter password rules to known limitations.
3. **Split calculator review** — reviewed equal/custom split for rounding edge cases. Verified ₹100÷3, ₹1200÷4, and custom-share sum validation manually.
4. **Balance calculator review** — reviewed who-owes-whom algorithm and `simplifyDebts`. Verified the sum-to-zero invariant and settlement edge cases.
5. **Frontend auth review** — reviewed `AuthContext`, axios interceptors, and `ProtectedRoute` for race conditions and stale tokens. Verified no redirect flash, no 401 loop, no unmount issues.

Each entry records: the prompt, Code0's actual response, my accept/reject decision with reasoning, and independent verification steps.

**Full log:** [`docs/code0-log.md`](docs/code0-log.md) — includes all prompts, responses, decisions, and manual test results.

## Demo Link

**Live demo:** 

