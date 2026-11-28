export default function SkillTags({ values, learning = false }) {
  return (
    <div className="flex flex-wrap gap-2">
      {values.map((value) => (
        <span
          className={`badge ${learning ? 'bg-orange-50 text-orange-700' : 'bg-emerald-50 text-emerald-700'}`}
          key={value}
        >
          {value}
        </span>
      ))}
      {!values.length && (
        <span className="text-xs text-slate-400">No skills added yet</span>
      )}
    </div>
  );
}
