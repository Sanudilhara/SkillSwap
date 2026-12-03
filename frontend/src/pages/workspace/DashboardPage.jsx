import { Link } from 'react-router';
import Avatar from '../../components/Avatar.jsx';
import Icon from '../../components/Icon.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import { formatDate } from '../../utils/portal.js';

export default function DashboardPage({ data }) {
  const { profile, students, connections, sessions, notifications } = data;
  const matches = students.filter(
    (student) => student.match.mutual && student.discoverable,
  );
  const upcoming = sessions.filter(
    (item) =>
      item.status === 'upcoming' && new Date(item.startsAt) > new Date(),
  );
  const stats = [
    [
      'Skills to share',
      profile.teach.length,
      'skills',
      'bg-violet-100 text-violet-600',
      'skills',
    ],
    [
      'Mutual matches',
      matches.length,
      'matches',
      'bg-pink-100 text-pink-600',
      'matches',
    ],
    [
      'Connections',
      connections.filter((item) => item.status === 'accepted').length,
      'connections',
      'bg-orange-100 text-orange-600',
      'connections',
    ],
    [
      'Upcoming sessions',
      upcoming.length,
      'sessions',
      'bg-sky-100 text-sky-600',
      'sessions',
    ],
  ];
  return (
    <>
      <PageHeading
        title={`Welcome back, ${profile.name.split(' ')[0]}!`}
        description="A little progress, every day. Here’s your learning at a glance."
      />
      <section className="dashboard-welcome">
        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-bold tracking-widest text-violet-200 uppercase">
            Made for curious minds
          </p>
          <h2 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">
            Your next breakthrough
            <br />
            is a connection away.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-violet-100">
            Share what you know. Discover something new. Build your learning
            circle, one skill at a time.
          </p>
          <Link
            className="mt-6 inline-flex items-center gap-3 rounded-xl bg-white px-5 py-3 text-sm font-bold text-violet-700 shadow-lg"
            to="/app/students"
          >
            Find your people <Icon name="arrow" className="size-4" />
          </Link>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <span className="welcome-orbit" />
          <span className="welcome-tile tile-code">
            &lt;/&gt;<small>Share a skill</small>
          </span>
          <span className="welcome-tile tile-design">
            ✦<small>Learn something new</small>
          </span>
          <span className="welcome-spark">↗</span>
        </div>
      </section>
      <div className="mb-8 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map(([label, value, icon, color, path]) => (
          <Link
            className="panel flex flex-wrap items-center gap-4 transition hover:-translate-y-1 hover:shadow-md"
            key={label}
            to={`/app/${path}`}
          >
            <span className={`rounded-2xl p-3 ${color}`}>
              <Icon name={icon} className="size-6" />
            </span>
            <div>
              <p className="text-3xl font-bold tracking-tight">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{label}</p>
            </div>
          </Link>
        ))}
      </div>
      {(!profile.bio || !profile.university) && (
        <section className="panel mb-6">
          <h2 className="font-bold">Introduce yourself</h2>
          <p className="mt-2 text-sm text-slate-500">
            Complete your profile so other students can get to know you.
          </p>
          <Link className="btn-secondary mt-4 text-sm" to="/app/profile/edit">
            Complete my profile
          </Link>
        </section>
      )}
      {(!profile.teach.length || !profile.learn.length) && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-200 bg-violet-50 p-5">
          <div>
            <h2 className="font-bold text-violet-900">
              Let’s find your first match
            </h2>
            <p className="mt-1 text-sm text-violet-700">
              Add a skill you can teach and one you want to learn.
            </p>
          </div>
          <Link className="btn-primary text-sm" to="/app/skills">
            Add your skills +
          </Link>
        </div>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
        <div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">
              Your learning circle starts here
            </h2>
            <Link className="auth-link text-xs" to="/app/matches">
              All matches →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {matches
              .sort((a, b) => b.match.score - a.match.score)
              .slice(0, 4)
              .map((student) => (
                <Link
                  className="panel transition hover:border-violet-300"
                  to={`/app/matches/${student.id}`}
                  key={student.id}
                >
                  <div className="flex items-center justify-between">
                    <Avatar name={student.name} src={student.profilePicture} />
                    <span className="badge bg-violet-50 text-violet-700">
                      {student.match.score}% match
                    </span>
                  </div>
                  <h3 className="mt-4 font-bold">{student.name}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {student.university || 'SkillSwap student'}
                  </p>
                  <p className="mt-4 text-xs text-emerald-700">
                    Learn {student.match.canLearn.join(', ')}
                  </p>
                  <p className="mt-2 text-xs text-orange-600">
                    Share {student.match.canTeach.join(', ')}
                  </p>
                </Link>
              ))}
          </div>
          {!matches.length && (
            <div className="empty-state py-12">
              <Icon
                name="matches"
                className="mx-auto mb-4 size-9 text-violet-400"
              />
              <h3 className="font-bold text-slate-800">
                Good connections take a little curiosity.
              </h3>
              <p className="mt-2">
                Add your skills and invite other students to join SkillSwap.
              </p>
              <Link className="auth-link mt-4 inline-block" to="/app/skills">
                Build your skill profile →
              </Link>
            </div>
          )}
          <section className="panel mt-6">
            <div className="flex justify-between gap-3">
              <h2 className="font-bold">Recent activity</h2>
              <Link className="auth-link text-xs" to="/app/notifications">
                View all
              </Link>
            </div>
            <div className="mt-5 space-y-5">
              {notifications.slice(0, 4).map((item) => (
                <Link className="flex gap-3" to={item.path} key={item.id}>
                  <span className="mt-1 size-2 shrink-0 rounded-full bg-violet-400" />
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.description}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatDate(item.createdAt)}
                    </p>
                  </div>
                </Link>
              ))}
              {!notifications.length && (
                <p className="text-sm text-slate-500">
                  Your requests, messages and session updates will appear here.
                </p>
              )}
            </div>
          </section>
        </div>
        <div className="space-y-6">
          <section className="panel">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Next on your calendar</h2>
              <Icon name="sessions" className="size-5 text-violet-500" />
            </div>
            <div className="mt-5 space-y-4">
              {upcoming.slice(0, 3).map((item) => (
                <Link
                  to={`/app/sessions/${item.id}`}
                  key={item.id}
                  className="block rounded-xl bg-slate-50 p-4"
                >
                  <p className="text-sm font-bold">{item.topic}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    {formatDate(item.startsAt)}
                  </p>
                  <p className="mt-1 text-xs text-violet-600">
                    {item.duration} minutes ·{' '}
                    {students.find((student) => student.id === item.studentId)
                      ?.name || 'Learning partner'}
                  </p>
                </Link>
              ))}
              {!upcoming.length && (
                <p className="text-sm leading-relaxed text-slate-500">
                  A little time together goes a long way. Schedule a session
                  with a connection.
                </p>
              )}
            </div>
            <Link
              className="auth-link mt-5 inline-block text-xs"
              to="/app/sessions"
            >
              View sessions →
            </Link>
          </section>
          <section className="rounded-2xl border border-orange-100 bg-orange-50/70 p-6">
            <span className="text-2xl" aria-hidden="true">
              ✦
            </span>
            <h2 className="mt-3 font-bold text-orange-950">
              A little learning tip
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-orange-900/70">
              Start small. A focused 30-minute exchange can teach you more than
              a week of putting it off.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
