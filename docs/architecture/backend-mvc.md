# Backend MVC refactor

The four main folders remain `backend`, `frontend`, `docs`, and `shared`. The backend still uses Express and the native MongoDB driver. No new dependency, framework, collection, or API endpoint was introduced.

## Request flow

`React fetch -> route -> middleware -> controller -> model -> MongoDB`

The model returns data to the controller, which returns the existing JSON response to React. React is the view layer, so a backend `views` folder is unnecessary.

## Responsibilities

- **Routes** declare HTTP methods, URL paths, middleware, and controller functions. They contain no request-handler implementations or database queries.
- **Middleware** checks request origins, JSON content types, authentication, and rate limits. It also formats errors.
- **Controllers** validate input, enforce permissions, run matching and exchange rules, and return responses.
- **Models** perform MongoDB queries and index creation. These are plain JavaScript functions accepting the existing database connection; they are not Mongoose models.
- **database.js** opens, verifies, and closes the MongoDB connection.
- **server.js** connects the database, creates indexes, configures mail, and starts the server.
- **shared/matching.js** remains the single matching implementation, imported by the portal controller and development seed utility.

## Internal structure

```text
backend/src/
├── app.js
├── server.js
├── database.js
├── routes/
│   ├── auth.js
│   ├── portal.js
│   └── health.js
├── controllers/
│   ├── authController.js
│   ├── portalController.js
│   └── healthController.js
├── models/
│   ├── accountModel.js
│   ├── authModel.js
│   └── portalModel.js
├── middleware/
│   ├── auth.js
│   ├── requestChecks.js
│   └── errorHandler.js
├── data/
│   └── dummyStudents.js
└── existing tests and development utilities
```

`accountModel.js` handles accounts, profiles, and password hashing. `authModel.js` handles login sessions, password-reset records, and authentication indexes. `portalModel.js` handles connections, messages, exchange sessions, reviews, notifications, and their indexes.

## Compatibility

All 19 API method/path combinations remain the same. JSON response shapes, validation messages, status codes, JWT cookies, token revocation, ownership checks, matching, sorting, query limits, and connection/session transitions are preserved. No frontend source or shared matching code was modified.

The auth and portal route modules retain their previous helper exports for existing tests and callers. Those exports forward to the models, controller, or middleware; their implementations no longer live in route files. Startup and seed utilities now import models directly.

Development seed utilities and test fixtures remain separate from HTTP request handling. Their direct setup/cleanup database operations are intentional and never run during normal server startup.

## Files changed by this refactor

Added:

- `backend/src/controllers/authController.js`
- `backend/src/controllers/portalController.js`
- `backend/src/controllers/healthController.js`
- `backend/src/models/accountModel.js`
- `backend/src/models/authModel.js`
- `backend/src/models/portalModel.js`
- `backend/src/middleware/auth.js`
- `backend/src/middleware/requestChecks.js`
- `backend/src/middleware/errorHandler.js`
- `backend/src/routes/health.js`
- `backend/src/api-contract.test.js`
- `docs/architecture/backend-mvc.md`

Updated:

- `backend/src/app.js`
- `backend/src/server.js`
- `backend/src/routes/auth.js`
- `backend/src/routes/portal.js`
- `backend/src/dummyData.js`
- `backend/src/seed-dummy.js`
- `docs/architecture/project-structure.md`
- `docs/verification.md`

No working functionality or source files were deleted by this refactor.

## Verification commands

```powershell
npm --prefix backend test
npm --prefix backend run db:check
npm --prefix frontend test
npm --prefix frontend run build
```

For the Atlas persistence checks:

```powershell
$env:AUTH_TEST_MONGODB='1'
npm --prefix backend test
Remove-Item Env:AUTH_TEST_MONGODB
```

Atlas tests create temporary accounts and clean up their own records. Password-recovery tests capture mail in memory instead of sending real email. React tests use jsdom and the real HTTP API with an isolated in-memory test database; they do not verify visual layout.
