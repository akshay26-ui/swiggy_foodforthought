"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface QrCanvasProps {
  value: string;
  size?: number;
  className?: string;
}

export const QrCanvas: React.FC<QrCanvasProps> = ({ value, size = 180, className }) => {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#282c3f", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className="flex items-center justify-center border border-[#e9e9eb] bg-white text-xs text-[#686b78]"
        style={{ width: size, height: size }}
      >
        Generating QR…
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`Pickup QR code for token ${value.slice(0, 12)}`}
      width={size}
      height={size}
      className={className}
    />
  );
};
