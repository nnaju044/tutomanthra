import { useCallback, useEffect, useRef, useState } from 'react';
import { Excalidraw } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import { apiRequest } from '../../services/api.js';
import ErrorBoundary from './ErrorBoundary.jsx';

export default function SessionWhiteboard({ sessionId }) {
  const [initialData, setInitialData] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving' | 'error'
  const [loadError, setLoadError] = useState(null);

  const saveTimerRef = useRef(null);
  const latestSceneRef = useRef(null);

  const fetchWorkspace = useCallback(async () => {
    if (!sessionId) return;
    setLoaded(false);
    setLoadError(null);
    try {
      const res = await apiRequest(`/sessions/${sessionId}/workspace`);
      const scene = res.data?.whiteboardScene;
      if (scene && Array.isArray(scene.elements)) {
        setInitialData({
          elements: scene.elements,
          appState: scene.appState || {},
          files: scene.files || {},
        });
      } else {
        setInitialData({ elements: [] });
      }
      setLoaded(true);
    } catch (err) {
      setLoadError(err.message || 'Failed to load whiteboard.');
    }
  }, [sessionId]);

  useEffect(() => {
    fetchWorkspace();
  }, [fetchWorkspace]);

  const persistScene = useCallback(
    async (scenePayload) => {
      if (!sessionId || !scenePayload) return;
      setSaveState('saving');
      try {
        await apiRequest(`/sessions/${sessionId}/workspace`, {
          method: 'PUT',
          body: JSON.stringify({ whiteboardScene: scenePayload }),
        });
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    },
    [sessionId],
  );

  const handleChange = (elements, appState, files) => {
    if (!loaded) return;
    const payload = {
      elements,
      appState: {
        viewBackgroundColor: appState?.viewBackgroundColor,
        zoom: appState?.zoom,
        scrollX: appState?.scrollX,
        scrollY: appState?.scrollY,
      },
      files,
    };
    latestSceneRef.current = payload;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      persistScene(payload);
    }, 1200);
  };

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-50 bg-white flex flex-col'
          : 'bg-white rounded-3xl border border-[#FFDDB0]/80 overflow-hidden shadow-xs'
      }
    >
      {/* Whiteboard Header */}
      <div className="px-4 py-3 bg-[#FFFCE1]/60 border-b border-[#FFDDB0]/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-lg text-[#E07A38]">
            draw
          </span>
          <h2 className="text-sm font-extrabold text-[#292929]">
            Interactive Whiteboard
          </h2>
          <span className="text-[11px] font-medium text-gray-500">
            {saveState === 'saving'
              ? 'Saving...'
              : saveState === 'error'
                ? 'Save failed'
                : 'Saved'}
          </span>
          {saveState === 'error' && (
            <button
              type="button"
              onClick={() => persistScene(latestSceneRef.current)}
              className="text-[11px] font-bold text-red-600 underline cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="px-3 py-1.5 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-xs font-bold text-[#292929] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-sm">
            {expanded ? 'close_fullscreen' : 'open_in_full'}
          </span>
          <span>
            {expanded ? 'Return to Lesson Presenter' : 'Expand Whiteboard'}
          </span>
        </button>
      </div>

      {/* Whiteboard Canvas */}
      {loadError ? (
        <div className="h-[520px] flex flex-col items-center justify-center gap-2 p-6 text-center">
          <p className="text-xs font-semibold text-red-600">{loadError}</p>
          <button
            type="button"
            onClick={fetchWorkspace}
            className="px-3 py-1.5 rounded-lg bg-[#FFBE91] text-xs font-bold text-[#292929] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : !loaded ? (
        <div className="h-[520px] flex items-center justify-center text-xs text-gray-500">
          Loading interactive whiteboard...
        </div>
      ) : (
        <div className={expanded ? 'flex-1 w-full' : 'w-full h-[520px]'}>
          <ErrorBoundary fallbackMessage="Interactive whiteboard failed to initialize.">
            <Excalidraw
              key={`${sessionId}-${loaded}`}
              initialData={initialData}
              onChange={handleChange}
            />
          </ErrorBoundary>
        </div>
      )}
    </div>
  );
}
