import { useEffect, useState } from 'react';
import { formatDate, portalRequest } from '../utils/portal.js';

export default function StudentReviews({ studentId }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadReviews() {
      setLoading(true);
      setError('');
      setReviews([]);
      try {
        const result = await portalRequest(`students/${studentId}/reviews`);
        if (!cancelled) setReviews(result.reviews);
      } catch (error) {
        if (!cancelled) setError(error.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadReviews();
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const average = reviews.length
    ? (
        reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      ).toFixed(1)
    : null;

  return (
    <section className="panel mt-6" aria-labelledby="student-reviews-title">
      <h2 id="student-reviews-title" className="text-lg font-bold">
        Reviews &amp; Ratings
      </h2>
      {loading ? (
        <p className="mt-4 text-sm text-slate-500" role="status">
          Loading reviews…
        </p>
      ) : error ? (
        <p className="mt-4 text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : reviews.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No reviews yet. Reviews appear after completed learning sessions.
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm text-slate-600">
            <span className="font-bold text-violet-700">
              {average} out of 5
            </span>
            {' · '}
            {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
          </p>
          <div className="mt-5 divide-y divide-slate-100">
            {reviews.map((review) => (
              <article className="py-5 first:pt-0 last:pb-0" key={review.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">{review.authorName}</h3>
                  <p
                    className="text-amber-500"
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    <span aria-hidden="true">
                      {'★'.repeat(review.rating)}
                      <span className="text-slate-200">
                        {'★'.repeat(5 - review.rating)}
                      </span>
                    </span>
                  </p>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                  {review.comment ||
                    'This learning partner left a rating without a comment.'}
                </p>
                <time
                  className="mt-3 block text-xs text-slate-400"
                  dateTime={review.createdAt}
                >
                  {formatDate(review.createdAt)}
                </time>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
