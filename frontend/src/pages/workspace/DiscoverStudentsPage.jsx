import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import Avatar from '../../components/Avatar.jsx';
import Icon from '../../components/Icon.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import SkillTags from '../../components/SkillTags.jsx';
import ConnectButton from '../../components/ConnectButton.jsx';

export default function DiscoverStudentsPage({
  data,
  mutate,
  busy,
  matchesOnly = false,
}) {
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState('All categories');
  const [sort, setSort] = useState('match');
  const query = params.get('q') || '';
  const students = data.students.filter(
    (student) => student.discoverable && (!matchesOnly || student.match.mutual),
  );
  const categories = [
    ...new Set(students.map((student) => student.category).filter(Boolean)),
  ].sort();
  const filtered = students
    .filter(
      (student) =>
        (category === 'All categories' || student.category === category) &&
        [
          student.name,
          student.university,
          student.location,
          ...student.teach,
          ...student.learn,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : b.match.score - a.match.score || a.name.localeCompare(b.name),
    );
  return (
    <>
      <PageHeading
        title={matchesOnly ? 'My Matches' : 'Discover Students'}
        description={
          matchesOnly
            ? 'Two curious minds. Skills that complement each other. A little possibility.'
            : 'Find students who know what you want to learn — and want to learn what you know.'
        }
      />
      <div className="panel mb-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_200px_180px]">
        <div>
          <label className="form-label text-xs" htmlFor="student-search">
            Search students or skills
          </label>
          <div className="relative">
            <Icon
              name="discover"
              className="absolute left-3 top-3 size-5 text-slate-400"
            />
            <input
              className="form-input pl-10"
              id="student-search"
              placeholder="Try a name, university, or skill…"
              value={query}
              onChange={(event) =>
                setParams(event.target.value ? { q: event.target.value } : {}, {
                  replace: true,
                })
              }
            />
          </div>
        </div>
        <div>
          <label className="form-label text-xs" htmlFor="student-category">
            Category
          </label>
          <select
            id="student-category"
            className="form-input"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option>All categories</option>
            {categories.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="form-label text-xs" htmlFor="student-sort">
            Sort by
          </label>
          <select
            id="student-sort"
            className="form-input"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="match">Best match</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
      </div>
      <p className="mb-5 text-xs text-slate-500">
        {filtered.length} {filtered.length === 1 ? 'student' : 'students'} ·{' '}
        {matchesOnly
          ? 'Mutual teaching and learning overlap'
          : 'Find a little common ground'}
      </p>
      <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {filtered.map((student) => (
          <article
            className="panel flex flex-col transition hover:border-violet-200 hover:shadow-md"
            key={student.id}
          >
            <div className="flex items-start justify-between gap-3">
              <Avatar name={student.name} src={student.profilePicture} />
              <span
                className={`badge ${student.match.mutual ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-500'}`}
              >
                {student.match.score}% match
              </span>
            </div>
            <Link
              className="mt-4 text-lg font-bold hover:text-violet-600"
              to={`/app/students/${student.id}`}
            >
              {student.name}
            </Link>
            <p className="mt-1 text-xs text-slate-500">
              {student.university || 'SkillSwap student'}
              {student.location ? ` · ${student.location}` : ''}
            </p>
            <p className="mt-4 line-clamp-2 min-h-10 text-sm leading-relaxed text-slate-500">
              {student.bio ||
                'Ready to learn something new and share a little know-how.'}
            </p>
            <div className="mt-5 space-y-4">
              <div>
                <p className="mb-2 text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                  Can teach
                </p>
                <SkillTags values={student.teach} />
              </div>
              <div>
                <p className="mb-2 text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                  Wants to learn
                </p>
                <SkillTags values={student.learn} learning />
              </div>
            </div>
            <div className="mt-auto flex flex-wrap gap-3 border-t border-slate-100 pt-5 mt-6">
              <Link
                className="btn-secondary px-4 py-2.5 text-xs"
                to={`/app/${matchesOnly ? 'matches' : 'students'}/${student.id}`}
              >
                {matchesOnly ? 'Match details' : 'View profile'}
              </Link>
              <ConnectButton
                student={student}
                data={data}
                mutate={mutate}
                busy={busy}
              />
            </div>
          </article>
        ))}
      </div>
      {!filtered.length && (
        <div className="empty-state py-16">
          <Icon
            name={matchesOnly ? 'matches' : 'discover'}
            className="mx-auto mb-4 size-10 text-violet-400"
          />
          <h2 className="text-lg font-bold text-slate-800">
            {matchesOnly
              ? 'Your next match is still ahead.'
              : 'No students found yet.'}
          </h2>
          <p className="mx-auto mt-3 max-w-md">
            {query || category !== 'All categories'
              ? 'Try another search or category.'
              : matchesOnly
                ? 'Add both teaching and learning skills. Matches appear when another student has complementary interests.'
                : 'Invite a friend to create an account and add their skills. Registered students appear here.'}
          </p>
          <Link className="btn-secondary mt-6 text-sm" to="/app/skills">
            Manage my skills
          </Link>
        </div>
      )}
    </>
  );
}
