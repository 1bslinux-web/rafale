// Lens.tsx — the fisheye used by Survival: an SVG displacement filter whose map pulls pixels
// towards the centre (barrel distortion). The strength is set from outside through `scaleRef`,
// so the frame loop can change it without re-rendering React.
import { useMemo } from 'react';
import type { MutableRefObject } from 'react';

export const LENS_FILTER_ID = 'rf-surv-lens';

/** A displacement map for a barrel lens, as a data URL (red = x offset, green = y offset). */
export function lensMap(size = 128): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return '';
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / (size - 1)) * 2 - 1;
      const v = (y / (size - 1)) * 2 - 1;
      const r = Math.min(1, Math.hypot(u, v));
      // Sample nearer the centre inside the lens: the middle grows, the rim stays put.
      const k = (1 - r * r) * 0.9;
      const i = (y * size + x) * 4;
      img.data[i] = Math.round(127.5 - u * k * 127.5);
      img.data[i + 1] = Math.round(127.5 - v * k * 127.5);
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

export interface LensFilterProps {
  scaleRef: MutableRefObject<SVGFEDisplacementMapElement | null>;
}

/** Renders the (invisible) SVG filter definition. */
export function LensFilter({ scaleRef }: LensFilterProps) {
  const map = useMemo(() => lensMap(), []);
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <filter
        id={LENS_FILTER_ID}
        x="0"
        y="0"
        width="1"
        height="1"
        filterUnits="objectBoundingBox"
        primitiveUnits="objectBoundingBox"
        colorInterpolationFilters="sRGB"
      >
        <feImage href={map} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
        <feDisplacementMap
          ref={scaleRef}
          in="SourceGraphic"
          in2="map"
          scale="0"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  );
}
