export default function Spinner({ className = 'h-8 w-8' }) {
  return (
    <div
      className={`animate-spin rounded-full border-2 border-white/15 border-t-brand-400 ${className}`}
    />
  );
}
