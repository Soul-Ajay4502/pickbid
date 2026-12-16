'use client';

/**
 * Leans its contents towards the mouse and tells landing.css where the light
 * falls, through `--px` / `--py` (0 to 1). Written straight to the element, so
 * moving the pointer re-renders nothing. Touch is left alone: these cards sit
 * in a sideways scroller, and a finger on one means "scroll".
 */
export default function TiltCard({ className, children }: { className?: string; children: React.ReactNode }) {
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--px', ((e.clientX - box.left) / box.width).toFixed(3));
    e.currentTarget.style.setProperty('--py', ((e.clientY - box.top) / box.height).toFixed(3));
  }
  function onPointerLeave(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.style.removeProperty('--px');
    e.currentTarget.style.removeProperty('--py');
  }
  return (
    <div className={className} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
      {children}
    </div>
  );
}
