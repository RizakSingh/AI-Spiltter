const PALETTE = [
  'from-violet-500 to-fuchsia-500',
  'from-sky-500 to-cyan-400',
  'from-amber-500 to-orange-500',
  'from-emerald-500 to-teal-400',
  'from-rose-500 to-pink-500',
  'from-indigo-500 to-blue-500',
];

function hashName(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return Math.abs(hash);
}

export default function Avatar({ name = '?', size = 'md', className = '' }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?';

  const gradient = PALETTE[hashName(name) % PALETTE.length];
  const sizeClass = { sm: 'h-7 w-7 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' }[size];

  return (
    <div
      title={name}
      className={`flex shrink-0 items-center justify-center rounded-full bg-linear-to-br ${gradient}
        font-semibold text-white ring-2 ring-white/10 ${sizeClass} ${className}`}
    >
      {initials}
    </div>
  );
}
