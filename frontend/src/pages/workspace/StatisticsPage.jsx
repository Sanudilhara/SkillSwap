import { Link } from 'react-router';
import Avatar from '../../components/Avatar.jsx';
import PageHeading from '../../components/PageHeading.jsx';

export default function StatisticsPage({ data }) {
  const completed = data.sessions.filter((item) => item.status === 'completed');
  const minutes = completed.reduce((total, item) => total + item.duration, 0);
  const matches = data.students.filter(
    (item) => item.discoverable && item.match.mutual,
  );
  const max = Math.max(1, ...data.demand.map((item) => item.count));
  return (
    <>
      <PageHeading
        title="Statistics"
        description="See how a little sharing adds up."
      />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          ['Learning hours', (minutes / 60).toFixed(1)],
          ['Completed sessions', completed.length],
          ['Mutual matches', matches.length],
          [
            'Skills on your profile',
            data.profile.teach.length + data.profile.learn.length,
          ],
        ].map(([label, value]) => (
          <div className="panel" key={label}>
            <p className="text-3xl font-bold text-violet-600">{value}</p>
            <p className="mt-3 text-sm text-slate-500">{label}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="panel">
          <h2 className="font-bold">What the community wants to learn</h2>
          <p className="mt-2 text-xs text-slate-500">
            Learning interests from discoverable registered profiles.
          </p>
          <div className="mt-7 space-y-5">
            {data.demand.map((item, index) => (
              <div key={item.skill}>
                <div className="mb-2 flex justify-between text-sm">
                  <span>{item.skill}</span>
                  <span className="text-xs text-slate-400">
                    {item.count} {item.count === 1 ? 'student' : 'students'}
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${index % 2 ? 'bg-pink-400' : 'bg-violet-500'}`}
                    style={{ width: `${(item.count / max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            {!data.demand.length && (
              <p className="text-sm text-slate-500">
                Popular skills appear as students add learning interests.
              </p>
            )}
          </div>
        </section>
        <section className="panel">
          <h2 className="font-bold">Your strongest matches</h2>
          <div className="mt-6 space-y-5">
            {matches
              .sort((a, b) => b.match.score - a.match.score)
              .slice(0, 6)
              .map((student) => (
                <Link
                  className="flex items-center gap-3"
                  to={`/app/matches/${student.id}`}
                  key={student.id}
                >
                  <Avatar name={student.name} src={student.profilePicture} />
                  <span className="flex-1 text-sm font-semibold">
                    {student.name}
                  </span>
                  <span className="badge bg-violet-50 text-violet-700">
                    {student.match.score}%
                  </span>
                </Link>
              ))}
            {!matches.length && (
              <p className="text-sm text-slate-500">
                Complete your skills to see compatible learning partners.
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
