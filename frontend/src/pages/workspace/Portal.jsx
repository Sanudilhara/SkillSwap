import PasswordForm from '../../components/PasswordForm.jsx';
import SettingsPage from './SettingsPage.jsx';
import StatisticsPage from './StatisticsPage.jsx';
import NotificationsPage from './NotificationsPage.jsx';
import ReviewsPage from './ReviewsPage.jsx';
import SessionDetailsPage from './SessionDetailsPage.jsx';
import SessionsPage from './SessionsPage.jsx';
import MessagesPage from './MessagesPage.jsx';
import ConnectionsPage from './ConnectionsPage.jsx';
import ConnectionRequestsPage from './ConnectionRequestsPage.jsx';
import StudentDetailsPage from './StudentDetailsPage.jsx';
import DiscoverStudentsPage from './DiscoverStudentsPage.jsx';
import EditProfilePage from './EditProfilePage.jsx';
import DashboardPage from './DashboardPage.jsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router';
import Brand from '../../components/Brand.jsx';
import Avatar from '../../components/Avatar.jsx';
import Icon from '../../components/Icon.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import MySkillsPage from './MySkillsPage.jsx';
import MyProfilePage from './MyProfilePage.jsx';
import { authRequest } from '../../utils/auth.js';
import { portalRequest } from '../../utils/portal.js';
import Sidebar, { sidebarGroups } from '../../components/Sidebar.jsx';

export default function Portal() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const mutation = useRef(false);
  const latestLoad = useRef(0);
  const navigate = useNavigate();
  const location = useLocation();
  const load = useCallback(async () => {
    const requestId = ++latestLoad.current;
    try {
      const result = await portalRequest('workspace');
      if (requestId !== latestLoad.current) return;
      setData(result);
      setError('');
      return result;
    } catch (error) {
      if (requestId !== latestLoad.current) return;
      if (error.status === 401) navigate('/login', { replace: true });
      else setError(error.message);
    }
  }, [navigate]);
  useEffect(() => {
    load();
    const interval = setInterval(() => {
      if (!document.hidden && !mutation.current) load();
    }, 20000);
    return () => {
      clearInterval(interval);
      latestLoad.current++;
    };
  }, [load]);
  useEffect(() => {
    setMenu(false);
  }, [location.pathname]);
  async function mutate(path, body, method, message) {
    if (mutation.current) return false;
    mutation.current = true;
    // Ignore a refresh started before this change was submitted.
    latestLoad.current++;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await portalRequest(path, body, method);
      const refreshed = await load();
      if (!refreshed) return false;
      if (
        path === 'profile' &&
        Object.hasOwn(body, 'profilePicture') &&
        refreshed.profile.profilePicture !== body.profilePicture
      ) {
        throw new Error(
          'Your profile picture was not saved. Please try again.',
        );
      }
      setNotice(message || result.message);
      return result;
    } catch (error) {
      if (error.status === 401) navigate('/login', { replace: true });
      else setError(error.message);
      return false;
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }
  async function logout() {
    try {
      await authRequest('logout', {});
      latestLoad.current++;
      navigate('/login', { replace: true });
    } catch (error) {
      setError(error.message);
    }
  }
  const unread = data?.notifications.filter((item) => !item.read).length || 0;
  const currentTitle =
    sidebarGroups
      .flatMap((group) => group.links)
      .find((link) => location.pathname.startsWith(`/app/${link.path}`))
      ?.label || 'Your learning space';
  const common = { data, mutate, busy };

  return (
    <div
      className="workspace-shell min-h-screen bg-slate-50"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setMenu(false);
      }}
    >
      <a
        href="#portal-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3"
      >
        Skip to content
      </a>
      <Sidebar
        open={menu}
        onClose={() => setMenu(false)}
        onLogout={logout}
        unreadCount={unread}
      />
      {menu && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-sm lg:hidden"
          onClick={() => setMenu(false)}
          aria-label="Close navigation"
        />
      )}
      <div className="workspace-main">
        <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4 lg:hidden">
          <Brand />
          <button
            className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 transition hover:bg-violet-100"
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
            aria-controls="workspace-sidebar"
            aria-label="Toggle navigation"
          >
            <Icon name={menu ? 'close' : 'menu'} />
          </button>
        </div>
        <header className="flex items-center justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4 sm:px-8">
          <div>
            <p className="text-xs text-slate-400">
              Student portal <span className="mx-2">/</span>
              <span className="text-slate-700">{currentTitle}</span>
            </p>
            <p className="mt-1 text-sm font-semibold">
              Let’s make room for something new.
            </p>
          </div>
          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              className="relative rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-violet-50"
              to="/app/notifications"
              aria-label={`${unread} unread notifications`}
            >
              <Icon name="notifications" />
              {unread > 0 && (
                <span className="absolute right-2 top-2 size-2 rounded-full bg-pink-500" />
              )}
            </Link>
            {data && (
              <Link className="flex items-center gap-3" to="/app/profile">
                <Avatar
                  name={data.profile.name}
                  src={data.profile.profilePicture}
                />
                <span className="hidden text-sm font-semibold sm:block">
                  {data.profile.name.split(' ')[0]}
                </span>
              </Link>
            )}
          </div>
        </header>
        <main id="portal-content" className="px-5 py-7 sm:px-8" tabIndex={-1}>
          {error && (
            <div
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
              role="alert"
            >
              <span>{error}</span>
              <button className="font-bold underline" onClick={load}>
                Retry
              </button>
            </div>
          )}
          {notice && (
            <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <span role="status">{notice}</span>
              <button
                onClick={() => setNotice('')}
                aria-label="Dismiss message"
              >
                <Icon name="close" className="size-4" />
              </button>
            </div>
          )}
          {!data && !error && (
            <div className="panel py-16 text-center" role="status">
              Opening your learning space…
            </div>
          )}
          {data && (
            <Routes>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage {...common} />} />
              <Route
                path="profile"
                element={<MyProfilePage profile={data.profile} />}
              />
              <Route
                path="profile/edit"
                element={<EditProfilePage {...common} />}
              />
              <Route
                path="skills"
                element={
                  <MySkillsPage
                    profile={data.profile}
                    busy={busy}
                    onAdd={(type, skill) =>
                      mutate(
                        'skills',
                        { type, values: [...data.profile[type], skill] },
                        'PUT',
                      )
                    }
                    onRemove={(type, skill) =>
                      mutate(
                        'skills',
                        {
                          type,
                          values: data.profile[type].filter(
                            (value) => value !== skill,
                          ),
                        },
                        'PUT',
                      )
                    }
                  />
                }
              />
              <Route
                path="students"
                element={<DiscoverStudentsPage {...common} />}
              />
              <Route
                path="students/:studentId"
                element={<StudentDetailsPage {...common} />}
              />
              <Route
                path="matches"
                element={<DiscoverStudentsPage {...common} matchesOnly />}
              />
              <Route
                path="matches/:studentId"
                element={<StudentDetailsPage {...common} matchDetail />}
              />
              <Route
                path="requests"
                element={<ConnectionRequestsPage {...common} />}
              />
              <Route
                path="connections"
                element={<ConnectionsPage {...common} />}
              />
              <Route path="messages" element={<MessagesPage {...common} />} />
              <Route path="sessions" element={<SessionsPage {...common} />} />
              <Route
                path="sessions/:sessionId"
                element={<SessionDetailsPage {...common} />}
              />
              <Route path="reviews" element={<ReviewsPage {...common} />} />
              <Route
                path="notifications"
                element={<NotificationsPage {...common} />}
              />
              <Route
                path="statistics"
                element={<StatisticsPage {...common} />}
              />
              <Route path="settings" element={<SettingsPage {...common} />} />
              <Route
                path="settings/password"
                element={
                  <>
                    <PageHeading
                      title="Change Password"
                      description="Keep your learning space secure."
                    />
                    <PasswordForm />
                  </>
                }
              />
              <Route
                path="help"
                element={
                  <>
                    <PageHeading
                      title="Help & Support"
                      description="A little guidance for your next step."
                    />
                    <section className="panel">
                      <p>
                        Complete your profile, add teaching and learning skills,
                        then discover students with complementary interests.
                        Send a connection request to arrange a session and
                        exchange messages.
                      </p>
                    </section>
                  </>
                }
              />
              <Route
                path="*"
                element={
                  <div className="empty-state">
                    <h1 className="text-2xl font-bold">Page not found</h1>
                    <p className="mt-3">This page may have moved.</p>
                    <Link className="btn-primary mt-5" to="/app/dashboard">
                      Back to dashboard
                    </Link>
                  </div>
                }
              />
            </Routes>
          )}
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-6 py-5 text-xs text-slate-400">
          <span>
            © {new Date().getFullYear()} SkillSwap. Learn a little. Share a lot.
          </span>
          <div className="flex gap-5">
            <Link to="/app/help">Support</Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
