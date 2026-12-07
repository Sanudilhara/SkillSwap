# Public pages and navigation

Public navigation: Home, About, How It Works, Login, Register. Existing landing-page sections and the purple/pink visual design are preserved. Landing-page example matches remain explicitly illustrative marketing content and are never used as application records.

Registration calls /api/auth/register, then opens Login. Login calls /api/auth/login, then opens /app/dashboard. The /app/* boundary checks /api/auth/me before mounting private UI. The backend independently authenticates every portal request. /account redirects to the protected dashboard for compatibility.

Forgot Password calls the recovery endpoint; emailed links open /reset-password. SMTP must be configured for delivery.

Authenticated sidebar: Dashboard, Discover Students, My Matches, My Profile, My Skills, Connection Requests, My Connections, Sessions, Messages, Reviews, Notifications, Settings, Logout.

Components are standard function components using React state/effects, React Router and plain CSS/Tailwind. JWTs stay in HttpOnly cookies, not localStorage. There is no student switcher or client-side sample data. Optional dummy records can be inserted manually with the development seed command; they use the same authenticated API as registered accounts.
