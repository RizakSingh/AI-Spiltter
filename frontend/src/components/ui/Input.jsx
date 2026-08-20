export function Input({ label, className = '', ...props }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-xs font-medium text-white/60">{label}</span>}
      <input
        className={`w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white
          placeholder:text-white/35 outline-none transition
          focus:border-brand-400/60 focus:bg-white/10 focus:ring-2 focus:ring-brand-400/30 ${className}`}
        {...props}
      />
    </label>
  );
}

export function Select({ label, className = '', children, ...props }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-xs font-medium text-white/60">{label}</span>}
      <select
        className={`w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white
          outline-none transition focus:border-brand-400/60 focus:bg-white/10 focus:ring-2 focus:ring-brand-400/30
          [&>option]:bg-[#1a1030] ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}
