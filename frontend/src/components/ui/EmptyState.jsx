export default function EmptyState({ icon = '✨', title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
      <div className="text-3xl">{icon}</div>
      <p className="font-semibold text-white/80">{title}</p>
      {description && <p className="max-w-xs text-sm text-white/45">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
