# SkillSwap API

Base URL: /api. Bodies and responses use JSON. Login sets an HttpOnly JWT cookie. Every /portal route requires a valid, unexpired JWT plus its active MongoDB session record; otherwise it returns 401. The old demo endpoints and X-Demo-User identity are removed.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /health | Public API status |
| POST | /auth/register | Create account: fullName, email, password; does not sign in |
| POST | /auth/login | Sign in: email, password |
| GET | /auth/me | Current signed-in account |
| POST | /auth/logout | Revoke current token and clear cookie |
| POST | /auth/change-password | Current password and new password; revoke other sessions |
| POST | /auth/forgot-password | Request recovery email (requires SMTP) |
| POST | /auth/reset-password | Reset using a single-use emailed token |
| GET | /portal/workspace | Own profile and private records, discoverable registered students and computed matches |
| GET | /portal/students/:studentId/reviews | Reviews received by a visible student, newest first: id, rating, comment, createdAt, authorName |
| PUT | /portal/profile | Update own profile fields |
| PUT | /portal/skills | Replace own teach or learn list: type, values |
| PUT | /portal/settings | Update own discoverable preference |
| POST | /portal/connections | Request a mutual exchange: recipientId |
| PATCH | /portal/connections/:id | Accept/decline as recipient, cancel as sender, or close as participant |
| POST | /portal/messages | Message an accepted connection: recipientId, text |
| POST | /portal/sessions | Schedule with accepted connection: studentId, topic, startsAt, duration, location, notes |
| PATCH | /portal/sessions/:id | Participant completes after scheduled end or cancels |
| POST | /portal/reviews | Review own completed session once: sessionId, rating (1-5), comment |
| POST | /portal/notifications/read | Mark only own notifications as read |

Skill lists allow up to 30 nonempty names of up to 40 characters. Skill matching ignores case and whitespace. Both parties must have complementary interests before a request is sent or accepted. A deterministic connection ID prevents duplicate active requests in either direction. Sessions last 15-240 minutes. Messages require an accepted connection.

Errors include 400 for invalid input, 401 for missing/invalid login, 403 for forbidden actions, 404 for missing or inaccessible resources, 409 for conflicting state, 429 for excessive authentication attempts, and 503 for unavailable database/mail services. Errors have an error string. Account identity comes from the verified cookie, never a client-selected student ID.
