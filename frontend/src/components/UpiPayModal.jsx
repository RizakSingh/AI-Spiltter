import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Spinner from './ui/Spinner';
import { useToast } from '../context/ToastContext';

function buildUpiUri({ payeeUpiId, payeeName, amount, note }) {
  const params = new URLSearchParams({
    pa: payeeUpiId,
    pn: payeeName,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}

export default function UpiPayModal({ open, onClose, payeeName, payeeUpiId, amount, note, onConfirm }) {
  const toast = useToast();
  const [qrSrc, setQrSrc] = useState(null);
  const uri = payeeUpiId ? buildUpiUri({ payeeUpiId, payeeName, amount, note }) : null;

  useEffect(() => {
    if (!open || !uri) return;
    let cancelled = false;
    QRCode.toDataURL(uri, { width: 220, margin: 1 }).then((src) => {
      if (!cancelled) setQrSrc(src);
    });
    return () => {
      cancelled = true;
      setQrSrc(null);
    };
  }, [open, uri]);

  return (
    <Modal open={open} onClose={onClose} title={`Pay ${payeeName} via UPI`}>
      {!payeeUpiId ? (
        <p className="text-sm text-white/60">
          {payeeName} hasn't added a UPI ID yet. Ask them to set one from their profile (click their name in the
          navbar), then you'll be able to scan-and-pay here.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <p className="text-2xl font-bold text-white">₹{amount.toFixed(2)}</p>
          <div className="grid h-56 w-56 place-items-center rounded-xl bg-white p-2">
            {qrSrc ? <img src={qrSrc} alt="UPI QR code" className="h-full w-full" /> : <Spinner className="text-brand-500" />}
          </div>
          <p className="text-center text-xs text-white/40">Scan with GPay, PhonePe, Paytm, or any UPI app</p>

          <div className="flex w-full gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                navigator.clipboard.writeText(uri);
                toast.success('Payment link copied');
              }}
            >
              Copy link
            </Button>
            <a href={uri} className="flex-1">
              <Button variant="secondary" className="w-full">
                Open app
              </Button>
            </a>
          </div>

          <Button
            className="w-full"
            onClick={() => {
              onConfirm?.();
              onClose();
            }}
          >
            I've paid — mark as settled
          </Button>
        </div>
      )}
    </Modal>
  );
}
