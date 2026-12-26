import { useEffect, useState } from 'react';
import { resolveAssetUrl } from '../engine/assetUrl.js';

const LOGO_PATHS = {
  'dark-bg': 'assets/aistudio/____-01_5bb1eecb.png',
  'light-bg': 'assets/aistudio/____-01_1a2786ea.png',
} as const;

const trimmedUrlCache = new Map<string, string>();

function trimTransparentPng(src: string): Promise<string> {
  const cached = trimmedUrlCache.get(src);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const natW = img.naturalWidth;
        const natH = img.naturalHeight;
        const s = Math.min(1, 420 / Math.max(natW, natH));
        const dw = Math.max(1, Math.round(natW * s));
        const dh = Math.max(1, Math.round(natH * s));
        const off = document.createElement('canvas');
        off.width = dw;
        off.height = dh;
        const ctx = off.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, dw, dh);
        const data = ctx.getImageData(0, 0, dw, dh).data;

        const minColX = Math.floor(dw * 0.03);
        const maxColX = Math.ceil(dw * 0.96);
        const colCounts = new Int32Array(dw);
        const rowCounts = new Int32Array(dh);
        for (let y = 0; y < dh; y++) {
          for (let x = minColX; x < maxColX; x++) {
            if (data[(y * dw + x) * 4 + 3] > 24) {
              colCounts[x]++;
              rowCounts[y]++;
            }
          }
        }
        let left = dw;
        let right = 0;
        let top = dh;
        let bottom = 0;
        for (let x = minColX; x < maxColX; x++) {
          if (colCounts[x] >= 2) {
            if (x < left) left = x;
            if (x > right) right = x;
          }
        }
        for (let y = 0; y < dh; y++) {
          if (rowCounts[y] >= 2) {
            if (y < top) top = y;
            if (y > bottom) bottom = y;
          }
        }
        if (left >= right || top >= bottom) {
          resolve(src);
          return;
        }
        const pad = 3;
        const sx = Math.max(0, left - pad);
        const sy = Math.max(0, top - pad);
        const sw = Math.min(dw - sx, right - left + pad * 2);
        const sh = Math.min(dh - sy, bottom - top + pad * 2);

        const out = document.createElement('canvas');
        out.width = sw;
        out.height = sh;
        const octx = out.getContext('2d');
        if (!octx) {
          resolve(src);
          return;
        }
        octx.drawImage(off, sx, sy, sw, sh, 0, 0, sw, sh);
        const url = out.toDataURL('image/png');
        trimmedUrlCache.set(src, url);
        resolve(url);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

interface BrandLogoProps {
  variant?: 'dark-bg' | 'light-bg';
  className?: string;
  alt?: string;
}

export function BrandLogo({
  variant = 'dark-bg',
  className = 'h-7 w-auto',
  alt = 'The Errors',
}: BrandLogoProps) {
  const rawUrl = resolveAssetUrl(LOGO_PATHS[variant]);
  const [src, setSrc] = useState<string>(() => trimmedUrlCache.get(rawUrl) || rawUrl);

  useEffect(() => {
    let active = true;
    const cached = trimmedUrlCache.get(rawUrl);
    if (cached) {
      setSrc(cached);
      return;
    }
    trimTransparentPng(rawUrl).then((trimmed) => {
      if (active) setSrc(trimmed);
    });
    return () => {
      active = false;
    };
  }, [rawUrl]);

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={`${className} object-contain select-none`}
    />
  );
}
