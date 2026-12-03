import { useState } from 'react';
import { Link } from 'react-router';
import Avatar from '../../components/Avatar.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import { formatDate } from '../../utils/portal.js';

export default function ConnectionRequestsPage({ data, mutate, busy }) {
  const [tab, setTab] = useState('incoming');
  const items = data.connections.filter((item) =>
    tab === 'history'
      ? item.status !== 'pending'
      : item.status === 'pending' && item.direction === tab,
  );
  return (
    <>
      <PageHeading
        title="Connection Requests"
        description="A new connection starts with a simple hello."
      />
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          ['incoming', 'Received'],
          ['outgoing', 'Sent'],
          ['history', 'History'],
        ].map(([value, label]) => (
          <button
            key={value}
            className={`rounded-xl px-5 py-2.5 text-sm font-semibold ${tab === value ? 'bg-violet-600 text-white' : 'border border-slate-200 bg-white text-slate-500'}`}
            onClick={() => setTab(value)}
            aria-pressed={tab === value}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {items.map((item) => {
          const student = data.students.find(
            (student) => student.id === item.studentId,
          );
          return (
            <article
              className="panel flex flex-wrap items-center justify-between gap-5"
              key={item.id}
            >
              <div className="flex items-center gap-4">
                <Avatar
                  name={student?.name || 'Student'}
                  src={student?.profilePicture}
                />
                <div>
                  <Link
                    className="font-bold hover:text-violet-600"
                    to={`/app/students/${item.studentId}`}
                  >
                    {student?.name || 'Student'}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.direction === 'incoming'
                      ? 'Wants to exchange skills with you'
                      : 'Your exchange request'}{' '}
                    · {formatDate(item.createdAt)}
                  </p>
                  <span className="badge mt-2 bg-violet-50 text-violet-700">
                    {item.status}
                  </span>
                </div>
              </div>
              {item.status === 'pending' && (
                <div className="flex gap-3">
                  {item.direction === 'incoming' ? (
                    <>
                      <button
                        className="btn-primary px-4 py-2.5 text-xs"
                        disabled={busy}
                        onClick={() =>
                          mutate(
                            `connections/${encodeURIComponent(item.id)}`,
                            { status: 'accepted' },
                            'PATCH',
                          )
                        }
                      >
                        Accept
                      </button>
                      <button
                        className="btn-secondary px-4 py-2.5 text-xs"
                        disabled={busy}
                        onClick={() =>
                          mutate(
                            `connections/${encodeURIComponent(item.id)}`,
                            { status: 'declined' },
                            'PATCH',
                          )
                        }
                      >
                        Decline
                      </button>
                    </>
                  ) : (
                    <button
                      className="btn-secondary px-4 py-2.5 text-xs"
                      disabled={busy}
                      onClick={() =>
                        mutate(
                          `connections/${encodeURIComponent(item.id)}`,
                          { status: 'cancelled' },
                          'PATCH',
                        )
                      }
                    >
                      Cancel request
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {!items.length && (
        <div className="empty-state py-14">
          No{' '}
          {tab === 'history'
            ? 'previous'
            : tab === 'incoming'
              ? 'received'
              : 'sent'}{' '}
          requests yet.{' '}
          <Link className="auth-link" to="/app/matches">
            Explore your matches →
          </Link>
        </div>
      )}
    </>
  );
}
