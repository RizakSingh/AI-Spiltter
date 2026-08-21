import GlassCard from './GlassCard';

export default function Modal({ open, onClose, title, children, className = '' }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <GlassCard
        className={`w-full max-w-md animate-slide-up p-6 ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">{title}</h3>
          <button onClick={onClose} className="text-white/40 hover:text-white/80">
            ✕
          </button>
        </div>
        {children}
      </GlassCard>
    </div>
  );
}
