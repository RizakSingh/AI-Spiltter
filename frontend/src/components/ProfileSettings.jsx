import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from './ui/Modal';
import { Input } from './ui/Input';
import Button from './ui/Button';

export default function ProfileSettings({ open, onClose }) {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [upiId, setUpiId] = useState(user?.upiId || '');
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile(upiId.trim());
      toast.success('UPI ID saved');
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save UPI ID');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Payment settings">
      <form onSubmit={save} className="space-y-4">
        <Input
          label="Your UPI ID"
          placeholder="yourname@bank"
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
        />
        <p className="text-xs text-white/40">
          Add this once and group members can pay you back with a scannable UPI QR code instead of typing your
          number into a payment app.
        </p>
        <Button type="submit" loading={saving} className="w-full">
          Save
        </Button>
      </form>
    </Modal>
  );
}
