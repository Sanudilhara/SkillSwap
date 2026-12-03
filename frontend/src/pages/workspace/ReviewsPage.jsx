import { useSearchParams } from 'react-router';
import PageHeading from '../../components/PageHeading.jsx';
import { formatDate } from '../../utils/portal.js';
import { getPartnerName } from '../../utils/learning.js';

export default function ReviewsPage({ data, mutate, busy }) {
  const [params] = useSearchParams();
  const eligible = data.sessions.filter(
    (item) =>
      item.status === 'completed' &&
      !data.reviews.some(
        (review) =>
          review.sessionId === item.id && review.authorId === data.profile.id,
      ),
  );
  async function publish(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await mutate('reviews', Object.fromEntries(new FormData(form))))
      form.reset();
  }
  const received = data.reviews.filter(
    (item) => item.recipientId === data.profile.id,
  );
  const average = received.length
    ? (
        received.reduce((sum, item) => sum + item.rating, 0) / received.length
      ).toFixed(1)
    : '—';
  return (
    <>
      <PageHeading
        title="Reviews & Ratings"
        description="Celebrate the people who helped you learn."
      />
      <div className="panel mb-6 flex items-center gap-5">
        <span className="text-4xl font-bold text-violet-600">{average}</span>
        <div>
          <p className="font-bold">Your learning partner rating</p>
          <p className="mt-1 text-xs text-slate-500">
            Based on {received.length} completed-session{' '}
            {received.length === 1 ? 'review' : 'reviews'}
          </p>
        </div>
      </div>
      {eligible.length > 0 && (
        <form className="panel mb-6 space-y-5" onSubmit={publish}>
          <h2 className="font-bold">Share a little appreciation</h2>
          <div className="grid gap-5 sm:grid-cols-[1fr_160px]">
            <div>
              <label className="form-label" htmlFor="review-session">
                Completed session
              </label>
              <select
                id="review-session"
                name="sessionId"
                className="form-input"
                defaultValue={params.get('session') || eligible[0].id}
              >
                {eligible.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.topic} · {getPartnerName(data, item.studentId)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="review-rating">
                Rating
              </label>
              <select id="review-rating" className="form-input" name="rating">
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value} {value === 1 ? 'star' : 'stars'}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="form-label" htmlFor="review-comment">
              Your experience
            </label>
            <textarea
              id="review-comment"
              className="form-input"
              name="comment"
              rows={3}
              maxLength={1000}
              placeholder="What did you enjoy learning together?"
            />
          </div>
          <button className="btn-primary text-sm" disabled={busy}>
            Publish review
          </button>
        </form>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {data.reviews.map((item) => (
          <article className="panel" key={item.id}>
            <div className="flex flex-wrap justify-between gap-3">
              <p
                className="text-lg tracking-widest text-amber-500"
                aria-label={`${item.rating} out of 5 stars`}
              >
                {'★'.repeat(item.rating)}
                <span className="text-slate-200">
                  {'★'.repeat(5 - item.rating)}
                </span>
              </p>
              <span className="badge bg-violet-50 text-violet-600">
                {item.authorId === data.profile.id ? 'Given' : 'Received'}
              </span>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
              {item.comment ||
                'A little appreciation for a shared learning experience.'}
            </p>
            <p className="mt-5 text-xs font-semibold text-slate-600">
              {item.authorId === data.profile.id
                ? `To ${getPartnerName(data, item.recipientId)}`
                : `From ${getPartnerName(data, item.authorId)}`}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {formatDate(item.createdAt)}
            </p>
          </article>
        ))}
      </div>
      {!data.reviews.length && (
        <div className="empty-state">
          Reviews become available after completing an exchange session.
        </div>
      )}
    </>
  );
}
