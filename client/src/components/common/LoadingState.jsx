/**
 * Reusable Loading Spinner for tables, cards, and views.
 */
export default function LoadingState({
  message = 'Loading curriculum data...',
}) {
  return (
    <div className="bg-white/80 rounded-2xl border border-[#FFDDB0]/70 p-12 text-center flex flex-col items-center justify-center">
      <div className="w-10 h-10 rounded-xl bg-[#FFBE91]/30 flex items-center justify-center text-[#292929] animate-spin mb-3">
        <span className="material-symbols-outlined text-2xl">
          progress_activity
        </span>
      </div>
      <p className="text-xs font-semibold text-gray-600">{message}</p>
    </div>
  );
}
