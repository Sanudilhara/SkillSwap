import { useState } from 'react';
import { Link } from 'react-router';
import Avatar from '../../components/Avatar.jsx';
import Icon from '../../components/Icon.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import SkillTags from '../../components/SkillTags.jsx';

export default function ConnectionsPage({ data, mutate, busy }) {
  const [removing, setRemoving] = useState('');
  const items = data.connections.filter((item) => item.status === 'accepted');
  return (
    <>
      <PageHeading
        title="My Connections"
        description="Your circle of shared curiosity."
      />
      <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {items.map((item) => {
          const student = data.students.find(
            (student) => student.id === item.studentId,
          );
          return (
            <article className="panel" key={item.id}>
              <div className="flex items-center gap-4">
                <Avatar
                  name={student?.name || 'Student'}
                  src={student?.profilePicture}
                />
                <div>
                  <Link
                    className="font-bold"
                    to={`/app/students/${item.studentId}`}
                  >
                    {student?.name || 'Student'}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">
                    {student?.university || 'Learning partner'}
                  </p>
                </div>
                <span className="ml-auto size-2 rounded-full bg-emerald-400" />
              </div>
              <div className="mt-5">
                <SkillTags values={student?.teach || []} />
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  className="btn-primary px-4 py-2.5 text-xs"
                  to={`/app/messages?student=${item.studentId}`}
                >
                  Message
                </Link>
                <Link
                  className="btn-secondary px-4 py-2.5 text-xs"
                  to={`/app/sessions?student=${item.studentId}`}
                >
                  Schedule session
                </Link>
              </div>
              {removing === item.id ? (
                <div className="mt-5 rounded-xl bg-rose-50 p-3 text-xs text-rose-800">
                  <p>
                    Remove this connection? New messages and sessions will be
                    disabled.
                  </p>
                  <div className="mt-3 flex gap-4">
                    <button
                      className="font-bold underline"
                      disabled={busy}
                      onClick={async () => {
                        if (
                          await mutate(
                            `connections/${encodeURIComponent(item.id)}`,
                            { status: 'closed' },
                            'PATCH',
                          )
                        )
                          setRemoving('');
                      }}
                    >
                      Remove connection
                    </button>
                    <button onClick={() => setRemoving('')}>
                      Keep connection
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  className="mt-5 text-xs text-slate-400 hover:text-rose-600"
                  onClick={() => setRemoving(item.id)}
                >
                  Remove connection
                </button>
              )}
            </article>
          );
        })}
      </div>
      {!items.length && (
        <div className="empty-state py-16">
          <Icon
            name="connections"
            className="mx-auto mb-4 size-10 text-violet-400"
          />
          <h2 className="font-bold text-slate-800">
            Your learning circle is waiting.
          </h2>
          <p className="mt-3">
            Find a mutual match and send your first request.
          </p>
          <Link className="btn-primary mt-5 text-sm" to="/app/matches">
            Find a match
          </Link>
        </div>
      )}
    </>
  );
}
