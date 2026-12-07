/**
 * Reusable Empty State component.
 */
export default function EmptyState({
  icon = 'inbox',
  title = 'No records found',
  description = 'Get started by creating your first entry.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-12 text-center flex flex-col items-center justify-center">
      <div className="w-14 h-14 rounded-2xl bg-[#FFFCE1] border border-[#FFDDB0] text-[#292929] flex items-center justify-center mb-3">
        <span className="material-symbols-outlined text-3xl">{icon}</span>
      </div>
      <h3 className="text-base font-bold text-[#292929]">{title}</h3>
      <p className="text-xs text-gray-500 max-w-sm mt-1 leading-relaxed">
        {description}
      </p>
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] font-bold text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-sm">add</span>
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
