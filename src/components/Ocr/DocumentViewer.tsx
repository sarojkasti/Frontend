import React, { useEffect, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Maximize2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { OcrDocument } from '@/types/ocr';
import { UserAvatarBadge } from './UserAvatarBadge';

interface DocumentViewerProps {
  documents: OcrDocument[];
  activeDoc: OcrDocument | null;
  onSelectDoc: (docId: string) => void;
}

const backendURI = import.meta.env.VITE_BACKEND_URI || 'http://localhost:7777';

const ZOOM_PRESETS = [0.5, 0.75, 1, 1.5, 2];

export const DocumentViewer: React.FC<DocumentViewerProps> = ({
  documents,
  activeDoc,
  onSelectDoc
}) => {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
  }, [activeDoc?.id]);

  useEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      setZoom((z) => Math.min(3.5, Math.max(0.3, Number((z + delta).toFixed(2)))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const imageSrc = activeDoc
    ? `${backendURI}${activeDoc.imageUrl.startsWith('/') ? '' : '/'}${activeDoc.imageUrl}`
    : '';

  const activeIndex = documents.findIndex((d) => d.id === activeDoc?.id);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y)
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleDoubleClick = () => {
    if (zoom > 1.2) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else {
      setZoom(1.8);
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-100 text-slate-800 overflow-hidden rounded-xl border border-slate-200 shadow-sm">
      {/* Light Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 text-xs">
        {/* Page Navigation */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => activeIndex > 0 && onSelectDoc(documents[activeIndex - 1].id)}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
            title="Previous Page (← or Alt+←)"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-1.5 font-mono text-[11px] font-semibold text-slate-700">
            {activeIndex >= 0 ? `${activeIndex + 1} / ${documents.length}` : '0 / 0'}
          </span>
          <button
            type="button"
            disabled={activeIndex < 0 || activeIndex >= documents.length - 1}
            onClick={() =>
              activeIndex >= 0 &&
              activeIndex < documents.length - 1 &&
              onSelectDoc(documents[activeIndex + 1].id)
            }
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
            title="Next Page (→ or Alt+→)"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.2).toFixed(2))))}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            title="Zoom Out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <select
            value={ZOOM_PRESETS.includes(zoom) ? zoom : 'custom'}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (Number.isFinite(val)) setZoom(val);
            }}
            className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] font-mono text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            {!ZOOM_PRESETS.includes(zoom) && (
              <option value="custom">{Math.round(zoom * 100)}%</option>
            )}
            {ZOOM_PRESETS.map((preset) => (
              <option key={preset} value={preset}>
                {Math.round(preset * 100)}%
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.2).toFixed(2))))}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            title="Zoom In"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            title="Fit & Reset Pan"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Fit
          </button>
        </div>

        {/* Rotate & Open Original */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            title="Rotate 90° CCW"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            title="Rotate 90° CW"
          >
            <RotateCw className="h-4 w-4" />
          </button>
          {activeDoc && (
            <a
              href={imageSrc}
              target="_blank"
              rel="noreferrer"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              title="Open Original Image in New Tab"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Light Canvas */}
      <div
        ref={canvasContainerRef}
        onDoubleClick={handleDoubleClick}
        title="Scroll to zoom • Drag to pan • Double-click to toggle zoom"
        className={`relative flex-1 overflow-hidden select-none flex items-center justify-center bg-slate-100 ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {activeDoc ? (
          <img
            src={imageSrc}
            alt={activeDoc.originalFilename}
            draggable={false}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
              transition: isDragging ? 'none' : 'transform 120ms ease-out'
            }}
            className="max-h-full max-w-full object-contain rounded shadow-md bg-white"
          />
        ) : (
          <p className="text-sm text-slate-500">No document selected</p>
        )}
      </div>

      {/* Light Thumbnail Page Strip */}
      <div className="border-t border-slate-200 bg-white px-3 py-2 flex items-center gap-2 overflow-x-auto">
        {documents.map((doc) => {
          const isActive = doc.id === activeDoc?.id;
          const thumbSrc = `${backendURI}${doc.imageUrl.startsWith('/') ? '' : '/'}${doc.imageUrl}`;
          return (
            <button
              key={doc.id}
              type="button"
              onClick={() => onSelectDoc(doc.id)}
              title={`${doc.originalFilename} (${doc.status})`}
              className={`group relative flex flex-col items-center gap-1 rounded-lg p-1.5 text-[11px] font-medium shrink-0 transition border ${
                isActive
                  ? 'bg-blue-50 text-blue-700 border-blue-500 ring-2 ring-blue-500/20'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="relative h-12 w-10 overflow-hidden rounded bg-white border border-slate-200">
                <img
                  src={thumbSrc}
                  alt={`Page ${doc.pageNumber}`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <span className="absolute top-0.5 right-0.5 rounded-full bg-white/90 p-0.5 shadow-sm">
                  {doc.status === 'VERIFIED' ? (
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  ) : doc.status === 'FAILED' ? (
                    <AlertCircle className="h-3 w-3 text-red-600" />
                  ) : doc.status === 'PROCESSING' ? (
                    <Loader2 className="h-3 w-3 animate-spin text-blue-600" />
                  ) : doc.status === 'QUEUED' ? (
                    <Clock className="h-3 w-3 text-slate-400" />
                  ) : (
                    <span
                      className={`block h-2 w-2 rounded-full ${
                        doc.mathValid ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                  )}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span>Pg {doc.pageNumber}</span>
                {doc.status === 'VERIFIED' && doc.verifiedByUser && (
                  <UserAvatarBadge
                    user={doc.verifiedByUser}
                    showName={false}
                    size="xs"
                    prefix="Verified by"
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
