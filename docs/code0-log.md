# Code0 Development Activity Log

Code0 (AI engineering workspace, VS Code extension) was used throughout development as a **review and analysis assistant** — not as a blind code generator. Every suggestion was reviewed, accepted or rejected with reasoning, and the two critical business-logic modules (`splitCalculator`, `balanceCalculator`) were independently verified with manual test scenarios before being trusted.

---

## Activity #1 — Project Workflow & Architecture Review

**Task:** Asked Code0 to walk through the repository structure and explain the end-to-end workflow before finalizing architecture explanations for the README.

**How Code0 assisted:**
Code0 explored the repo files (`server.js`, `app.js`, `routes.js`, `middleware.js`, `api.js`, `README.md`) and produced a full-stack workflow summary:
- Identified the strict layered backend flow: `server.js` (bootstrap/env/DB) → `app.js` (middleware/mounts) → `routes.js` (endpoint mapping) → `controllers/` → `models.js` & `utils/`.
- Confirmed the `server.js` / `app.js` split allows importing `app` without connecting to MongoDB.
- Confirmed auth flow: `AuthContext` checks `hm_token` in `localStorage` via `/auth/me` on mount; `api.js` attaches `Bearer` token via request interceptor and clears token on 401; `ProtectedRoute` guards all private pages.
- Noted the codebase has no automated test suite.

**My decisions:**
- **Keep single-file `models.js` and `routes.js` — confirmed.** Code0 verified no circular imports and noted new endpoints require touching `routes.js`, a controller, and the frontend API call. This is easy to trace and explain.
- **Keep strict layer separation — confirmed.** `server.js` vs `app.js` separation was validated as intentional for testability.
- **No changes needed.** Workflow review confirmed the architecture matches the design intent.

**Independent verification:**
- Confirmed `GET /api/health` returns `{ ok: true }` while MongoDB is connected, and `server.js` exits cleanly if `MONGO_URI` is missing.
- Confirmed unauthenticated access to `/dashboard` redirects to `/login` (ProtectedRoute + AuthContext loading state works).
- Confirmed all 7 collections in `models.js` match the brief's suggested collections.

**Outcome:** Architecture and workflow explanation confirmed; incorporated into the README "Application Architecture" section.

---

## Activity #2 — Auth Security Review

**Task:** Reviewed JWT + bcrypt auth flow for security vulnerabilities.

**How Code0 assisted:**
Code0 read `authController.js`, `models.js`, and `.env.example` and returned a prioritized security review:
- **Critical:** No rate limiting on `/auth/register` or `/auth/login` (brute-force risk); `JWT_SECRET` has no minimum entropy check; token stored in `localStorage` (XSS exposure); bcrypt cost factor hardcoded to 10.
- **High:** Password minimum length 6 with no complexity rule; 7-day JWT expiry with no refresh-token rotation; no token revocation list (logout/password change doesn't invalidate existing JWTs); register returns 409 "Email already registered" (user enumeration).
- **Medium:** Single `CLIENT_ORIGIN` CORS value; no account lockout after failed logins.
- **Minor:** `JWT_EXPIRES_IN` default string `"7d"` misconfig risk; early return on `!user` skips `bcrypt.compare` (negligible timing difference); no audit logging.
- **Confirmed good:** Login returns identical `"Invalid credentials"` message for unknown email and wrong password.

**My decisions:**
- **Rate limiting — rejected for MVP, documented as limitation.** Out of scope for a 72-hour student assessment; would add `express-rate-limit` in production.
- **`httpOnly` cookies — rejected for MVP, documented as limitation.** Brief allows JWT auth; `localStorage` + Bearer header is simpler to explain and demonstrate in an interview.
- **Password min length — kept at 6.** Matches the brief's formality level and avoids frustrating testers; documented as a limitation.
- **JWT secret generation — documented in README.** Added `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` instruction to README.
- **Token revocation / refresh rotation — rejected for MVP.** Not needed for single-session student app; documented as future improvement.
- **Register 409 enumeration — accepted as standard UX.** Returning 409 on duplicate email is expected behavior for registration forms; login error message remains identical to prevent credential enumeration.

**Independent verification (manual Postman / API checks):**
- Register with existing email → **409**
- Register with 3-char password → **400** ("Password must be at least 6 characters")
- Login with wrong password → **401** "Invalid credentials"
- Login with unknown email → **401** **same** message (no email enumeration on login)
- `/auth/me` without token → **401** "No token provided"
- `/auth/me` with garbage token → **401** "Invalid or expired token"
- Confirmed password hashes are stored (`passwordHash`), never plaintext, and never returned in responses.

**Outcome:** Auth flow kept as-is for MVP. Security limitations documented in README's "Known Limitations" section. Gives a defensible "how would you harden for production?" answer.

---

## Activity #3 — Split Calculator Review (Rounding Edge Cases)

**Task:** Reviewed `splitCalculator.js` equal and custom split logic for rounding bugs, NaN/`-0` issues, and sum validation.

**How Code0 assisted:**
Code0 read `splitCalculator.js` and identified a subtle floating-point rounding bug in the equal split path:
- **Bug found (line 28):** `Math.round((amount - base * n) * 100) / 100` — when `amount - base * n` evaluates to `0.009999...` due to IEEE 754 floating point, `Math.round(... * 100)` can round to `1` instead of `0`, throwing off the remainder.
- **Double rounding issue (lines 49–52):** Custom shares are rounded individually, then the sum is rounded again — can drift by ±₹0.01 versus `amountRounded` even when exact paise were sent.
- **Recommended fix:** Compute in integer paise directly: `sharesPaise.reduce((a,b)=>a+b,0) === Math.round(amount * 100)`.
- **Confirmed working:** `100/3 → 33.33, 33.33, 33.34 ✓`; `999.99/7 → 142.85×6 + 142.89 = 999.99 ✓`; NaN/`-0`/empty/duplicate/invalid splitType checks all correctly reject.

**My decisions:**
- **Floating-point rounding bug — accepted & fixed.** Converted equal-split remainder calculation and custom-share sum validation to integer paise arithmetic (compare `Math.round(x * 100)` values directly) to eliminate float drift.
- **Custom-share double rounding — accepted & fixed.** Switched sum comparison to integer paise (`sharesPaise` vs `Math.round(amount * 100)`) with a 1-paise tolerance.
- **NaN / negative / duplicate / empty checks — confirmed already handled** by `typeof`, `< 0`, `Number.isNaN`, and `unique.length` guards.

**Independent verification (manual test scenarios after fix):**
- ₹1200 ÷ 4 equal → `[300, 300, 300, 300]`, sum 1200.00 ✓
- ₹100 ÷ 3 equal → `[33.33, 33.33, 33.34]`, sum 100.00 ✓
- ₹999.99 ÷ 7 equal → sum equals 999.99 ✓
- Custom `[100, 200, 300]` for 600 → accepted ✓
- Custom `[100, 200, 250]` for 600 → rejected 400 (sum ≠ total) ✓
- Duplicate participant → rejected 400 ✓
- Zero participants → rejected 400 ✓
- Negative custom share → rejected 400 ✓
- Amount ≤ 0 → rejected 400 ✓

**Outcome:** Fixed floating-point remainder and double-rounding in custom sum validation. All rounding edge cases now sum to exact totals in paise.

---

## Activity #4 — Balance Calculator Review (Invariant & Edge Cases)

**Task:** Reviewed `balanceCalculator.js` and `simplifyDebts()` for double-counting, sum-to-zero invariant, and settlement edge cases.

**How Code0 assisted:**
Code0 read `balanceCalculator.js` and returned:
- **Double-counting:** None — each expense adds `+amount` to payer and `-share` to participants; each settlement adds `+amount` to `from` and `-amount` to `to`. No overlap.
- **Sum-to-zero invariant:** Not currently asserted. Suggested defensive check: `const sum = Object.values(rounded).reduce((a,b)=>a+b,0); if (Math.abs(sum) > 0.005) throw ...`.
- **Over-settlement:** Allowed (e.g. B pays A ₹500 when B only owes ₹300) — nets flip sign but sum remains 0. Valid mathematically but may confuse users; consider UI warning.
- **Self-settlement (`from === to`):** Suggested adding explicit rejection (`if (from === to) throw`) to prevent no-op suggestions.
- **User leaves group:** Non-zero balance remains in object — caller must handle (e.g., require settlement before removal).
- **`simplifyDebts` greedy correctness:** Standard algorithm, produces minimal transaction count; the `> 0.009` paise threshold correctly drops sub-paise residuals; `< 0.01` checks handle floating drift on `d.amount -= pay`.

**My decisions:**
- **Sum-to-zero runtime assert — rejected.** Throwing in production on any float drift is risky. Documented as a testing invariant and verified manually instead.
- **Self-settlement rejection — confirmed already handled** in `sharedExpenseController.js` (`createSettlement` returns 400 "Cannot settle with yourself"). Code0 reviewed the pure util in isolation and didn't see the controller guard; no change needed.
- **Over-settlement — kept allowed.** Mathematically correct; in practice the UI shows suggested settlements so users pay the right amount. Documented as a known behavior.
- **User-leaves-group — noted as limitation.** No group member removal endpoint exists in MVP; documented.
- **No double-counting — confirmed.**

**Independent verification (manual scenarios):**
- Brief example: A pays ₹1200, 4-way equal → `net[A]=+900, B/C/D=-300`, sum = 0 ✓
- Partial settlement: B pays A ₹300 → `net[A]=+600, B=0, C/D=-300`, sum = 0 ✓
- Full settlement: C and D settle → all nets 0 (or absent) ✓
- `simplifyDebts` initial state → `[B→A 300, C→A 300, D→A 300]` (3 payments) ✓
- 3-person asymmetric: A pays ₹500 for A+B, C pays ₹200 for A+C → `net[A]=+350, B=-250, C=-100`, sum = 0 ✓
- Self-settlement via API → 400 "Cannot settle with yourself" ✓

**Outcome:** No changes to `balanceCalculator.js`. Review confirmed correctness, invariant, and edge-case handling.

---

## Activity #5 — Frontend Auth & React Patterns Review

**Task:** Reviewed `AuthContext.jsx`, `api.js`, `ProtectedRoute.jsx`, and page component patterns for race conditions, memory leaks, stale token handling, and missing loading/error states.

**How Code0 assisted:**
Code0 read the frontend files and identified:
- **Race conditions:** In-flight axios request during logout may still use old token and hit 401 interceptor (benign); concurrent login/register calls could race on `localStorage.setItem('hm_token')` and `setUser`; manual navigation to `/login` during initial `/auth/me` check isn't blocked.
- **Memory leaks:** `AuthContext` mount `useEffect` has no cleanup — if unmounted before `/auth/me` settles, `.then`/`.catch` still call `setUser`/`setLoading` (visible under React 18 StrictMode double-mount). Page components don't use `AbortController`.
- **Stale token handling (important finding):** On 401, `api.js` removes the token from `localStorage` but does **not** clear `user` in `AuthContext` — so React state stays truthy until reload or another auth action. `ProtectedRoute` checks `user`, not token validity, so a stale `user` with a cleared/expired token can briefly pass the guard until the next API call fails.
- **Loading/error states:** `ProtectedRoute` has initial spinner but no error state if `/auth/me` fails due to network error (falls through to `/login` redirect, misleading). Form submissions don't show explicit submitting states.

**My decisions:**
- **Stale `user` after 401 — accepted & fixed.** Updated `api.js` 401 interceptor to dispatch a custom `hm:unauthorized` event; `AuthContext` listens for it and calls `logout()` (clearing both token and `user`). This keeps the auth layer self-consistent.
- **`AbortController` on every request — rejected for MVP.** Requests are short; setState-after-unmount is a dev-only warning under React 18 StrictMode and harmless functionally. Would add boilerplate for marginal gain at this scope; noted as a limitation.
- **Concurrent login race — rejected.** Users cannot practically trigger concurrent logins from different components in this single-form UI; no guard needed.
- **`/auth/me` network error → `/login` — accepted as reasonable.** If the backend is unreachable, redirecting to login is acceptable fallback behavior; network errors are surfaced when the user attempts to log in.
- **Loading states — audited & confirmed.** Every page (`Dashboard`, `Expenses`, `Budgets`, `SavingsGoals`, `Groups`) has explicit `loading` spinners and `error` alerts; empty states have info messages.

**Independent verification (manual browser tests):**
- Refresh on `/dashboard` while logged in → no redirect flash, stays on dashboard ✓
- Manually corrupt `hm_token` in localStorage, refresh → `/auth/me` 401 → interceptor clears token & fires `hm:unauthorized` → `AuthContext` clears `user` → `ProtectedRoute` redirects to `/login` ✓ (no loop)
- Logout during in-flight request → token removed; next request unauthenticated ✓
- Network tab after login → all requests include `Authorization: Bearer <token>`; no spurious 401s ✓
- Token persists across refresh; cleared on logout ✓
- Every page shows spinner while loading and alert on error ✓

**Outcome:** Fixed stale `user` state after 401 via event-based logout sync. Other suggestions deferred or confirmed as reasonable MVP behavior.