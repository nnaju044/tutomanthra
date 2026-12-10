import { useCallback, useEffect, useRef, useState } from 'react';
import { PptxViewer } from '@meshesha/pptxjs/react';
import { apiRequest } from '../../services/api.js';

export default function SessionPresentationViewer({ sessionId, presentation }) {
  const [signedUrl, setSignedUrl] = useState(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [renderingPptx, setRenderingPptx] = useState(false);
  const [error, setError] = useState(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [totalSlides, setTotalSlides] = useState(0);

  const containerRef = useRef(null);
  const pptxViewerRef = useRef(null);

  const loadSignedUrl = useCallback(async () => {
    if (!sessionId || !presentation?.storagePath) {
      setSignedUrl(null);
      return;
    }
    setLoadingUrl(true);
    setError(null);
    setCurrentSlide(0);
    setTotalSlides(0);
    try {
      const res = await apiRequest(
        `/sessions/${sessionId}/presentation/signed-url`,
      );
      setSignedUrl(res.data?.signedUrl || null);
    } catch (err) {
      setError(err.message || 'Failed to load presentation.');
    } finally {
      setLoadingUrl(false);
    }
  }, [sessionId, presentation?.storagePath]);

  useEffect(() => {
    loadSignedUrl();
  }, [loadSignedUrl]);

  const handleFullscreen = () => {
    if (containerRef.current?.requestFullscreen) {
      containerRef.current.requestFullscreen().catch(() => {});
    }
  };

  const handlePrevSlide = useCallback(() => {
    if (pptxViewerRef.current?.prev) {
      pptxViewerRef.current.prev();
    } else if (pptxViewerRef.current?.goTo && currentSlide > 0) {
      pptxViewerRef.current.goTo(currentSlide - 1);
    }
  }, [currentSlide]);

  const handleNextSlide = useCallback(() => {
    if (pptxViewerRef.current?.next) {
      pptxViewerRef.current.next();
    } else if (
      pptxViewerRef.current?.goTo &&
      totalSlides > 0 &&
      currentSlide < totalSlides - 1
    ) {
      pptxViewerRef.current.goTo(currentSlide + 1);
    }
  }, [currentSlide, totalSlides]);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrevSlide();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNextSlide();
    }
  };

  if (!presentation?.storagePath) {
    return (
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/80 p-5 text-center">
        <p className="text-xs font-bold text-gray-600">
          No presentation uploaded for this session
        </p>
      </div>
    );
  }

  const filename = presentation.originalFilename?.toLowerCase() || '';
  const isPdf =
    presentation.mimeType === 'application/pdf' || filename.endsWith('.pdf');
  const isLegacyPpt =
    !isPdf &&
    (presentation.mimeType === 'application/vnd.ms-powerpoint' ||
      filename.endsWith('.ppt'));
  const isPptx = !isPdf && !isLegacyPpt;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={isPptx ? handleKeyDown : undefined}
      className="bg-white rounded-2xl border border-[#FFDDB0]/80 overflow-hidden shadow-xs focus:outline-none"
    >
      <div className="px-4 py-3 bg-[#FFFCE1]/60 border-b border-[#FFDDB0]/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-lg text-[#E07A38]">
            slideshow
          </span>
          <span className="text-xs font-bold text-[#292929] truncate">
            {presentation.originalFilename}
          </span>
          {isPptx && totalSlides > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-white border border-[#FFDDB0] text-[11px] font-mono font-bold text-[#292929]">
              Slide {currentSlide + 1} / {totalSlides}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isPptx && totalSlides > 0 && (
            <div className="flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={handlePrevSlide}
                disabled={currentSlide <= 0}
                className="px-2 py-1 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-[11px] font-bold text-gray-700 disabled:opacity-40 cursor-pointer"
                title="Previous Slide (Left Arrow)"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={handleNextSlide}
                disabled={currentSlide >= totalSlides - 1}
                className="px-2 py-1 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-[11px] font-bold text-gray-700 disabled:opacity-40 cursor-pointer"
                title="Next Slide (Right Arrow)"
              >
                Next
              </button>
            </div>
          )}

          {signedUrl && (
            <a
              href={signedUrl}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-[11px] font-bold text-gray-700 inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-sm">
                open_in_new
              </span>
              <span>Download</span>
            </a>
          )}

          {!isLegacyPpt && (
            <button
              type="button"
              onClick={handleFullscreen}
              className="px-2.5 py-1 rounded-lg bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[11px] font-bold text-[#292929] inline-flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">
                fullscreen
              </span>
              <span>Fullscreen</span>
            </button>
          )}
        </div>
      </div>

      {loadingUrl ? (
        <div className="h-80 flex items-center justify-center text-xs text-gray-500">
          Loading presentation...
        </div>
      ) : error ? (
        <div className="h-60 flex flex-col items-center justify-center gap-2 p-4 text-center">
          <p className="text-xs font-semibold text-red-600">{error}</p>
          <button
            type="button"
            onClick={loadSignedUrl}
            className="px-3 py-1.5 rounded-lg bg-[#FFBE91] text-xs font-bold text-[#292929] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : isLegacyPpt ? (
        <div className="h-60 flex flex-col items-center justify-center gap-3 p-6 text-center bg-gray-50">
          <p className="text-xs font-bold text-gray-700 max-w-md">
            Legacy .ppt format cannot be rendered directly in the browser.
            Please download the file or upload a .pptx version.
          </p>
          {signedUrl && (
            <a
              href={signedUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-xs font-bold text-[#292929]"
            >
              Download .ppt File
            </a>
          )}
        </div>
      ) : isPdf && signedUrl ? (
        <iframe
          src={signedUrl}
          title={presentation.originalFilename || 'Session Presentation'}
          className="w-full h-[460px] border-0 bg-gray-50"
          allowFullScreen
        />
      ) : isPptx && signedUrl ? (
        <div className="relative w-full aspect-video min-h-[420px] max-h-[680px] bg-gray-100 overflow-hidden flex items-center justify-center">
          {renderingPptx && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 text-xs font-semibold text-gray-600">
              Rendering slides...
            </div>
          )}
          <PptxViewer
            key={signedUrl}
            ref={pptxViewerRef}
            src={signedUrl}
            options={{ mode: 'slideshow' }}
            className="w-full h-full"
            onLoad={(pres) => {
              setRenderingPptx(false);
              setTotalSlides(pres?.slides?.length || 0);
              setCurrentSlide(0);
            }}
            onSlideChange={(idx) => setCurrentSlide(idx)}
            onError={(err) => {
              setRenderingPptx(false);
              setError(
                err?.message ||
                  'Failed to render .pptx presentation. Try retrying or downloading.',
              );
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
