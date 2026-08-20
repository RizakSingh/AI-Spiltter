export default function GlassCard({ as: Tag = 'div', className = '', children, ...props }) {
  return (
    <Tag
      className={`rounded-2xl border border-white/10 bg-white/[0.06] shadow-2xl shadow-black/20 backdrop-blur-xl ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}
