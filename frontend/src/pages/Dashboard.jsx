import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/Navbar';
import GlassCard from '../components/ui/GlassCard';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import Avatar from '../components/ui/Avatar';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';

export default function Dashboard() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const { user } = useAuth();
  const toast = useToast();

  const fetchGroups = async () => {
    const { data } = await api.get('/groups');
    setGroups(data.data);
  };

  useEffect(() => {
    fetchGroups().finally(() => setLoading(false));
  }, []);

  const createGroup = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await api.post('/groups', { name });
      setName('');
      await fetchGroups();
      toast.success('Group created');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create group');
    } finally {
      setCreating(false);
    }
  };

  const joinGroup = async (e) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setJoining(true);
    try {
      await api.post('/groups/join', { inviteCode });
      setInviteCode('');
      await fetchGroups();
      toast.success('Joined group');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not join group');
    } finally {
      setJoining(false);
    }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    toast.success('Invite code copied');
  };

  return (
    <div className="min-h-screen pb-16">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        <h1 className="text-2xl font-extrabold text-white">Hi, {user?.name} 👋</h1>
        <p className="mt-1 text-sm text-white/50">Here's what's happening across your groups.</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <GlassCard className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-white/80">Create a group</h2>
            <form onSubmit={createGroup} className="flex gap-2">
              <Input
                placeholder="e.g. Goa Trip"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" loading={creating} className="shrink-0">
                Create
              </Button>
            </form>
          </GlassCard>

          <GlassCard className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-white/80">Join with invite code</h2>
            <form onSubmit={joinGroup} className="flex gap-2">
              <Input
                placeholder="e.g. a1b2c3d4"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" variant="secondary" loading={joining} className="shrink-0">
                Join
              </Button>
            </form>
          </GlassCard>
        </div>

        <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-white/40">
          Your Groups
        </h2>

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : groups.length === 0 ? (
          <EmptyState
            icon="👥"
            title="No groups yet"
            description="Create a group or join one with an invite code to get started."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {groups.map((g) => (
              <GlassCard
                key={g._id}
                className="group flex flex-col justify-between p-5 transition hover:border-brand-400/40 hover:bg-white/9"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <h3 className="text-lg font-bold text-white">{g.name}</h3>
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-500/20 text-sm text-brand-200">
                      {g.members?.length ?? 0}
                    </span>
                  </div>
                  {g.description && <p className="mt-1 text-sm text-white/45">{g.description}</p>}
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <button
                    onClick={() => copyCode(g.inviteCode)}
                    className="rounded-lg border border-white/10 bg-black/20 px-2.5 py-1 font-mono text-xs text-white/60 hover:text-white"
                    title="Copy invite code"
                  >
                    {g.inviteCode} 📋
                  </button>
                  <Link to={`/groups/${g._id}`}>
                    <Button size="sm" variant="secondary">
                      Open →
                    </Button>
                  </Link>
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
