import { Link } from 'react-router';
import Icon from '../../components/Icon.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import { formatDate } from '../../utils/portal.js';

export default function NotificationsPage({ data, mutate, busy }) {
  return (
    <>
      <PageHeading
        title="Notifications"
        description="The little updates that keep your learning moving."
      >
        <button
          className="btn-secondary text-sm"
          disabled={busy || !data.notifications.some((item) => !item.read)}
          onClick={() => mutate('notifications/read', {})}
        >
          Mark all as read
        </button>
      </PageHeading>
      <div className="panel divide-y divide-slate-100">
        {data.notifications.map((item) => (
          <Link
            className="flex items-start gap-4 py-5 first:pt-0 last:pb-0"
            key={item.id}
            to={item.path}
          >
            <span
              className={`rounded-xl p-3 ${item.read ? 'bg-slate-100 text-slate-400' : 'bg-violet-100 text-violet-600'}`}
            >
              <Icon name="notifications" />
            </span>
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold">{item.title}</h2>
                {!item.read && (
                  <span className="size-2 rounded-full bg-pink-500" />
                )}
              </div>
              <p className="mt-1 text-sm text-slate-500">{item.description}</p>
              <p className="mt-2 text-xs text-slate-400">
                {formatDate(item.createdAt)}
              </p>
            </div>
            <Icon name="arrow" className="mt-2 size-4 text-slate-400" />
          </Link>
        ))}
        {!data.notifications.length && (
          <div className="py-12 text-center text-sm text-slate-500">
            All quiet for now. New requests, messages and session updates will
            appear here.
          </div>
        )}
      </div>
    </>
  );
}
