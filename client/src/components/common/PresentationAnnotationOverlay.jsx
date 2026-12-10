import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../../services/api.js';

const PEN_COLORS = [
  { label: 'Orange', value: '#FF5722' },
  { label: 'Blue', value: '#2563EB' },
  { label: 'Green', value: '#16A34A' },
  { label: 'Charcoal', value: '#292929' },
];

const PEN_SIZES = [2, 4, 8];

export default function PresentationAnnotationOverlay({
  sessionId,
  slideIndex = 0,
  children,
}) {
  const [activeTool, setActiveTool] = useState('none'); // 'none' | 'laser' | 'pen' | 'eraser'
  const [penColor, setPenColor] = useState('#FF5722');
  const [penSize, setPenSize] = useState(4);
  const [confirmClear, setConfirmClear] = useState(false);

  // Per-slide strokes: { [slideKey]: Stroke[] }
  const [annotationsBySlide, setAnnotationsBySlide] = useState({});
  const [historyBySlide, setHistoryBySlide] = useState({});

  const canvasRef = useRef(null);
  const laserCanvasRef = useRef(null);
  const laserPointsRef = useRef([]);
  const laserRafRef = useRef(null);
  const drawingRef = useRef(null);
  const saveTimerRef = useRef(null);

  const slideKey = `slide-${slideIndex}`;
  const currentStrokes = annotationsBySlide[slideKey] || [];
  const currentHistory = historyBySlide[slideKey] || { past: [], future: [] };

  // Load saved annotations for this session
  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    apiRequest(`/sessions/${sessionId}/workspace`)
      .then((res) => {
        if (!cancelled && res.data?.slideAnnotations) {
          setAnnotationsBySlide(res.data.slideAnnotations);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const persistAnnotations = useCallback(
    (nextMap) => {
      if (!sessionId) return;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        apiRequest(`/sessions/${sessionId}/workspace`, {
          method: 'PUT',
          body: JSON.stringify({ slideAnnotations: nextMap }),
        }).catch(() => {});
      }, 600);
    },
    [sessionId],
  );

  // Redraw canvas whenever strokes or slide changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      canvas.width = rect.width;
      canvas.height = rect.height;
    }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const stroke of currentStrokes) {
      if (!stroke.points || stroke.points.length < 2) continue;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(
        stroke.points[0].x * canvas.width,
        stroke.points[0].y * canvas.height,
      );
      for (let i = 1; i < stroke.points.length; i += 1) {
        ctx.lineTo(
          stroke.points[i].x * canvas.width,
          stroke.points[i].y * canvas.height,
        );
      }
      ctx.stroke();
    }
  }, [currentStrokes, slideKey]);

  const clearLaserTrail = useCallback(() => {
    if (laserRafRef.current) {
      window.cancelAnimationFrame(laserRafRef.current);
      laserRafRef.current = null;
    }
    laserPointsRef.current = [];
    const lc = laserCanvasRef.current;
    if (lc) {
      const ctx = lc.getContext('2d');
      ctx?.clearRect(0, 0, lc.width, lc.height);
    }
  }, []);

  const renderLaserTrail = useCallback(() => {
    const step = () => {
      const lc = laserCanvasRef.current;
      if (!lc) {
        laserRafRef.current = null;
        return;
      }
      const rect = lc.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        if (lc.width !== rect.width) lc.width = rect.width;
        if (lc.height !== rect.height) lc.height = rect.height;
      }
      const ctx = lc.getContext('2d');
      ctx.clearRect(0, 0, lc.width, lc.height);

      const now = performance.now();
      const TTL = 1600;
      const active = laserPointsRef.current.filter((p) => now - p.t < TTL);
      laserPointsRef.current = active;

      if (active.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < active.length; i += 1) {
          const p0 = active[i - 1];
          const p1 = active[i];
          const alpha = Math.max(0, 1 - (now - p1.t) / TTL);
          ctx.beginPath();
          ctx.strokeStyle = `rgba(255, 87, 34, ${alpha * 0.85})`;
          ctx.shadowColor = `rgba(239, 68, 68, ${alpha})`;
          ctx.shadowBlur = 12;
          ctx.lineWidth = 10;
          ctx.moveTo(p0.x * lc.width, p0.y * lc.height);
          ctx.lineTo(p1.x * lc.width, p1.y * lc.height);
          ctx.stroke();

          ctx.beginPath();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgba(255, 240, 210, ${alpha})`;
          ctx.lineWidth = 4;
          ctx.moveTo(p0.x * lc.width, p0.y * lc.height);
          ctx.lineTo(p1.x * lc.width, p1.y * lc.height);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (active.length > 0) {
        laserRafRef.current = window.requestAnimationFrame(step);
      } else {
        laserRafRef.current = null;
      }
    };

    step();
  }, []);

  const pushLaserPoint = useCallback(
    (pt) => {
      laserPointsRef.current.push({ x: pt.x, y: pt.y, t: performance.now() });
      if (!laserRafRef.current) {
        laserRafRef.current = window.requestAnimationFrame(renderLaserTrail);
      }
    },
    [renderLaserTrail],
  );

  // Clear laser trail when switching away from laser or unmounting
  useEffect(() => {
    if (activeTool !== 'laser') {
      clearLaserTrail();
    }
    return () => clearLaserTrail();
  }, [activeTool, clearLaserTrail]);

  useEffect(() => {
    if (!confirmClear) return undefined;
    const t = window.setTimeout(() => setConfirmClear(false), 3000);
    return () => window.clearTimeout(t);
  }, [confirmClear]);

  const getNormalizedPoint = (clientX, clientY) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.min(Math.max(0, (clientX - rect.left) / rect.width), 1),
      y: Math.min(Math.max(0, (clientY - rect.top) / rect.height), 1),
    };
  };

  const commitStrokes = (nextStrokes) => {
    setHistoryBySlide((prev) => ({
      ...prev,
      [slideKey]: {
        past: [...(prev[slideKey]?.past || []), currentStrokes],
        future: [],
      },
    }));
    const nextMap = { ...annotationsBySlide, [slideKey]: nextStrokes };
    setAnnotationsBySlide(nextMap);
    persistAnnotations(nextMap);
  };

  const handlePointerDown = (clientX, clientY) => {
    const pt = getNormalizedPoint(clientX, clientY);
    if (!pt) return;

    if (activeTool === 'laser') {
      pushLaserPoint(pt);
      return;
    }

    if (activeTool === 'pen') {
      drawingRef.current = {
        color: penColor,
        size: penSize,
        points: [pt],
      };
      return;
    }

    if (activeTool === 'eraser') {
      const remaining = currentStrokes.filter(
        (s) =>
          !s.points?.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 0.03),
      );
      if (remaining.length !== currentStrokes.length) {
        commitStrokes(remaining);
      }
    }
  };

  const handlePointerMove = (clientX, clientY) => {
    const pt = getNormalizedPoint(clientX, clientY);
    if (!pt) return;

    if (activeTool === 'laser') {
      pushLaserPoint(pt);
      return;
    }

    if (activeTool === 'pen' && drawingRef.current) {
      drawingRef.current.points.push(pt);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        const pts = drawingRef.current.points;
        const prev = pts[pts.length - 2];
        ctx.beginPath();
        ctx.strokeStyle = drawingRef.current.color;
        ctx.lineWidth = drawingRef.current.size;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.moveTo(prev.x * canvas.width, prev.y * canvas.height);
        ctx.lineTo(pt.x * canvas.width, pt.y * canvas.height);
        ctx.stroke();
      }
    }
  };

  const handlePointerUp = () => {
    if (activeTool === 'pen' && drawingRef.current) {
      const stroke = drawingRef.current;
      drawingRef.current = null;
      if (stroke.points.length >= 2) {
        commitStrokes([...currentStrokes, stroke]);
      }
    }
  };

  const handleUndo = () => {
    if (currentHistory.past.length === 0) return;
    const previous = currentHistory.past[currentHistory.past.length - 1];
    setHistoryBySlide((prev) => ({
      ...prev,
      [slideKey]: {
        past: currentHistory.past.slice(0, -1),
        future: [currentStrokes, ...currentHistory.future],
      },
    }));
    const nextMap = { ...annotationsBySlide, [slideKey]: previous };
    setAnnotationsBySlide(nextMap);
    persistAnnotations(nextMap);
  };

  const handleRedo = () => {
    if (currentHistory.future.length === 0) return;
    const next = currentHistory.future[0];
    setHistoryBySlide((prev) => ({
      ...prev,
      [slideKey]: {
        past: [...currentHistory.past, currentStrokes],
        future: currentHistory.future.slice(1),
      },
    }));
    const nextMap = { ...annotationsBySlide, [slideKey]: next };
    setAnnotationsBySlide(nextMap);
    persistAnnotations(nextMap);
  };

  const handleClearSlide = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    if (currentStrokes.length > 0) {
      commitStrokes([]);
    }
  };

  return (
    <div className="space-y-3">
      {/* Presentation + Independent Annotation Overlay */}
      <div className="relative">
        {children}

        <div
          className={`absolute top-[52px] inset-x-0 bottom-0 z-20 ${
            activeTool === 'none'
              ? 'pointer-events-none'
              : activeTool === 'laser'
                ? 'pointer-events-auto cursor-none'
                : 'pointer-events-auto cursor-crosshair'
          }`}
          onMouseDown={(e) => handlePointerDown(e.clientX, e.clientY)}
          onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
          onMouseUp={handlePointerUp}
          onMouseLeave={() => {
            handlePointerUp();
          }}
          onTouchStart={(e) => {
            if (e.touches[0]) {
              handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) {
              handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchEnd={handlePointerUp}
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
          <canvas
            ref={laserCanvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />
        </div>
      </div>

      {/* Annotation Toolbar */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mr-1">
            Annotate:
          </span>
          {[
            { id: 'none', label: 'Interact', icon: 'ads_click' },
            { id: 'laser', label: 'Laser', icon: 'flare' },
            { id: 'pen', label: 'Pen', icon: 'edit' },
            { id: 'eraser', label: 'Eraser', icon: 'ink_eraser' },
          ].map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTool === tool.id
                  ? 'bg-[#FFBE91] text-[#292929]'
                  : 'bg-gray-50 hover:bg-gray-100 text-gray-700'
              }`}
            >
              <span className="material-symbols-outlined text-sm">
                {tool.icon}
              </span>
              <span>{tool.label}</span>
            </button>
          ))}
        </div>

        {activeTool === 'pen' && (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setPenColor(c.value)}
                  title={c.label}
                  style={{ backgroundColor: c.value }}
                  className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                    penColor === c.value
                      ? 'border-[#292929] scale-110'
                      : 'border-white'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1 border-l border-gray-200 pl-2">
              {PEN_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPenSize(sz)}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                    penSize === sz
                      ? 'bg-[#292929] text-white'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {sz}px
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={currentHistory.past.length === 0}
            className="px-2.5 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">undo</span>
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={currentHistory.future.length === 0}
            className="px-2.5 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">redo</span>
            <span>Redo</span>
          </button>
          <button
            type="button"
            onClick={handleClearSlide}
            disabled={currentStrokes.length === 0}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
              confirmClear
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-gray-50 hover:bg-gray-100 text-gray-700'
            }`}
          >
            <span className="material-symbols-outlined text-sm">
              delete_sweep
            </span>
            <span>{confirmClear ? 'Confirm Clear?' : 'Clear Slide'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
