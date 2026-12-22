import React, { useState, useRef, useEffect } from 'react';
import { Store, Handshake, GripVertical } from 'lucide-react';
import { WHATSAPP_URL } from '../seoConfig';

const JOTRA_WHATSAPP_MESSAGE =
  'Hello Jotra Interiors, I found you on your digital storefront and I would like to ask a question.';
const JOTRA_WHATSAPP_PREFILL_URL = `${WHATSAPP_URL}?text=${encodeURIComponent(JOTRA_WHATSAPP_MESSAGE)}`;

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .1 5.36.1 11.96c0 2.1.55 4.16 1.6 5.97L0 24l6.24-1.64a11.9 11.9 0 0 0 5.82 1.49h.01c6.6 0 11.96-5.36 11.96-11.96 0-3.2-1.24-6.2-3.51-8.41ZM12.07 21.8h-.01a9.86 9.86 0 0 1-5.02-1.37l-.36-.21-3.7.97.99-3.61-.24-.37a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.83-9.94 9.83Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.48-1.75-1.65-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
  </svg>
);

interface DraggableFloatingButtonsProps {
  onOpenTenant: () => void;
  onOpenAlly: () => void;
  onOpenChat?: () => void;
  hideWhatsApp?: boolean;
}

export default function DraggableFloatingButtons({
  onOpenTenant,
  onOpenAlly,
  hideWhatsApp = false
}: DraggableFloatingButtonsProps) {
  // Position from bottom-right initially
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const isDraggingRef = useRef(false);
  const startPosRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });
  const hasMovedRef = useRef(false);

  const stackWidth = hideWhatsApp ? 80 : 108;
  const stackHeight = hideWhatsApp ? 170 : 260;

  // Initialize position to bottom right once mounted
  useEffect(() => {
    const defaultX = Math.max(12, window.innerWidth - stackWidth - 16);
    const defaultY = Math.max(12, window.innerHeight - stackHeight - 16);
    setPosition({ x: defaultX, y: defaultY });

    const handleResize = () => {
      setPosition(prev => {
        if (!prev) return null;
        const clampedX = Math.min(Math.max(12, prev.x), Math.max(12, window.innerWidth - stackWidth - 12));
        const clampedY = Math.min(Math.max(12, prev.y), Math.max(12, window.innerHeight - stackHeight - 12));
        return { x: clampedX, y: clampedY };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [stackWidth, stackHeight]);

  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    hasMovedRef.current = false;
    startPosRef.current = {
      x: e.clientX,
      y: e.clientY,
      posX: position?.x || 0,
      posY: position?.y || 0
    };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch (_) {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      hasMovedRef.current = true;
    }
    const nextX = Math.min(Math.max(10, startPosRef.current.posX + dx), Math.max(10, window.innerWidth - stackWidth - 10));
    const nextY = Math.min(Math.max(10, startPosRef.current.posY + dy), Math.max(10, window.innerHeight - stackHeight - 10));
    setPosition({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (_) {}
  };

  if (!position) return null;

  return (
    <div
      style={{
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        zIndex: 9999,
        touchAction: 'none'
      }}
      className="flex flex-col items-end gap-2 select-none"
    >
      {/* Drag Handle Bar */}
      <div 
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="cursor-grab active:cursor-grabbing w-12 py-1 flex items-center justify-center rounded-t-lg bg-neutral-900/90 border border-neutral-700/80 text-neutral-400 hover:text-white shadow-md backdrop-blur-md"
        title="Drag buttons anywhere"
      >
        <GripVertical className="w-3.5 h-3.5" />
      </div>

      {/* Button 1: GREEN "TENANT" */}
      <button
        onClick={() => {
          if (!hasMovedRef.current) onOpenTenant();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="w-16 h-12 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-[11px] rounded-2xl shadow-xl shadow-emerald-950/60 flex flex-col items-center justify-center gap-0.5 border-2 border-emerald-400/40 transition-transform cursor-pointer"
        title="HubTenant: Resident Mini-Storefronts"
      >
        <Store className="w-4 h-4 pointer-events-none" />
        <span className="leading-none tracking-wider pointer-events-none">TENANT</span>
      </button>

      {/* Button 2: BLUE "ALLY" */}
      <button
        onClick={() => {
          if (!hasMovedRef.current) onOpenAlly();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="w-16 h-12 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-black text-[11px] rounded-2xl shadow-xl shadow-blue-950/60 flex flex-col items-center justify-center gap-0.5 border-2 border-blue-400/40 transition-transform cursor-pointer"
        title="HubAlly: Verified Allies"
      >
        <Handshake className="w-4 h-4 pointer-events-none" />
        <span className="leading-none tracking-wider pointer-events-none">ALLY</span>
      </button>

      {/* Button 3: MAROON "Jotra WhatsApp" (hidden inside tenant spaces) */}
      {!hideWhatsApp && (
        <a
          href={JOTRA_WHATSAPP_PREFILL_URL}
          target="_blank"
          rel="noopener noreferrer"
          draggable={false}
          onClick={(e) => {
            if (hasMovedRef.current) {
              e.preventDefault();
            }
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="min-w-[92px] px-3 py-2.5 bg-[#6B0F1A] hover:bg-[#801420] active:scale-95 text-white font-black rounded-2xl shadow-2xl shadow-black/50 flex flex-col items-center justify-center gap-1 border-2 border-[#D4AF37] transition-transform cursor-pointer text-center"
          title="Jotra WhatsApp"
          aria-label="Jotra WhatsApp"
        >
          <WhatsAppIcon className="w-6 h-6 text-white pointer-events-none" />
          <span className="text-[11px] leading-tight tracking-tight text-white pointer-events-none whitespace-nowrap">
            Jotra WhatsApp
          </span>
        </a>
      )}
    </div>
  );
}
