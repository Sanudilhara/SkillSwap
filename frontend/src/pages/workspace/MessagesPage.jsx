import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import Avatar from '../../components/Avatar.jsx';
import Icon from '../../components/Icon.jsx';
import PageHeading from '../../components/PageHeading.jsx';
import { formatDate } from '../../utils/portal.js';
import {
  getPartnerName,
  getAcceptedConnections,
} from '../../utils/learning.js';

export default function MessagesPage({ data, mutate, busy }) {
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState('');
  const end = useRef(null);
  const connections = getAcceptedConnections(data);
  const peers = [
    ...new Set([
      ...connections.map((item) => item.studentId),
      ...data.messages.map((item) =>
        item.members.find((id) => id !== data.profile.id),
      ),
    ]),
  ];
  const selected = params.get('student') || peers[0];
  const canSend = connections.some((item) => item.studentId === selected);
  const thread = data.messages.filter((item) =>
    item.members.includes(selected),
  );
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [thread.length, selected]);
  useEffect(() => {
    setDraft('');
  }, [selected]);
  async function send(event) {
    event.preventDefault();
    if (busy || !canSend || !draft.trim()) return;
    if (
      await mutate(
        'messages',
        { recipientId: selected, text: draft },
        'POST',
        'Message sent.',
      )
    )
      setDraft('');
  }
  return (
    <>
      <PageHeading
        title="Messages"
        description="A conversation can be the start of something great."
      />
      <div className="message-layout">
        <aside className="border-b border-slate-100 bg-white p-4 md:border-r md:border-b-0">
          <h2 className="px-2 text-sm font-bold">Your conversations</h2>
          <p className="mb-4 mt-2 px-2 text-xs text-slate-400">
            Updates refresh every 20 seconds.
          </p>
          <div className="space-y-2">
            {peers.map((id) => (
              <button
                className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ${selected === id ? 'bg-violet-50' : 'hover:bg-slate-50'}`}
                key={id}
                disabled={busy}
                onClick={() => setParams({ student: id })}
              >
                <Avatar
                  name={getPartnerName(data, id)}
                  src={
                    data.students.find((student) => student.id === id)
                      ?.profilePicture
                  }
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">
                    {getPartnerName(data, id)}
                  </span>
                  <span className="mt-1 block truncate text-xs text-slate-400">
                    {data.messages
                      .filter((item) => item.members.includes(id))
                      .at(-1)?.text || 'Say a little hello'}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {!peers.length && (
            <p className="px-2 py-6 text-sm leading-relaxed text-slate-500">
              Connect with a student to start a conversation.
            </p>
          )}
        </aside>
        <section className="flex min-h-[520px] min-w-0 flex-col bg-white">
          {selected && peers.includes(selected) ? (
            <>
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
                <Avatar
                  name={getPartnerName(data, selected)}
                  src={
                    data.students.find((student) => student.id === selected)
                      ?.profilePicture
                  }
                />
                <div>
                  <Link
                    className="text-sm font-bold"
                    to={`/app/students/${selected}`}
                  >
                    {getPartnerName(data, selected)}
                  </Link>
                  <p className="mt-1 text-xs text-slate-400">
                    {canSend
                      ? 'Connected learning partner'
                      : 'Connection closed · read-only conversation'}
                  </p>
                </div>
              </div>
              <div className="max-h-[500px] flex-1 space-y-4 overflow-y-auto bg-slate-50/50 p-5">
                {thread.map((message) => (
                  <div
                    className={`flex ${message.senderId === data.profile.id ? 'justify-end' : 'justify-start'}`}
                    key={message.id}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 ${message.senderId === data.profile.id ? 'rounded-br-sm bg-violet-600 text-white' : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700'}`}
                    >
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                        {message.text}
                      </p>
                      <p
                        className={`mt-2 text-[10px] ${message.senderId === data.profile.id ? 'text-violet-200' : 'text-slate-400'}`}
                      >
                        {formatDate(message.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
                {!thread.length && (
                  <p className="py-20 text-center text-sm text-slate-400">
                    Introduce yourself and a skill you’d love to exchange.
                  </p>
                )}
                <div ref={end} />
              </div>
              <form
                className="flex items-end gap-3 border-t border-slate-100 p-4"
                onSubmit={send}
              >
                <label className="sr-only" htmlFor="message-draft">
                  Message
                </label>
                <textarea
                  id="message-draft"
                  className="form-input min-h-12 resize-y"
                  rows={2}
                  maxLength={2000}
                  required
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={
                    canSend
                      ? 'Share a little hello…'
                      : 'This connection is closed'
                  }
                  disabled={!canSend || busy}
                />
                <button
                  className="btn-primary px-4 text-sm"
                  disabled={!canSend || !draft.trim() || busy}
                >
                  Send <Icon name="arrow" className="size-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <Icon name="messages" className="size-12 text-violet-300" />
              <h2 className="mt-5 font-bold">Make a little conversation.</h2>
              <p className="mt-3 text-sm text-slate-500">
                Choose a connection or find your next learning partner.
              </p>
              <Link
                className="btn-secondary mt-6 text-sm"
                to="/app/connections"
              >
                View connections
              </Link>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
