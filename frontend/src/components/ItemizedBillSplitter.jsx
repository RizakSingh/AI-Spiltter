import { useMemo, useState } from 'react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import Modal from './ui/Modal';
import Button from './ui/Button';
import { Input } from './ui/Input';
import Avatar from './ui/Avatar';
import Spinner from './ui/Spinner';

const round2 = (n) => Math.round(n * 100) / 100;
let nextRowId = 1;

function computeShares(items, members, taxAndService) {
  const subtotalByMember = new Map(members.map((m) => [m._id, 0]));
  let itemSubtotal = 0;
  let fullyAssigned = true;

  for (const item of items) {
    const price = Number(item.price) || 0;
    itemSubtotal += price;
    if (item.assignedTo.length === 0) {
      fullyAssigned = false;
      continue;
    }
    const perHead = price / item.assignedTo.length;
    for (const memberId of item.assignedTo) {
      subtotalByMember.set(memberId, (subtotalByMember.get(memberId) || 0) + perHead);
    }
  }

  const attributedSubtotal = [...subtotalByMember.values()].reduce((a, b) => a + b, 0);
  const shares = new Map();
  for (const [memberId, sub] of subtotalByMember) {
    const extra = attributedSubtotal > 0 ? taxAndService * (sub / attributedSubtotal) : 0;
    shares.set(memberId, sub + extra);
  }

  const total = round2(itemSubtotal + taxAndService);

  // Rounding correction: nudge the largest share so shares sum exactly to
  // `total` (the backend's exact-split validator requires it within 1 paisa).
  const rounded = new Map([...shares].map(([id, v]) => [id, round2(v)]));
  const roundedSum = round2([...rounded.values()].reduce((a, b) => a + b, 0));
  const diff = round2(total - roundedSum);
  if (diff !== 0) {
    const [largestId] = [...rounded.entries()].sort((a, b) => b[1] - a[1])[0] || [];
    if (largestId != null) rounded.set(largestId, round2(rounded.get(largestId) + diff));
  }

  return { shares: rounded, total, fullyAssigned: fullyAssigned && items.length > 0 };
}

export default function ItemizedBillSplitter({ open, onClose, groupId, members, onCreated }) {
  const toast = useToast();
  const [description, setDescription] = useState('Itemized bill');
  const [items, setItems] = useState([]);
  const [tax, setTax] = useState('0');
  const [serviceCharge, setServiceCharge] = useState('0');
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { shares, total, fullyAssigned } = useMemo(
    () => computeShares(items, members, (Number(tax) || 0) + (Number(serviceCharge) || 0)),
    [items, members, tax, serviceCharge]
  );

  const reset = () => {
    setDescription('Itemized bill');
    setItems([]);
    setTax('0');
    setServiceCharge('0');
  };

  const close = () => {
    reset();
    onClose();
  };

  const addBlankItem = () => {
    setItems((prev) => [...prev, { id: nextRowId++, name: '', price: '', assignedTo: [] }]);
  };

  const updateItem = (id, patch) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const toggleAssignee = (id, memberId) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              assignedTo: it.assignedTo.includes(memberId)
                ? it.assignedTo.filter((m) => m !== memberId)
                : [...it.assignedTo, memberId],
            }
          : it
      )
    );
  };

  const handleUpload = async (file) => {
    if (!file) return;
    const form = new FormData();
    form.append('receipt', file);
    setParsing(true);
    try {
      const { data } = await api.post('/expenses/parse-receipt-items', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data.data?.message) {
        toast.info(data.data.message);
      } else {
        setItems(
          (data.data.items || []).map((it) => ({
            id: nextRowId++,
            name: it.name,
            price: it.price,
            assignedTo: [],
          }))
        );
        setTax(String(data.data.tax || 0));
        setServiceCharge(String(data.data.serviceCharge || 0));
        toast.success(`Found ${data.data.items?.length || 0} items — tap who had what`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not read the receipt');
    } finally {
      setParsing(false);
    }
  };

  const submit = async () => {
    if (items.length === 0) {
      toast.error('Add at least one item');
      return;
    }
    if (!fullyAssigned) {
      toast.error('Every item needs at least one person assigned');
      return;
    }

    const splitAmong = [...shares.entries()].filter(([, share]) => share > 0).map(([user, share]) => ({ user, share }));

    setSubmitting(true);
    try {
      await api.post('/expenses', {
        groupId,
        amount: total,
        description: description || 'Itemized bill',
        category: 'food',
        splitType: 'exact',
        splitAmong,
      });
      toast.success('Itemized expense added');
      onCreated?.();
      close();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create the expense');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={close} title="Split an itemized bill" className="max-w-lg">
      <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        <label className="cursor-pointer">
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
            {parsing ? <Spinner className="h-4 w-4" /> : '📷'} Upload receipt photo
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={parsing}
            onChange={(e) => handleUpload(e.target.files?.[0])}
          />
        </label>

        <Input label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/10 py-6 text-center text-sm text-white/40">
            Upload a photo, or add items manually below.
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="flex gap-2">
                  <input
                    value={item.name}
                    onChange={(e) => updateItem(item.id, { name: e.target.value })}
                    placeholder="Item name"
                    className="flex-1 rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-sm text-white outline-none focus:border-brand-400/60"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={item.price}
                    onChange={(e) => updateItem(item.id, { price: e.target.value })}
                    placeholder="Price"
                    className="w-24 rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-sm text-white outline-none focus:border-brand-400/60"
                  />
                  <button onClick={() => removeItem(item.id)} className="text-white/30 hover:text-red-300">
                    🗑
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {members.map((m) => {
                    const active = item.assignedTo.includes(m._id);
                    return (
                      <button
                        key={m._id}
                        onClick={() => toggleAssignee(item.id, m._id)}
                        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-xs transition ${
                          active
                            ? 'border-brand-400/60 bg-brand-500/25 text-white'
                            : 'border-white/10 bg-transparent text-white/40 hover:text-white/70'
                        }`}
                      >
                        <Avatar name={m.name} size="sm" />
                        {m.name.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
                {item.assignedTo.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-300/80">Not assigned to anyone yet</p>
                )}
              </div>
            ))}
          </div>
        )}

        <button onClick={addBlankItem} className="text-xs font-medium text-brand-300 hover:text-brand-200">
          + Add item manually
        </button>

        <div className="grid grid-cols-2 gap-3">
          <Input label="Tax (₹)" type="number" step="0.01" value={tax} onChange={(e) => setTax(e.target.value)} />
          <Input
            label="Service charge (₹)"
            type="number"
            step="0.01"
            value={serviceCharge}
            onChange={(e) => setServiceCharge(e.target.value)}
          />
        </div>

        {items.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-black/15 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/30">Per-person total</p>
            <ul className="space-y-1 text-sm">
              {members.map((m) => (
                <li key={m._id} className="flex items-center justify-between text-white/70">
                  <span className="flex items-center gap-2">
                    <Avatar name={m.name} size="sm" />
                    {m.name}
                  </span>
                  <span className="font-semibold text-white">₹{(shares.get(m._id) || 0).toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-white">
              <span>Total</span>
              <span>₹{total.toFixed(2)}</span>
            </div>
          </div>
        )}

        <Button className="w-full" loading={submitting} disabled={items.length === 0} onClick={submit}>
          Create expense
        </Button>
      </div>
    </Modal>
  );
}
