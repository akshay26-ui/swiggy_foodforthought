'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

export interface QrCanvasProps {
  /** Data encoded into the QR code (URL or signed HMAC pass payload). */
  value: string;
  /** Optional server-generated PNG data URL (skips client regeneration). */
  src?: string;
  size?: number;
  className?: string;
  alt?: string;
  /** If provided, displays a compact PNG download button below the QR code. */
  downloadFileName?: string;
}

export const QrCanvas: React.FC<QrCanvasProps> = ({
  value,
  src,
  size = 180,
  className,
  alt,
  downloadFileName,
}) => {
  const [generatedUrl, setGeneratedUrl] = useState<string>('');
  const dataUrl = src || generatedUrl;

  useEffect(() => {
    if (src || !value) return;
    let active = true;
    QRCode.toDataURL(value, {
      width: Math.max(size * 2, 240),
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#282c3f', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setGeneratedUrl(url);
      })
      .catch(() => {
        if (active) setGeneratedUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, src, size]);

  const imgAlt = alt ?? `Pickup QR code for token ${value.slice(0, 12)}`;

  if (!dataUrl) {
    return (
      <div
        className={`flex items-center justify-center rounded-[8px] border border-[#e9e9eb] bg-white text-center text-[10px] text-[#686b78] ${className ?? ''}`}
        style={{ width: size, height: size }}
      >
        Generating QR…
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <div
        className={`overflow-hidden rounded-[8px] border border-[#e9e9eb] bg-white p-1 ${className ?? ''}`}
        style={{ width: size, height: size }}
      >
        <img
          src={dataUrl}
          alt={imgAlt}
          width={size}
          height={size}
          className="h-full w-full object-contain"
          style={{ imageRendering: 'pixelated' }}
        />
      </div>
      {downloadFileName ? (
        <a
          href={dataUrl}
          download={downloadFileName}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#fc8019] hover:underline"
        >
          <Download className="h-3 w-3" />
          Download QR
        </a>
      ) : null}
    </div>
  );
};
