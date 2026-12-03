import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import Icon from '../../components/Icon.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import { formatDate } from '../../utils/portal.js';
import {
  getPartnerName,
  getAcceptedConnections,
  getSessionStatusClass,
} from '../../utils/learning.js';

export default function SessionsPage({ data, mutate, busy }) {
  const [params] = useSearchParams();
  const [showForm, setShowForm] = useState(Boolean(params.get('student')));
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const connections = getAcceptedConnections(data);
  async function schedule(event) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const startsAt = new Date(values.startsAt);
    if (!Number.isFinite(startsAt.getTime()) || startsAt <= new Date()) {
      setError('Choose a valid future date and time.');
      return;
    }
    values.startsAt = startsAt.toISOString();
    const result = await mutate('sessions', values);
    if (result) navigate(`/app/sessions/${result.id}`);
  }
  return (
    <>
      <PageHeading
        title="Sessions"
        description="Make a little time for a new skill."
      >
        <button
          className="btn-primary text-sm"
          onClick={() => setShowForm(!showForm)}
          disabled={!connections.length}
        >
          {showForm ? 'Close form' : '+ Schedule session'}
        </button>
      </PageHeading>
      {showForm && connections.length > 0 && (
        <form className="panel mb-7 space-y-5" onSubmit={schedule}>
          {error && (
            <p className="form-notice" role="alert">
              {error}
            </p>
          )}
          <h2 className="text-lg font-bold">Plan your next exchange</h2>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <div>
              <label className="form-label" htmlFor="session-student">
                Learning partner
              </label>
              <select
                id="session-student"
                className="form-input"
                name="studentId"
                defaultValue={
                  params.get('student') || connections[0]?.studentId
                }
                required
              >
                {connections.map((item) => (
                  <option key={item.id} value={item.studentId}>
                    {getPartnerName(data, item.studentId)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="session-topic">
                Session topic
              </label>
              <input
                id="session-topic"
                className="form-input"
                name="topic"
                placeholder="e.g. Introduction to React"
                maxLength={120}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="session-start">
                Date and time (your local time)
              </label>
              <input
                id="session-start"
                className="form-input"
                type="datetime-local"
                name="startsAt"
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="session-duration">
                Duration
              </label>
              <select
                id="session-duration"
                className="form-input"
                name="duration"
              >
                {[15, 30, 45, 60, 90, 120].map((value) => (
                  <option key={value} value={value}>
                    {value} minutes
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="form-label" htmlFor="session-place">
                Meeting place or link
              </label>
              <input
                id="session-place"
                className="form-input"
                name="location"
                maxLength={300}
                placeholder="Library, video call link, or agree in messages"
              />
            </div>
          </div>
          <div>
            <label className="form-label" htmlFor="session-notes">
              Notes and learning goals
            </label>
            <textarea
              id="session-notes"
              className="form-input"
              name="notes"
              rows={3}
              maxLength={1000}
            />
          </div>
          <p className="text-xs text-slate-500">
            Your partner will receive a notification. Agree on a time together
            before scheduling.
          </p>
          <button className="btn-primary text-sm" disabled={busy}>
            Schedule session
          </button>
        </form>
      )}
      <div className="mb-6 flex flex-wrap gap-2">
        {['all', 'upcoming', 'completed', 'cancelled'].map((value) => (
          <button
            className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize ${filter === value ? 'bg-violet-600 text-white' : 'border border-slate-200 bg-white text-slate-500'}`}
            key={value}
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
          >
            {value}
          </button>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {data.sessions
          .filter((item) => filter === 'all' || item.status === filter)
          .map((item) => (
            <Link
              className="panel transition hover:border-violet-300"
              to={`/app/sessions/${item.id}`}
              key={item.id}
            >
              <div className="flex justify-between gap-3">
                <span className="rounded-xl bg-violet-50 p-3 text-violet-600">
                  <Icon name="sessions" />
                </span>
                <span
                  className={`badge self-start ${getSessionStatusClass(item.status)}`}
                >
                  {item.status}
                </span>
              </div>
              <h2 className="mt-5 font-bold">{item.topic}</h2>
              <p className="mt-2 text-sm text-slate-500">
                With {getPartnerName(data, item.studentId)}
              </p>
              <p className="mt-5 text-xs font-semibold text-violet-600">
                {formatDate(item.startsAt)}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                {item.duration} minutes · View details →
              </p>
            </Link>
          ))}
      </div>
      {!data.sessions.some(
        (item) => filter === 'all' || item.status === filter,
      ) && (
        <div className="empty-state py-14">
          <h2 className="font-bold text-slate-800">
            No {filter === 'all' ? '' : filter} sessions yet.
          </h2>
          <p className="mt-3">
            {connections.length
              ? 'Pick a learning partner and schedule your next exchange.'
              : 'Connect with another student to schedule a session.'}
          </p>
          {!connections.length && (
            <Link className="auth-link mt-4 inline-block" to="/app/matches">
              Find a learning partner →
            </Link>
          )}
        </div>
      )}
    </>
  );
}
