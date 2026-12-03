import { Link } from 'react-router';
import Icon from './Icon.jsx';

export default function ConnectButton({ student, data, mutate, busy }) {
  const connection = data.connections.find(
    (item) => item.studentId === student.id,
  );
  if (connection?.status === 'accepted')
    return (
      <Link
        className="btn-primary px-4 py-2.5 text-xs"
        to={`/app/messages?student=${student.id}`}
      >
        Send message <Icon name="messages" className="size-4" />
      </Link>
    );
  if (connection?.status === 'pending')
    return (
      <Link className="btn-secondary px-4 py-2.5 text-xs" to="/app/requests">
        {connection.direction === 'incoming'
          ? 'Respond to request'
          : 'Request sent'}
      </Link>
    );
  return (
    <button
      className="btn-primary px-4 py-2.5 text-xs"
      disabled={busy || !student.match.mutual || !student.discoverable}
      onClick={() => mutate('connections', { recipientId: student.id })}
    >
      {student.match.mutual ? 'Request exchange' : 'Mutual skills needed'}
    </button>
  );
}
