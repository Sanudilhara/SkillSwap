# Architecture

SkillSwap is a small React application with an Express API and MongoDB Atlas. Existing pages are reused without a global state library or an additional application framework.

| File | Responsibility |
| --- | --- |
| frontend/src/App.jsx | Public routes and authenticated /app/* boundary |
| frontend/src/components/ProtectedRoute.jsx | Check current login before mounting private UI |
| frontend/src/components/Sidebar.jsx | Readable navigation array, mobile menu and logout |
| frontend/src/pages/workspace/Portal.jsx | Workspace layout, private routes, API loading and shared mutation handler |
| frontend/src/pages/workspace/*Page.jsx | Individual dashboard, discovery, matching, connection, learning and settings pages |
| frontend/src/pages/workspace/MySkillsPage.jsx | Existing skill-list editor |
| frontend/src/pages/workspace/MyProfilePage.jsx | Existing profile display |
| backend/src/routes/ | Existing API paths, methods and middleware/controller wiring |
| backend/src/controllers/ | Input validation, business rules, authorization and JSON responses |
| backend/src/models/ | Native MongoDB data access, indexes and account password hashing |
| backend/src/middleware/ | JWT authentication, origin/content checks, rate limiting and errors |
| backend/src/database.js | MongoDB connection lifecycle |
| backend/src/server.js | Database/index initialization and server startup |
| shared/matching.js | Symmetric skill matching rule |

After login, the frontend checks /auth/me, then loads /portal/workspace. Private routes derive identity from a verified JWT and active session record. Each mutation reloads authoritative API data; the portal also polls every 20 seconds. MongoDB survives server restarts. JWT signing configuration must remain stable across restarts.

The application uses normal authenticated accounts. Optional development dummy records are inserted only by the explicit seed command. There is no student switcher or automatic in-memory application-data fallback.

See [Backend MVC](backend-mvc.md) for responsibilities, the internal folder structure, compatibility details and the complete refactor file list. React remains the view layer; the backend does not require server-rendered views.

Production hosting must serve the frontend with SPA route fallback and proxy /api on the same origin. Set APP_URL to that origin and use HTTPS for Secure cookies. No deployment was performed.
