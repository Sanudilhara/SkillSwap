export const getPartnerName = (data, id) =>
  data.students.find((student) => student.id === id)?.name ||
  'Learning partner';
export const getAcceptedConnections = (data) =>
  data.connections.filter((item) => item.status === 'accepted');
export const getSessionStatusClass = (status) =>
  status === 'completed'
    ? 'bg-emerald-50 text-emerald-700'
    : status === 'cancelled'
      ? 'bg-slate-100 text-slate-500'
      : 'bg-violet-50 text-violet-700';
