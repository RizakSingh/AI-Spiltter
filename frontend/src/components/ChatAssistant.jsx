import { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import GlassCard from './ui/GlassCard';
import Avatar from './ui/Avatar';
import Spinner from './ui/Spinner';

const SUGGESTIONS = ['How much do I owe?', "What's our settlement plan?", 'What did we spend the most on?'];

export default function ChatAssistant({ groupId, onAction }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || sending) return;

    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: 'user', content }]);
    setInput('');
    setSending(true);

    try {
      const { data } = await api.post(`/chat/${groupId}`, { message: content, history });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.data.reply }]);
      if (data.data.actions?.length) {
        onAction?.(data.data.actions);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: err.response?.data?.message || "Sorry, something went wrong." },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
      {open && (
        <GlassCard className="flex h-[28rem] w-[22rem] max-w-[calc(100vw-3rem)] animate-slide-up flex-col overflow-hidden p-0">
          <div className="flex items-center gap-2 border-b border-white/10 bg-white/5 px-4 py-3">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-linear-to-br from-brand-400 to-fuchsia-500 text-sm">
              ✨
            </span>
            <div>
              <p className="text-sm font-semibold text-white">Group Assistant</p>
              <p className="text-[11px] text-white/40">Ask about balances or add an expense</p>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {messages.length === 0 && (
              <div className="space-y-2">
                <p className="text-xs text-white/40">Try asking:</p>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="block w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-xs text-white/70 hover:bg-white/10"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                {m.role === 'assistant' ? (
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-500/20 text-xs">
                    ✨
                  </span>
                ) : (
                  <Avatar name={user?.name} size="sm" />
                )}
                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                    m.role === 'user' ? 'bg-brand-500/30 text-white' : 'bg-white/8 text-white/85'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-500/20 text-xs">
                  ✨
                </span>
                <Spinner className="h-4 w-4" />
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-center gap-2 border-t border-white/10 p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask the assistant..."
              className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-white/35 focus:border-brand-400/60"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-linear-to-r from-brand-500 to-fuchsia-500 text-white disabled:opacity-40"
            >
              ➤
            </button>
          </form>
        </GlassCard>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        className="grid h-14 w-14 place-items-center rounded-full bg-linear-to-br from-brand-500 to-fuchsia-500 text-2xl text-white shadow-2xl shadow-brand-500/40 transition hover:scale-105"
        title="Group assistant"
      >
        {open ? '✕' : '✨'}
      </button>
    </div>
  );
}
