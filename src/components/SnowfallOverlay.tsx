import React, { useEffect, useRef } from 'react';
import type { ThemePalette } from '../types';
import { DEFAULT_THEME_PALETTE, hexToRgbTuple } from '../lib/themePalette';

interface SnowfallOverlayProps {
  enabled: boolean;
  theme: 'dark' | 'light';
  palette?: ThemePalette;
}

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  opacity: number;
  warmTint: boolean;
}

function createFlake(width: number, height: number, randomY: boolean): Snowflake {
  const depth = Math.random();
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -12 - Math.random() * 40,
    radius: 1.2 + depth * 2.9,
    speedY: 18 + depth * 36,
    driftAmp: 8 + depth * 18,
    driftFreq: 0.4 + Math.random() * 0.7,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.28 + depth * 0.56,
    warmTint: Math.random() < 0.18,
  };
}

export const SnowfallOverlay: React.FC<SnowfallOverlayProps> = ({
  enabled,
  theme,
  palette = DEFAULT_THEME_PALETTE,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const [pr, pg, pb] = hexToRgbTuple(palette.primary);
    const [ar, ag, ab] = hexToRgbTuple(palette.accent);
    const [tr, tg, tb] = hexToRgbTuple(palette.text);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const flakeCount = width < 640 ? 45 : 78;
    const flakes: Snowflake[] = Array.from({ length: flakeCount }, () =>
      createFlake(width, height, true)
    );

    const drawFlakes = (elapsedSec: number) => {
      ctx.clearRect(0, 0, width, height);
      const isLight = theme === 'light';

      for (const f of flakes) {
        const swayX = reducedMotion
          ? f.x
          : f.x + Math.sin(elapsedSec * f.driftFreq + f.phase) * f.driftAmp;

        ctx.save();
        if (isLight) {
          ctx.globalAlpha = Math.min(0.85, f.opacity * 0.9);
          ctx.fillStyle = f.warmTint ? '#FFF7E0' : '#FFFFFF';
          ctx.shadowColor = `rgba(${pr}, ${pg}, ${pb}, 0.32)`;
          ctx.shadowBlur = 4;
          ctx.beginPath();
          ctx.arc(swayX, f.y, f.radius + 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, 0.2)`;
          ctx.lineWidth = 0.6;
          ctx.stroke();
        } else {
          ctx.globalAlpha = f.opacity;
          ctx.fillStyle = f.warmTint ? palette.accent : palette.text;
          ctx.shadowColor = f.warmTint
            ? `rgba(${ar}, ${ag}, ${ab}, 0.45)`
            : `rgba(${tr}, ${tg}, ${tb}, 0.4)`;
          ctx.shadowBlur = f.radius * 2.2;
          ctx.beginPath();
          ctx.arc(swayX, f.y, f.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    if (reducedMotion) {
      drawFlakes(0);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (document.visibilityState !== 'hidden') {
        elapsedTotal += dt;
        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i];
          f.y += f.speedY * dt;
          if (f.y > height + 14) {
            flakes[i] = createFlake(width, height, false);
          }
        }
        drawFlakes(elapsedTotal);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [enabled, theme, palette]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30"
    />
  );
};
