/**
 * Reusable Page Header with title, subtitle, and primary action.
 */
export default function PageHeader({
  title,
  description,
  actionLabel,
  actionIcon = 'add',
  onAction,
  children,
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#FFDDB0]/70">
      <div>
        <h1 className="text-2xl font-extrabold text-[#292929] tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-xs sm:text-sm text-gray-600 leading-relaxed">
            {description}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        {children}
        {actionLabel && (
          <button
            type="button"
            onClick={onAction}
            className="px-4 py-2.5 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] text-xs font-bold transition-all shadow-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">
              {actionIcon}
            </span>
            <span>{actionLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}
