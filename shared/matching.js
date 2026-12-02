export const normalizeSkill = (skill) => skill.trim().toLowerCase();

// Each student's learning wishlist has equal weight in this symmetric score.
export function getMatch(profile, student) {
  const unique = (skills) => [
    ...new Map(
      skills.map((skill) => [normalizeSkill(skill), skill.trim()]),
    ).values(),
  ];
  const overlap = (offered, wanted) =>
    unique(wanted).filter((skill) =>
      offered.some((item) => normalizeSkill(item) === normalizeSkill(skill)),
    );
  const canLearn = overlap(student.teach, profile.learn);
  const canTeach = overlap(profile.teach, student.learn);
  const coverage = (hits, wanted) =>
    wanted.length ? hits.length / unique(wanted).length : 0;
  return {
    canLearn,
    canTeach,
    mutual: canLearn.length > 0 && canTeach.length > 0,
    score: Math.round(
      50 *
        (coverage(canLearn, profile.learn) + coverage(canTeach, student.learn)),
    ),
  };
}
