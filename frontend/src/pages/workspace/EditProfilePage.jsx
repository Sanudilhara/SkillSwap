import { Link, useNavigate } from 'react-router';
import { useState } from 'react';
import PageHeading from '../../components/PageHeading.jsx';
import Avatar from '../../components/Avatar.jsx';
import { prepareProfilePicture } from '../../utils/profilePicture.js';

export default function EditProfilePage({ data, mutate, busy }) {
  const navigate = useNavigate();
  const [picture, setPicture] = useState(data.profile.profilePicture || '');
  const [pictureError, setPictureError] = useState('');
  const [preparing, setPreparing] = useState(false);
  async function selectPicture(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPictureError('');
    setPreparing(true);
    try {
      setPicture(await prepareProfilePicture(file));
    } catch (error) {
      setPictureError(error.message);
    } finally {
      setPreparing(false);
    }
  }
  async function save(event) {
    event.preventDefault();
    if (preparing || busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    values.profilePicture = picture;
    if (await mutate('profile', values, 'PUT')) navigate('/app/profile');
  }
  return (
    <>
      <PageHeading
        title="Edit Profile"
        description="Help your next learning partner get to know you."
      />
      <form className="panel max-w-4xl space-y-6" onSubmit={save}>
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={data.profile.name} src={picture} large />
          <div className="min-w-0 space-y-2">
            <label className="form-label" htmlFor="edit-picture">
              Profile picture
            </label>
            <input
              id="edit-picture"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={selectPicture}
              disabled={busy || preparing}
              aria-describedby="picture-help"
              className="block w-full max-w-sm text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-50 file:px-3 file:py-2 file:font-semibold file:text-violet-700"
            />
            <p id="picture-help" className="text-xs text-slate-500">
              JPEG, PNG, or WebP up to 5 MB. Pictures are cropped to a square.
              Save your profile to apply changes.
            </p>
            {preparing && (
              <p role="status" className="text-sm text-slate-500">
                Preparing picture…
              </p>
            )}
            {pictureError && (
              <p role="alert" className="text-sm text-red-600">
                {pictureError}
              </p>
            )}
            {picture && (
              <button
                type="button"
                className="auth-link text-xs"
                disabled={busy || preparing}
                onClick={() => {
                  setPicture('');
                  setPictureError('');
                }}
              >
                Remove picture
              </button>
            )}
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {[
            ['name', 'Full name'],
            ['university', 'University'],
            ['field', 'Field of study'],
            ['location', 'Location'],
            ['availability', 'Availability'],
            ['category', 'Main skill category'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="form-label" htmlFor={`edit-${key}`}>
                {label}
              </label>
              <input
                id={`edit-${key}`}
                className="form-input"
                name={key}
                defaultValue={data.profile[key]}
                maxLength={key === 'name' ? 100 : 120}
                required={key === 'name'}
                placeholder={
                  key === 'availability'
                    ? 'e.g. Weekday evenings, UTC+2'
                    : label
                }
              />
            </div>
          ))}
        </div>
        <div>
          <label className="form-label" htmlFor="edit-bio">
            About me
          </label>
          <textarea
            id="edit-bio"
            className="form-input min-h-32"
            name="bio"
            defaultValue={data.profile.bio}
            maxLength={600}
            rows={4}
          />
        </div>
        <div className="flex gap-3">
          <button className="btn-primary text-sm" disabled={busy || preparing}>
            Save profile
          </button>
          <Link className="btn-secondary text-sm" to="/app/profile">
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
