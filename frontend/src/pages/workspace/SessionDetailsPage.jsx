import { useState } from 'react';
import { Link, useParams } from 'react-router';
import Avatar from '../../components/Avatar.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import { formatDate } from '../../utils/portal.js';
import { getPartnerName, getSessionStatusClass } from '../../utils/learning.js';

export default function SessionDetailsPage({ data, mutate, busy }) {
  const { sessionId } = useParams();
  const [confirm, setConfirm] = useState(false);
  const session = data.sessions.find((item) => item.id === sessionId);
  if (!session)
    return (
      <div className="empty-state">
        Session not found.{' '}
        <Link className="auth-link" to="/app/sessions">
          Back to sessions
        </Link>
      </div>
    );
  const ended =
    new Date(session.startsAt).getTime() + session.duration * 60000 <=
    Date.now();
  return (
    <>
      <PageHeading
        title="Session Details"
        description="A little preparation makes a great exchange."
      >
        <Link className="auth-link text-sm" to="/app/sessions">
          ← All sessions
        </Link>
      </PageHeading>
      <div className="panel max-w-4xl">
        <div className="flex flex-wrap justify-between gap-4">
          <h2 className="text-2xl font-bold">{session.topic}</h2>
          <span
            className={`badge self-start ${getSessionStatusClass(session.status)}`}
          >
            {session.status}
          </span>
        </div>
        <div className="mt-7 flex items-center gap-3">
          <Avatar
            name={getPartnerName(data, session.studentId)}
            src={
              data.students.find((student) => student.id === session.studentId)
                ?.profilePicture
            }
          />
          <div>
            <p className="text-xs text-slate-400">Learning partner</p>
            <Link
              className="mt-1 block text-sm font-bold"
              to={`/app/students/${session.studentId}`}
            >
              {getPartnerName(data, session.studentId)}
            </Link>
          </div>
        </div>
        <dl className="mt-8 grid gap-6 sm:grid-cols-2">
          {[
            ['When', formatDate(session.startsAt)],
            ['Duration', `${session.duration} minutes`],
            [
              'Meeting place or link',
              session.location || 'Agree with your partner in messages',
            ],
            ['Learning goals', session.notes || 'No notes added.'],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs font-semibold text-slate-400">{label}</dt>
              <dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
          <Link
            className="btn-secondary text-sm"
            to={`/app/messages?student=${session.studentId}`}
          >
            Message partner
          </Link>
          {session.status === 'upcoming' && (
            <>
              <button
                className="btn-primary text-sm"
                disabled={busy || !ended}
                onClick={() =>
                  mutate(
                    `sessions/${session.id}`,
                    { status: 'completed' },
                    'PATCH',
                  )
                }
              >
                Mark completed
              </button>
              <button
                className="rounded-xl px-4 text-sm text-rose-600"
                onClick={() => setConfirm(true)}
              >
                Cancel session
              </button>
            </>
          )}
          {session.status === 'completed' && (
            <Link
              className="btn-primary text-sm"
              to={`/app/reviews?session=${session.id}`}
            >
              Leave a review
            </Link>
          )}
        </div>
        {session.status === 'upcoming' && !ended && (
          <p className="mt-4 text-xs text-slate-400">
            You can mark this session completed after its scheduled end time.
          </p>
        )}
        {confirm && (
          <div className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
            <p>Cancel this session? Your partner will be notified.</p>
            <div className="mt-4 flex gap-5">
              <button
                disabled={busy}
                className="font-bold underline"
                onClick={async () => {
                  if (
                    await mutate(
                      `sessions/${session.id}`,
                      { status: 'cancelled' },
                      'PATCH',
                    )
                  )
                    setConfirm(false);
                }}
              >
                Yes, cancel session
              </button>
              <button onClick={() => setConfirm(false)}>Keep session</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
