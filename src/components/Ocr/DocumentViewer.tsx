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
  Loader2
} from 'lucide-react';
import { OcrDocument } from '@/types/ocr';

interface DocumentViewerProps {
  documents: OcrDocument[];
  activeDoc: OcrDocument | null;
  onSelectDoc: (docId: string) => void;
}

const backendURI = import.meta.env.VITE_BACKEND_URI || 'http://localhost:7777';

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

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100 overflow-hidden rounded-xl border border-slate-800">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.2).toFixed(2))))}
            className="rounded p-1.5 hover:bg-slate-800"
            title="Zoom Out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="w-12 text-center font-mono text-slate-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.2).toFixed(2))))}
            className="rounded p-1.5 hover:bg-slate-800"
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
            className="ml-1 inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-slate-800 text-slate-300"
            title="Reset View"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
            className="rounded p-1.5 hover:bg-slate-800"
            title="Rotate 90° CCW"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="rounded p-1.5 hover:bg-slate-800"
            title="Rotate 90° CW"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div
        ref={canvasContainerRef}
        className={`relative flex-1 overflow-hidden select-none flex items-center justify-center ${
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
            className="max-h-full max-w-full object-contain shadow-2xl"
          />
        ) : (
          <p className="text-sm text-slate-400">No document selected</p>
        )}
      </div>

      {/* Page Switcher Strip */}
      <div className="border-t border-slate-800 bg-slate-950/80 px-3 py-2 flex items-center gap-2 overflow-x-auto">
        {documents.map((doc) => {
          const isActive = doc.id === activeDoc?.id;
          return (
            <button
              key={doc.id}
              type="button"
              onClick={() => onSelectDoc(doc.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium shrink-0 transition ${
                isActive
                  ? 'bg-blue-600 text-white ring-2 ring-blue-400'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {doc.status === 'VERIFIED' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : doc.status === 'FAILED' ? (
                <AlertCircle className="h-3.5 w-3.5 text-red-400" />
              ) : doc.status === 'PROCESSING' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-300" />
              ) : doc.status === 'QUEUED' ? (
                <Clock className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <span
                  className={`h-2 w-2 rounded-full ${
                    doc.mathValid ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              )}
              <span>Pg {doc.pageNumber}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
