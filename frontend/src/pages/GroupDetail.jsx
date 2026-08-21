import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import Navbar from '../components/Navbar';
import ChatAssistant from '../components/ChatAssistant';
import ItemizedBillSplitter from '../components/ItemizedBillSplitter';
import UpiPayModal from '../components/UpiPayModal';
import GlassCard from '../components/ui/GlassCard';
import Button from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import Avatar from '../components/ui/Avatar';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';

const CATEGORIES = [
  { value: 'food', label: 'Food', icon: '🍔' },
  { value: 'travel', label: 'Travel', icon: '✈️' },
  { value: 'utilities', label: 'Utilities', icon: '💡' },
  { value: 'rent', label: 'Rent', icon: '🏠' },
  { value: 'entertainment', label: 'Entertainment', icon: '🎬' },
  { value: 'other', label: 'Other', icon: '🧾' },
];
const categoryIcon = (c) => CATEGORIES.find((x) => x.value === c)?.icon || '🧾';

const PAGE_SIZE = 10;

export default function GroupDetail() {
  const { groupId } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const socket = useSocket();

  const [group, setGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [payments, setPayments] = useState([]);
  const [settlement, setSettlement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [settlingId, setSettlingId] = useState(null);
  const [itemizerOpen, setItemizerOpen] = useState(false);
  const [upiTarget, setUpiTarget] = useState(null);

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('other');
  const [splitType, setSplitType] = useState('equal');
  const [shares, setShares] = useState({});

  const [filterCategory, setFilterCategory] = useState('all');
  const [search, setSearch] = useState('');

  const loadGroup = useCallback(async () => {
    const { data } = await api.get(`/groups/${groupId}`);
    setGroup(data.data);
  }, [groupId]);

  const loadExpenses = useCallback(
    async (page = 1, overrides = {}) => {
      const params = { page, limit: PAGE_SIZE };
      const cat = overrides.category ?? filterCategory;
      const q = overrides.search ?? search;
      if (cat !== 'all') params.category = cat;
      if (q) params.search = q;
      const { data } = await api.get(`/expenses/group/${groupId}`, { params });
      setExpenses(data.data);
      setPagination(data.pagination);
    },
    [groupId, filterCategory, search]
  );

  const loadPayments = useCallback(async () => {
    const { data } = await api.get(`/payments/group/${groupId}`);
    setPayments(data.data);
  }, [groupId]);

  const calculateSettlement = useCallback(async () => {
    setCalculating(true);
    try {
      const { data } = await api.get(`/settlement/${groupId}`);
      setSettlement(data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not calculate settlement');
    } finally {
      setCalculating(false);
    }
  }, [groupId, toast]);

  useEffect(() => {
    Promise.all([loadGroup(), loadExpenses(1), loadPayments()]).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  // Live updates: join this group's room and refresh whichever section
  // changed, regardless of whether the change came from a teammate, this
  // tab, or the AI assistant.
  useEffect(() => {
    if (!socket) return;

    socket.emit('group:join', groupId);

    const onExpenseChange = (payload) => {
      loadExpenses(pagination.page);
      setSettlement(null);
      if (payload?.paidBy?._id !== user.id) {
        toast.info(`${payload?.paidBy?.name || 'Someone'} updated an expense`);
      }
    };
    const onExpenseDeleted = () => {
      loadExpenses(pagination.page);
      setSettlement(null);
    };
    const onPaymentChange = (payload) => {
      loadPayments();
      setSettlement(null);
      if (payload?.from?._id !== user.id) {
        toast.info(`${payload?.from?.name || 'Someone'} recorded a payment to ${payload?.to?.name || 'someone'}`);
      }
    };
    const onMemberChange = () => {
      loadGroup();
      toast.info('Group membership changed');
    };

    socket.on('expense:created', onExpenseChange);
    socket.on('expense:updated', onExpenseChange);
    socket.on('expense:deleted', onExpenseDeleted);
    socket.on('payment:recorded', onPaymentChange);
    socket.on('payment:deleted', onPaymentChange);
    socket.on('group:member-joined', onMemberChange);
    socket.on('group:member-removed', onMemberChange);

    return () => {
      socket.emit('group:leave', groupId);
      socket.off('expense:created', onExpenseChange);
      socket.off('expense:updated', onExpenseChange);
      socket.off('expense:deleted', onExpenseDeleted);
      socket.off('payment:recorded', onPaymentChange);
      socket.off('payment:deleted', onPaymentChange);
      socket.off('group:member-joined', onMemberChange);
      socket.off('group:member-removed', onMemberChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, groupId, pagination.page, user.id]);

  const isCreator = group && group.createdBy === user?.id;

  const shareTotal = useMemo(
    () => Object.values(shares).reduce((sum, v) => sum + (Number(v) || 0), 0),
    [shares]
  );
  const shareTarget = splitType === 'percentage' ? 100 : Number(amount) || 0;
  const shareValid = splitType === 'equal' || Math.abs(shareTotal - shareTarget) < 0.01;

  const resetForm = () => {
    setDescription('');
    setAmount('');
    setCategory('other');
    setSplitType('equal');
    setShares({});
  };

  const addExpense = async (e) => {
    e.preventDefault();
    if (!group || !amount) return;
    if (!shareValid) {
      toast.error(
        splitType === 'percentage' ? 'Shares must add up to 100%' : 'Shares must add up to the total amount'
      );
      return;
    }

    const splitAmong =
      splitType === 'equal'
        ? group.members.map((m) => ({ user: m._id }))
        : group.members.map((m) => ({ user: m._id, share: Number(shares[m._id] || 0) }));

    setAdding(true);
    try {
      await api.post('/expenses', {
        groupId,
        amount: Number(amount),
        description,
        category,
        splitType,
        splitAmong,
      });
      resetForm();
      await loadExpenses(1);
      setSettlement(null);
      toast.success('Expense added');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add expense');
    } finally {
      setAdding(false);
    }
  };

  const deleteExpense = async (expenseId) => {
    if (!window.confirm('Delete this expense?')) return;
    try {
      await api.delete(`/expenses/${expenseId}`);
      await loadExpenses(pagination.page);
      setSettlement(null);
      toast.success('Expense deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete expense');
    }
  };

  const removeMember = async (memberId) => {
    if (!window.confirm('Remove this member from the group?')) return;
    try {
      await api.delete(`/groups/${groupId}/members/${memberId}`);
      await loadGroup();
      toast.success('Member removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove member');
    }
  };

  const markAsPaid = async (t) => {
    setSettlingId(`${t.from}-${t.to}`);
    try {
      await api.post('/payments', { groupId, from: t.from, to: t.to, amount: t.amount });
      await loadPayments();
      await calculateSettlement();
      toast.success('Payment recorded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not record payment');
    } finally {
      setSettlingId(null);
    }
  };

  const deletePayment = async (paymentId) => {
    if (!window.confirm('Delete this payment record?')) return;
    try {
      await api.delete(`/payments/${paymentId}`);
      await loadPayments();
      setSettlement(null);
      toast.success('Payment deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete payment');
    }
  };

  const handleReceipt = async (file) => {
    if (!file) return;
    const form = new FormData();
    form.append('receipt', file);
    setScanning(true);
    try {
      const { data } = await api.post('/expenses/scan-receipt', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data.data?.message) {
        toast.info(data.data.message);
      } else {
        if (data.data?.amount) setAmount(String(data.data.amount));
        if (data.data?.category) setCategory(data.data.category);
        if (data.data?.description) setDescription(data.data.description);
        toast.success('Receipt scanned — review the details below');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not scan receipt');
    } finally {
      setScanning(false);
    }
  };

  const handleAssistantActions = async (actions) => {
    if (!actions?.length) return;
    await Promise.all([loadExpenses(1), loadPayments()]);
    setSettlement(null);
    const summary = actions
      .map((a) => (a.type === 'add_expense' ? `Added "${a.description}" ₹${a.amount}` : `Recorded payment ₹${a.amount}`))
      .join(' · ');
    toast.success(summary);
  };

  const memberName = (id) => group.members.find((m) => m._id === id)?.name || 'Someone';

  if (loading) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="flex justify-center py-24">
          <Spinner />
        </div>
      </div>
    );
  }

  if (!group) return null;

  return (
    <div className="min-h-screen pb-16">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        <Link to="/dashboard" className="text-sm text-white/40 hover:text-white/70">
          ← Back to groups
        </Link>

        <GlassCard className="mt-3 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold text-white">{group.name}</h1>
              {group.description && <p className="mt-1 text-sm text-white/50">{group.description}</p>}
            </div>
            <button
              onClick={() => {
                navigator.clipboard.writeText(group.inviteCode);
                toast.success('Invite code copied');
              }}
              className="rounded-lg border border-white/10 bg-black/20 px-3 py-1.5 font-mono text-xs text-white/60 hover:text-white"
            >
              {group.inviteCode} 📋
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {group.members.map((m) => (
              <div
                key={m._id}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-3"
              >
                <Avatar name={m.name} size="sm" />
                <span className="text-sm text-white/80">{m.name}</span>
                {isCreator && m._id !== user.id && (
                  <button
                    onClick={() => removeMember(m._id)}
                    className="ml-1 text-white/30 hover:text-red-300"
                    title="Remove member"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="mt-6 p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-white/40">Add Expense</h2>
          <form onSubmit={addExpense} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Description"
                placeholder="Dinner at the beach shack"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
              <Input
                label="Amount (₹)"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.icon} {c.label}
                  </option>
                ))}
              </Select>
              <Select label="Split type" value={splitType} onChange={(e) => setSplitType(e.target.value)}>
                <option value="equal">Split equally</option>
                <option value="percentage">By percentage</option>
                <option value="exact">By exact amount</option>
              </Select>
            </div>

            {splitType !== 'equal' && (
              <div className="rounded-xl border border-white/10 bg-black/15 p-4">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="text-white/50">Per-member share</span>
                  <span className={shareValid ? 'text-emerald-300' : 'text-red-300'}>
                    {shareTotal.toFixed(2)} / {shareTarget.toFixed(2)}
                    {splitType === 'percentage' ? '%' : ''}
                  </span>
                </div>
                <div className="space-y-2">
                  {group.members.map((m) => (
                    <div key={m._id} className="flex items-center gap-3">
                      <Avatar name={m.name} size="sm" />
                      <span className="w-24 truncate text-sm text-white/70">{m.name}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={shares[m._id] ?? ''}
                        onChange={(e) => setShares((s) => ({ ...s, [m._id]: e.target.value }))}
                        placeholder="0"
                        className="w-28 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white outline-none focus:border-brand-400/60"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" loading={adding}>
                Add Expense
              </Button>

              <label className="cursor-pointer">
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                  {scanning ? <Spinner className="h-4 w-4" /> : '📷'} Scan receipt
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={scanning}
                  onChange={(e) => handleReceipt(e.target.files?.[0])}
                />
              </label>

              <Button type="button" variant="secondary" onClick={() => setItemizerOpen(true)}>
                🧾 Split an itemized bill
              </Button>
            </div>
          </form>
        </GlassCard>

        <GlassCard className="mt-6 p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-white/40">Expenses</h2>
            <div className="flex flex-wrap gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') loadExpenses(1);
                }}
                onBlur={() => loadExpenses(1)}
                placeholder="Search description..."
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white outline-none placeholder:text-white/35 focus:border-brand-400/60"
              />
              <select
                value={filterCategory}
                onChange={(e) => {
                  setFilterCategory(e.target.value);
                  loadExpenses(1, { category: e.target.value });
                }}
                className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-xs text-white outline-none [&>option]:bg-[#1a1030]"
              >
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.icon} {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {expenses.length === 0 ? (
            <EmptyState icon="🧾" title="No expenses found" description="Try a different filter, or add one above." />
          ) : (
            <ul className="divide-y divide-white/5">
              {expenses.map((exp) => (
                <li key={exp._id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/5 text-base">
                      {categoryIcon(exp.category)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">{exp.description}</p>
                      <p className="text-xs text-white/40">paid by {exp.paidBy?.name || 'someone'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-white">₹{exp.amount}</span>
                    {exp.paidBy?._id === user.id && (
                      <button
                        onClick={() => deleteExpense(exp._id)}
                        className="text-white/30 hover:text-red-300"
                        title="Delete expense"
                      >
                        🗑
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {pagination.pages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <Button
                size="sm"
                variant="secondary"
                disabled={pagination.page <= 1}
                onClick={() => loadExpenses(pagination.page - 1)}
              >
                ← Prev
              </Button>
              <span className="text-white/40">
                Page {pagination.page} of {pagination.pages}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={pagination.page >= pagination.pages}
                onClick={() => loadExpenses(pagination.page + 1)}
              >
                Next →
              </Button>
            </div>
          )}
        </GlassCard>

        <GlassCard className="mt-6 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-white/40">Settlement</h2>
            <Button size="sm" onClick={calculateSettlement} loading={calculating}>
              Calculate
            </Button>
          </div>

          {settlement && (
            <div className="mt-4">
              {settlement.transactions.length === 0 ? (
                <p className="text-center text-white/60">Everyone is settled up! 🎉</p>
              ) : (
                <ul className="space-y-2">
                  {settlement.transactions.map((t, i) => {
                    const canSettle = t.from === user.id || t.to === user.id;
                    const key = `${t.from}-${t.to}`;
                    return (
                      <li
                        key={i}
                        className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                      >
                        <Avatar name={memberName(t.from)} size="sm" />
                        <span className="font-medium text-white">{memberName(t.from)}</span>
                        <span className="text-white/40">pays</span>
                        <span className="font-bold text-emerald-300">₹{t.amount}</span>
                        <span className="text-white/40">to</span>
                        <Avatar name={memberName(t.to)} size="sm" />
                        <span className="font-medium text-white">{memberName(t.to)}</span>
                        {canSettle && (
                          <div className="ml-auto flex gap-2">
                            {t.from === user.id && (
                              <Button size="sm" variant="secondary" onClick={() => setUpiTarget(t)}>
                                Pay via UPI
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={settlingId === key}
                              onClick={() => markAsPaid(t)}
                            >
                              Mark as paid
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {payments.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/30">Payment history</p>
              <ul className="space-y-1.5">
                {payments.map((p) => (
                  <li key={p._id} className="flex items-center justify-between text-sm text-white/60">
                    <span>
                      {p.from?.name || 'Someone'} → {p.to?.name || 'someone'}:{' '}
                      <span className="font-semibold text-white/80">₹{p.amount}</span>
                      {p.note && <span className="text-white/40"> ({p.note})</span>}
                    </span>
                    {p.from?._id === user.id && (
                      <button
                        onClick={() => deletePayment(p._id)}
                        className="text-white/30 hover:text-red-300"
                        title="Delete payment"
                      >
                        🗑
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </GlassCard>
      </main>

      <ChatAssistant groupId={groupId} onAction={handleAssistantActions} />

      <ItemizedBillSplitter
        open={itemizerOpen}
        onClose={() => setItemizerOpen(false)}
        groupId={groupId}
        members={group.members}
        onCreated={() => {
          loadExpenses(1);
          setSettlement(null);
        }}
      />

      <UpiPayModal
        open={Boolean(upiTarget)}
        onClose={() => setUpiTarget(null)}
        payeeName={upiTarget ? memberName(upiTarget.to) : ''}
        payeeUpiId={upiTarget ? group.members.find((m) => m._id === upiTarget.to)?.upiId : null}
        amount={upiTarget?.amount || 0}
        note={`Settling up in ${group.name}`}
        onConfirm={() => upiTarget && markAsPaid(upiTarget)}
      />
    </div>
  );
}
