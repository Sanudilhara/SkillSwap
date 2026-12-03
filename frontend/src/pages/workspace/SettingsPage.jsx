import { useState } from 'react';
import { Link } from 'react-router';
import Icon from '../../components/Icon.jsx';
import PageHeading from '../../components/PageHeading.jsx';

export default function SettingsPage({ data, mutate, busy }) {
  const [discoverable, setDiscoverable] = useState(
    data.preferences.discoverable !== false,
  );
  return (
    <>
      <PageHeading
        title="Settings"
        description="Make your learning space feel like yours."
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <form
          className="panel"
          onSubmit={(event) => {
            event.preventDefault();
            mutate('settings', { discoverable }, 'PUT');
          }}
        >
          <h2 className="text-lg font-bold">Profile visibility</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            Let other students discover your profile and send skill-exchange
            requests. Existing connections can still access your profile when
            this is off.
          </p>
          <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-violet-100 bg-violet-50/50 p-4">
            <input
              type="checkbox"
              className="mt-1 size-4 accent-violet-600"
              checked={discoverable}
              onChange={(event) => setDiscoverable(event.target.checked)}
            />
            <span>
              <span className="block text-sm font-bold">
                Discoverable profile
              </span>
              <span className="mt-1 block text-xs text-slate-500">
                Appear in student search and matching results.
              </span>
            </span>
          </label>
          <button className="btn-primary mt-6 text-sm" disabled={busy}>
            Save preferences
          </button>
        </form>
        <section className="panel">
          <h2 className="text-lg font-bold">Account & security</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            A little care goes a long way. Keep your password private and use a
            different one for each service.
          </p>
          <div className="mt-6 space-y-4">
            <Link
              className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-sm font-semibold"
              to="/app/settings/password"
            >
              Change password{' '}
              <Icon name="arrow" className="size-4 text-violet-500" />
            </Link>
            <Link
              className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-sm font-semibold"
              to="/app/profile/edit"
            >
              Edit profile{' '}
              <Icon name="arrow" className="size-4 text-violet-500" />
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
