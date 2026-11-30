'use client';

import { useRef } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Download } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Print size for the PNG: crisp on an A3 poster or a ground banner. */
const PNG_SIZE = 1024;

function saveFile(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * The hub's QR code — "Scan to follow" on posters, banners and screens. It
 * always encodes the canonical tournament address handed in by the server, so
 * a scan never lands on a preview host or a short link.
 *
 * `downloadable` adds PNG (1024px, for WhatsApp and print) and SVG (vector, for
 * a print shop). The PNG comes from an off-screen canvas drawn at full size, so
 * it is as sharp as the code itself, not a screenshot of the preview.
 */
export default function TournamentQr({
  url,
  fileName,
  size = 148,
  downloadable,
  className,
}: {
  url: string;
  /** Without extension, e.g. "tspl-2026-qr". */
  fileName: string;
  size?: number;
  downloadable?: boolean;
  className?: string;
}) {
  const svgWrap = useRef<HTMLDivElement>(null);
  const canvasWrap = useRef<HTMLDivElement>(null);

  function downloadPng() {
    const canvas = canvasWrap.current?.querySelector('canvas');
    if (canvas) saveFile(canvas.toDataURL('image/png'), `${fileName}.png`);
  }

  function downloadSvg() {
    const svg = svgWrap.current?.querySelector('svg');
    if (!svg) return;
    const source = new XMLSerializer().serializeToString(svg);
    const href = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
    saveFile(href, `${fileName}.svg`);
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  return (
    <div className={cn('flex flex-col items-center gap-3', className)}>
      <div ref={svgWrap} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5">
        <QRCodeSVG value={url} size={size} level="M" marginSize={0} title="Scan to follow this tournament" />
      </div>
      {downloadable && (
        <>
          <div ref={canvasWrap} className="hidden" aria-hidden="true">
            <QRCodeCanvas value={url} size={PNG_SIZE} level="M" marginSize={4} />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={downloadPng}
              className="btn-outline inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold">
              <Download className="h-3.5 w-3.5" />PNG
            </button>
            <button type="button" onClick={downloadSvg}
              className="btn-outline inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold">
              <Download className="h-3.5 w-3.5" />SVG
            </button>
          </div>
        </>
      )}
    </div>
  );
}
