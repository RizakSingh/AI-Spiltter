const VARIANTS = {
  primary:
    'bg-linear-to-r from-brand-500 to-fuchsia-500 text-white shadow-lg shadow-brand-500/30 hover:brightness-110 focus-visible:outline-brand-300',
  secondary:
    'border border-white/15 bg-white/5 text-white hover:bg-white/10 focus-visible:outline-white/40',
  ghost: 'text-white/70 hover:text-white hover:bg-white/5 focus-visible:outline-white/40',
  danger:
    'border border-red-400/30 bg-red-500/10 text-red-300 hover:bg-red-500/20 focus-visible:outline-red-300',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-sm rounded-lg',
  md: 'px-4 py-2.5 text-sm rounded-xl',
  lg: 'px-6 py-3 text-base rounded-xl',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  children,
  ...props
}) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition
        disabled:cursor-not-allowed disabled:opacity-50
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2
        ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      )}
      {children}
    </button>
  );
}
