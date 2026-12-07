# Possible future microservices

This is a scaling explanation only. SkillSwap continues to run as one Express
application with routes, controllers, models, JWT authentication and the native
MongoDB driver. No services, infrastructure or libraries are added.

| Potential service | Responsibilities and current code |
| --- | --- |
| Authentication Service | Registration, credentials, login/logout, JWT sessions and password recovery. Could be extracted from `authController`, `authModel`, credential operations in `accountModel` and authentication middleware. Owns credentials and sessions. |
| Student Profile Service | Student names, biographies, photos, teaching skills, learning interests, visibility preferences and profile discovery. Could use profile-related `portalController` handlers and `accountModel`. Owns profile data keyed by the authentication user ID. |
| Skill Matching Service | Calculate complementary teaching/learning overlap and mutual-match scores using the existing `shared/matching.js` rules. Would receive profile skill lists; it initially needs no separate database. |
| Connection Management Service | Send/cancel requests, recipient-only accept/decline, prevent duplicates and manage accepted/closed connections. Could use the connection handlers and connection operations in `portalModel`. Owns connection records and validates transitions atomically. |

## Possible communication

A future deployment could preserve the frontend's `/api/auth` and `/api/portal`
URLs through a routing layer. Services could communicate through simple internal
HTTP/JSON APIs, for example:

1. Authentication issues a signed token with a stable user ID. Other services
   validate the signature, issuer, audience and expiry and retain the existing
   session-revocation guarantees, for example by checking the Authentication
   Service's session-validation endpoint. Decoding a JWT alone is insufficient.
2. Profile discovery supplies visible profile skill lists to Matching, which
   returns scores and mutual-match details.
3. Connection Management obtains current skills from Profiles and checks mutual
   eligibility with Matching before creating or accepting a request. It derives
   the actor from validated authentication and enforces ownership itself.

If extraction became necessary, each service would own its data access instead
of writing another service's collections. Timeouts and failed calls would need
explicit error handling; profile creation after registration would need retry
handling. Existing messaging, sessions, reviews and notifications would remain
in the application until there was a separate reason to move them. Data migration
would require a tested plan that preserves existing user IDs and records.

## Why keep the MVC monolith now?

For this Master's project and its current scope, one backend is simpler to run,
debug, test and present. Routes, controllers and models already provide useful
boundaries, while direct model calls avoid distributed failures, duplicated
authentication configuration and deployment overhead. Matching remains a small,
shared pure function. Service extraction is justified only by measured scaling
needs or separate team ownership, not by the presentation requirements.
