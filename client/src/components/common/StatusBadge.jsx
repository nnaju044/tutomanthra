/**
 * Reusable Status Badge component.
 */
export default function StatusBadge({
  isActive,
  status,
  activeLabel = 'Active',
  inactiveLabel = 'Inactive',
}) {
  // If boolean isActive is provided
  if (typeof isActive === 'boolean') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
          isActive
            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
            : 'bg-gray-100 text-gray-600 border border-gray-200'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            isActive ? 'bg-emerald-500' : 'bg-gray-400'
          }`}
        />
        <span>{isActive ? activeLabel : inactiveLabel}</span>
      </span>
    );
  }

  // If status string is provided (e.g. published, draft, archived, waiting, active, paused, completed)
  let badgeStyle = 'bg-gray-100 text-gray-700 border-gray-200';
  let dotColor = 'bg-gray-400';

  if (status === 'published' || status === 'active' || status === 'connected') {
    badgeStyle = 'bg-emerald-100 text-emerald-800 border-emerald-200';
    dotColor = 'bg-emerald-500';
  } else if (status === 'draft' || status === 'waiting') {
    badgeStyle = 'bg-amber-100 text-amber-800 border-amber-200';
    dotColor = 'bg-amber-500';
  } else if (status === 'paused') {
    badgeStyle = 'bg-[#CFEBFF] text-[#292929] border-[#CFEBFF]';
    dotColor = 'bg-blue-500';
  } else if (status === 'archived' || status === 'completed') {
    badgeStyle = 'bg-purple-100 text-purple-800 border-purple-200';
    dotColor = 'bg-purple-500';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border capitalize ${badgeStyle}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span>{status || 'Unknown'}</span>
    </span>
  );
}
