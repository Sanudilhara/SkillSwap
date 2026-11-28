import { Link, useParams } from 'react-router';
import Avatar from '../../components/Avatar.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import SkillTags from '../../components/SkillTags.jsx';
import ConnectButton from '../../components/ConnectButton.jsx';
import StudentReviews from '../../components/StudentReviews.jsx';

export default function StudentDetailsPage({
  data,
  mutate,
  busy,
  matchDetail = false,
}) {
  const { studentId } = useParams();
  const student = data.students.find((item) => item.id === studentId);
  if (!student)
    return (
      <div className="empty-state">
        Student not found or their profile is private.{' '}
        <Link className="auth-link" to="/app/students">
          Discover students
        </Link>
      </div>
    );
  return (
    <>
      <PageHeading
        title={matchDetail ? 'Match Details' : 'Student Profile'}
        description="A little introduction. A world of things to learn."
      >
        <Link
          className="auth-link text-sm"
          to={matchDetail ? '/app/matches' : '/app/students'}
        >
          ← Back
        </Link>
      </PageHeading>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
        <section className="panel overflow-hidden">
          <div className="page-gradient -mx-5 -mt-5 h-32 sm:-mx-6 sm:-mt-6" />
          <div className="relative -mt-10 inline-flex rounded-2xl border-4 border-white">
            <Avatar name={student.name} src={student.profilePicture} large />
          </div>
          <h2 className="mt-4 text-2xl font-bold">{student.name}</h2>
          <p className="mt-2 text-sm text-slate-500">
            {[student.field, student.university, student.location]
              .filter(Boolean)
              .join(' · ') || 'SkillSwap student'}
          </p>
          <h3 className="mt-7 font-bold">About</h3>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
            {student.bio || 'This student hasn’t added a bio yet.'}
          </p>
          <h3 className="mt-6 font-bold">Availability</h3>
          <p className="mt-2 text-sm text-slate-500">
            {student.availability ||
              'Ask this student about a time that works.'}
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-3 font-bold">Can teach</h3>
              <SkillTags values={student.teach} />
            </div>
            <div>
              <h3 className="mb-3 font-bold">Wants to learn</h3>
              <SkillTags values={student.learn} learning />
            </div>
          </div>
        </section>
        <section className="panel">
          <p className="section-label">Your compatibility</p>
          <div className="mt-6 flex items-center gap-5">
            <div
              className="score-ring"
              style={{ '--score': `${student.match.score}%` }}
            >
              <span>
                {student.match.score}
                <small>%</small>
              </span>
            </div>
            <div>
              <h2 className="font-bold">
                {student.match.mutual ? 'A mutual match' : 'Room to grow'}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Based on the skills you each want to learn.
              </p>
            </div>
          </div>
          <meter
            className="sr-only"
            min="0"
            max="100"
            value={student.match.score}
            aria-label="Skill compatibility"
          />
          <div className="mt-7 space-y-6">
            <div>
              <p className="mb-3 text-xs font-bold text-emerald-700">
                YOU CAN LEARN
              </p>
              <SkillTags values={student.match.canLearn} />
            </div>
            <div>
              <p className="mb-3 text-xs font-bold text-orange-700">
                YOU CAN SHARE
              </p>
              <SkillTags values={student.match.canTeach} learning />
            </div>
          </div>
          <p className="mt-6 border-t border-slate-100 pt-5 text-xs leading-relaxed text-slate-500">
            The score averages how much of each student’s learning wishlist the
            other can teach. Both sides need at least one shared skill to
            exchange.
          </p>
          <div className="mt-6">
            <ConnectButton
              student={student}
              data={data}
              mutate={mutate}
              busy={busy}
            />
          </div>
        </section>
      </div>
      <StudentReviews key={studentId} studentId={studentId} />
    </>
  );
}
