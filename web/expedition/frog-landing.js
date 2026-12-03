(() => {
  'use strict';

  const FLOUR_DOTS = [
    { a: -2.65, r: 0.54, s: 0.085 },
    { a: -1.75, r: 0.62, s: 0.075 },
    { a: -0.92, r: 0.56, s: 0.09 },
    { a: -0.18, r: 0.66, s: 0.07 },
    { a: 0.55, r: 0.58, s: 0.085 },
    { a: 1.32, r: 0.64, s: 0.075 },
    { a: 2.15, r: 0.55, s: 0.08 },
    { a: 2.88, r: 0.61, s: 0.07 }
  ];

  const WATER_DROPS = [
    { a: -2.4, r: 0.52 },
    { a: -0.75, r: 0.58 },
    { a: 0.85, r: 0.55 },
    { a: 2.35, r: 0.5 }
  ];

  function easeOutCubic(t) {
    const inv = 1 - t;
    return 1 - inv * inv * inv;
  }

  function traceScallopedPad(ctx, cx, cy, rx, ry, lobes) {
    const steps = 48;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * Math.PI * 2;
      const wave = 1 + 0.14 * Math.cos(th * lobes);
      const px = cx + Math.cos(th) * rx * wave;
      const py = cy + Math.sin(th) * ry * wave;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawWater(ctx, x, y, radius, progress, reducedMotion, baseAlpha) {
    const aspect = 0.48;
    const strokeMain = '#dff3f7';
    const strokeInner = '#a6dbe6';

    if (reducedMotion) {
      // Static concentric elliptical ripples for reduced motion (identical across 0 <= p < 1)
      ctx.strokeStyle = strokeMain;
      ctx.lineWidth = Math.max(1.5, radius * 0.075);
      ctx.globalAlpha = baseAlpha * 0.82;
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 0.86, radius * 0.86 * aspect, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = strokeInner;
      ctx.lineWidth = Math.max(1.25, radius * 0.055);
      ctx.globalAlpha = baseAlpha * 0.68;
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 0.5, radius * 0.5 * aspect, 0, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    const e = easeOutCubic(progress);
    const fade = Math.max(0, (1 - progress) * (1 - progress * 0.25));

    // Outer expanding ripple
    const r1 = radius * (0.24 + 0.74 * e);
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = Math.max(1.2, radius * (0.095 - 0.045 * progress));
    ctx.globalAlpha = baseAlpha * fade * 0.9;
    ctx.beginPath();
    ctx.ellipse(x, y, r1, r1 * aspect, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner trailing ripple
    const innerP = Math.max(0, (progress - 0.12) / 0.88);
    const r2 = radius * (0.14 + 0.56 * easeOutCubic(innerP));
    ctx.strokeStyle = strokeInner;
    ctx.lineWidth = Math.max(1, radius * (0.065 - 0.025 * innerP));
    ctx.globalAlpha = baseAlpha * fade * 0.68;
    ctx.beginPath();
    ctx.ellipse(x, y, r2, r2 * aspect, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Brief outward water droplets near splash start
    if (progress < 0.6) {
      const dp = progress / 0.6;
      const dropFade = (1 - dp) * 0.85;
      const dropR = Math.max(1, radius * 0.055 * (1 - dp * 0.45));
      ctx.fillStyle = strokeMain;
      ctx.globalAlpha = baseAlpha * dropFade;
      for (let i = 0; i < WATER_DROPS.length; i++) {
        const d = WATER_DROPS[i];
        const dist = radius * (d.r * 0.45 + 0.45 * easeOutCubic(dp));
        const dx = x + Math.cos(d.a) * dist;
        const dy = y + Math.sin(d.a) * dist * aspect - Math.sin(dp * Math.PI) * radius * 0.14;
        ctx.beginPath();
        ctx.arc(dx, dy, dropR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawDough(ctx, x, y, radius, progress, reducedMotion, baseAlpha) {
    // Strictly contained inside the bowl interior radius
    const maxR = radius * 0.88;
    const aspect = 0.56;
    const strokeFlour = '#f4ead2';
    const fillFlour = '#e5d4b1';

    ctx.beginPath();
    ctx.ellipse(x, y, maxR, maxR * aspect, 0, 0, Math.PI * 2);
    ctx.clip();

    if (reducedMotion) {
      // Static scalloped flour-pad contour + fixed flour grains (distinct from water's concentric rings)
      ctx.globalAlpha = baseAlpha * 0.34;
      ctx.fillStyle = fillFlour;
      traceScallopedPad(ctx, x, y, radius * 0.44, radius * 0.44 * aspect, 5);
      ctx.fill();

      ctx.globalAlpha = baseAlpha * 0.84;
      ctx.strokeStyle = strokeFlour;
      ctx.lineWidth = Math.max(1.4, radius * 0.068);
      ctx.setLineDash([Math.max(2.5, radius * 0.14), Math.max(2, radius * 0.1)]);
      traceScallopedPad(ctx, x, y, radius * 0.54, radius * 0.54 * aspect, 5);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = strokeFlour;
      ctx.globalAlpha = baseAlpha * 0.78;
      for (let i = 0; i < FLOUR_DOTS.length; i++) {
        const d = FLOUR_DOTS[i];
        const px = x + Math.cos(d.a) * radius * d.r;
        const py = y + Math.sin(d.a) * radius * d.r * aspect;
        const pr = Math.max(1.1, radius * d.s);
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // Normal mode: compact flour cloud puffs briefly then settles gently downward inside the bowl
    const settle = easeOutCubic(progress);
    const fade = Math.max(0, (1 - progress) * (0.95 - 0.15 * progress));
    const padR = radius * (0.52 - 0.11 * settle);
    const dropY = settle * radius * 0.09;

    // Soft settled flour imprint
    ctx.globalAlpha = baseAlpha * fade * 0.38;
    ctx.fillStyle = fillFlour;
    traceScallopedPad(ctx, x, y + dropY, padR, padR * aspect, 5);
    ctx.fill();

    // Short dashed flour rim settling inward
    ctx.globalAlpha = baseAlpha * fade * 0.88;
    ctx.strokeStyle = strokeFlour;
    ctx.lineWidth = Math.max(1.2, radius * (0.08 - 0.03 * progress));
    ctx.setLineDash([Math.max(2.2, radius * 0.13), Math.max(2, radius * 0.11)]);
    traceScallopedPad(ctx, x, y + dropY, padR * 1.16, padR * 1.16 * aspect, 5);
    ctx.stroke();
    ctx.setLineDash([]);

    // Settling flour grains inside the bowl radius
    ctx.fillStyle = strokeFlour;
    for (let i = 0; i < FLOUR_DOTS.length; i++) {
      const d = FLOUR_DOTS[i];
      const spread = d.r + 0.16 * (1 - settle);
      const px = x + Math.cos(d.a) * radius * spread;
      const py = y + Math.sin(d.a) * radius * spread * aspect + dropY * 1.25 - Math.sin((1 - progress) * Math.PI) * radius * 0.06;
      const pr = Math.max(0.9, radius * d.s * (1.05 - 0.45 * progress));
      ctx.globalAlpha = baseAlpha * fade * (0.62 + (i % 2) * 0.26);
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(ctx, opts) {
    if (!ctx || !opts || typeof opts !== 'object') return;
    const { surface, progress, x, y, radius, reducedMotion, bowlSeen, aftermath } = opts;

    if (surface !== 'water' && surface !== 'dough') return;
    if (!Number.isFinite(progress) || progress < 0 || progress >= 1) return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius) || radius <= 0) return;

    // Dough landing trace is strictly gated: only after the bowl is discovered/photographed and before aftermath
    if (surface === 'dough' && (bowlSeen !== true || aftermath !== false)) return;

    ctx.save();
    try {
      const baseAlpha = typeof ctx.globalAlpha === 'number' ? ctx.globalAlpha : 1;
      const isReduced = Boolean(reducedMotion);
      if (surface === 'water') {
        drawWater(ctx, x, y, radius, progress, isReduced, baseAlpha);
      } else {
        drawDough(ctx, x, y, radius, progress, isReduced, baseAlpha);
      }
    } finally {
      ctx.restore();
    }
  }

  const api = Object.freeze({ draw });
  if (typeof window !== 'undefined') window.FrogLanding = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})();
