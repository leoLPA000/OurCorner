/**
 * scroll-animation.js
 * Motor de animación continua en Canvas 2D sincronizado con el scroll vertical.
 * Combina alineación espacial por personaje, interpolación suave y control de opacidad
 * para evitar el efecto de doble silueta o fantasma.
 */
(function (global) {
  'use strict';

  const SOURCE_WIDTH = 1280;
  const SOURCE_HEIGHT = 1200;
  const FLOOR_Y = 1172;
  const FLOOR_RATIO = FLOOR_Y / SOURCE_HEIGHT;

  /**
   * Métricas medidas en las 12 ilustraciones normalizadas (1280x1200).
   * splitX indica un eje vertical seguro para desplazar izquierda/derecha de forma independiente.
   */
  const POSE_METRICS = [
    { headL: 224.6, headR: 1055.4, splitX: 640, canSplit: true },  // 01: Distancia inicial
    { headL: 369.9, headR: 911.4,  splitX: 606, canSplit: true },  // 02: Preparación para caminar
    { headL: 397.1, headR: 881.8,  splitX: 618, canSplit: true },  // 03: Acercamiento
    { headL: 404.8, headR: 875.8,  splitX: 663, canSplit: true },  // 04: Brazos alzándose
    { headL: 414.0, headR: 864.7,  splitX: 584, canSplit: false }, // 05: Manos extendidas
    { headL: 426.0, headR: 852.1,  splitX: 583, canSplit: false }, // 06: Manos encontrándose
    { headL: 450.2, headR: 828.2,  splitX: 613, canSplit: false }, // 07: Tomados de las manos
    { headL: 517.3, headR: 758.8,  splitX: 640, canSplit: false }, // 08: Inicio del abrazo
    { headL: 546.3, headR: 734.3,  splitX: 640, canSplit: false }, // 09: Brazos rodeando
    { headL: 556.9, headR: 718.7,  splitX: 640, canSplit: false }, // 10: Abrazo completo
    { headL: 563.9, headR: 712.8,  splitX: 640, canSplit: false }, // 11: Rostros acercándose
    { headL: 566.0, headR: 712.4,  splitX: 640, canSplit: false }, // 12: El beso
  ];

  const SEGMENT_WEIGHTS = [
    1.15, // 01 -> 02 (inicio del movimiento)
    1.00, // 02 -> 03
    0.92, // 03 -> 04
    0.95, // 04 -> 05
    1.00, // 05 -> 06
    1.08, // 06 -> 07 (tomados de las manos)
    1.18, // 07 -> 08 (paso al abrazo)
    1.00, // 08 -> 09
    0.98, // 09 -> 10 (abrazo completo)
    1.02, // 10 -> 11
    1.12, // 11 -> 12 (el beso)
  ];

  const SEGMENT_TOTAL = SEGMENT_WEIGHTS.reduce((acc, w) => acc + w, 0);
  const SEGMENT_CUMULATIVE = (() => {
    const arr = [0];
    let sum = 0;
    for (const w of SEGMENT_WEIGHTS) {
      sum += w / SEGMENT_TOTAL;
      arr.push(sum);
    }
    arr[arr.length - 1] = 1;
    return arr;
  })();

  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  class ScrollAnimation {
    constructor({
      canvas,
      scrollStory,
      introOverlay,
      endingOverlay,
      progressBar,
      imageManager,
    }) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.scrollStory = scrollStory;
      this.introOverlay = introOverlay;
      this.endingOverlay = endingOverlay;
      this.progressBar = progressBar;
      this.imageManager = imageManager;

      this.targetProgress = 0;
      this.currentProgress = 0;
      this.lastRenderedProgress = -1;
      this.rafId = null;
      this.lastTimestamp = 0;

      this.viewWidth = 0;
      this.viewHeight = 0;
      this.dpr = 1;
      this.isMobile = false;

      this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.prefersReducedMotion = this.reducedMotionQuery.matches;

      this._onScroll = this._onScroll.bind(this);
      this._onResize = this._onResize.bind(this);
      this._onMotionChange = this._onMotionChange.bind(this);
      this._tick = this._tick.bind(this);
    }

    init() {
      this.resize();
      this._updateTargetFromScroll();
      this.currentProgress = this.targetProgress;
      this.render(this.currentProgress, true);

      window.addEventListener('scroll', this._onScroll, { passive: true });
      window.addEventListener('resize', this._onResize, { passive: true });
      if (typeof this.reducedMotionQuery.addEventListener === 'function') {
        this.reducedMotionQuery.addEventListener('change', this._onMotionChange);
      }
    }

    destroy() {
      window.removeEventListener('scroll', this._onScroll);
      window.removeEventListener('resize', this._onResize);
      if (typeof this.reducedMotionQuery.removeEventListener === 'function') {
        this.reducedMotionQuery.removeEventListener('change', this._onMotionChange);
      }
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.viewWidth = rect.width;
      this.viewHeight = rect.height;
      this.isMobile = window.innerWidth <= 640;

      const pixelWidth = Math.round(this.viewWidth * this.dpr);
      const pixelHeight = Math.round(this.viewHeight * this.dpr);

      if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
        this.canvas.width = pixelWidth;
        this.canvas.height = pixelHeight;
      }

      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.render(this.currentProgress, true);
    }

    requestRedraw() {
      this.render(this.currentProgress, true);
    }

    _onMotionChange(event) {
      this.prefersReducedMotion = event.matches;
      if (this.prefersReducedMotion) {
        this.currentProgress = this.targetProgress;
        this.render(this.currentProgress, true);
      }
    }

    _onResize() {
      this.resize();
      this._updateTargetFromScroll();
      this._startLoop();
    }

    _onScroll() {
      this._updateTargetFromScroll();
      if (this.prefersReducedMotion) {
        this.currentProgress = this.targetProgress;
        this.render(this.currentProgress, true);
        return;
      }
      this._startLoop();
    }

    _updateTargetFromScroll() {
      const rect = this.scrollStory.getBoundingClientRect();
      const scrollable = this.scrollStory.offsetHeight - window.innerHeight;
      if (scrollable <= 0) {
        this.targetProgress = 0;
        return;
      }
      const scrolled = -rect.top;
      this.targetProgress = clamp(scrolled / scrollable, 0, 1);
    }

    _startLoop() {
      if (this.rafId === null) {
        this.lastTimestamp = performance.now();
        this.rafId = requestAnimationFrame(this._tick);
      }
    }

    _tick(now) {
      const dt = Math.min((now - this.lastTimestamp) / 16.6667, 3);
      this.lastTimestamp = now;

      const diff = this.targetProgress - this.currentProgress;
      if (Math.abs(diff) < 0.00018) {
        this.currentProgress = this.targetProgress;
        this.render(this.currentProgress, false);
        this.rafId = null;
        return;
      }

      const smoothing = 1 - Math.pow(1 - 0.16, dt);
      this.currentProgress += diff * smoothing;
      this.render(this.currentProgress, false);

      this.rafId = requestAnimationFrame(this._tick);
    }

    _resolvePoseSegment(animProgress) {
      const p = clamp(animProgress, 0, 1);
      if (p >= 1) {
        return { idxA: 11, idxB: 11, u: 0 };
      }
      for (let i = 0; i < SEGMENT_WEIGHTS.length; i += 1) {
        const start = SEGMENT_CUMULATIVE[i];
        const end = SEGMENT_CUMULATIVE[i + 1];
        if (p <= end || i === SEGMENT_WEIGHTS.length - 1) {
          const localU = clamp((p - start) / (end - start), 0, 1);
          return { idxA: i, idxB: i + 1, u: localU };
        }
      }
      return { idxA: 0, idxB: 0, u: 0 };
    }

    _getMobileCompaction(poseIndex) {
      if (!this.isMobile || poseIndex > 3) return 0;
      const basePull = clamp((460 - this.viewWidth) * 0.42, 24, 76);
      const weights = [1.0, 0.45, 0.18, 0];
      return basePull * weights[poseIndex];
    }

    _drawPose(img, destRect, options = {}) {
      const {
        alpha = 1,
        shiftLeft = 0,
        shiftRight = 0,
        splitX = null,
        overlapPx = 0,
      } = options;

      if (!img || alpha <= 0.005) return;

      const { x, y, w, h } = destRect;
      const scaleX = w / SOURCE_WIDTH;

      this.ctx.save();
      this.ctx.globalAlpha = clamp(alpha, 0, 1);

      if (splitX !== null && (Math.abs(shiftLeft) > 0.25 || Math.abs(shiftRight) > 0.25)) {
        const leftSrcW = clamp(splitX + overlapPx, 0, SOURCE_WIDTH);
        const rightSrcX = clamp(splitX - overlapPx, 0, SOURCE_WIDTH);
        const rightSrcW = SOURCE_WIDTH - rightSrcX;

        if (leftSrcW > 0) {
          this.ctx.drawImage(
            img,
            0, 0, leftSrcW, SOURCE_HEIGHT,
            x + shiftLeft * scaleX, y, leftSrcW * scaleX, h
          );
        }
        if (rightSrcW > 0) {
          this.ctx.drawImage(
            img,
            rightSrcX, 0, rightSrcW, SOURCE_HEIGHT,
            x + (rightSrcX + shiftRight) * scaleX, y, rightSrcW * scaleX, h
          );
        }
      } else {
        this.ctx.drawImage(img, 0, 0, SOURCE_WIDTH, SOURCE_HEIGHT, x, y, w, h);
      }

      this.ctx.restore();
    }

    render(progress, force = false) {
      if (!force && Math.abs(progress - this.lastRenderedProgress) < 0.00005) {
        return;
      }
      if (!this.viewWidth || !this.viewHeight) return;

      this.lastRenderedProgress = progress;

      const STORY_END = 0.88;
      const animProgress = clamp(progress / STORY_END, 0, 1);

      this._updateOverlays(progress);

      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.viewWidth, this.viewHeight);

      const desiredZoom = lerp(1.0, this.isMobile ? 1.11 : 1.14, smoothstep(0.35, 1.0, animProgress));

      const maxAspectW = this.viewWidth * 0.96;
      const maxAspectH = this.viewHeight * 0.85;
      const srcAspect = SOURCE_WIDTH / SOURCE_HEIGHT;

      let baseW = maxAspectW;
      let baseH = baseW / srcAspect;
      if (baseH > maxAspectH) {
        baseH = maxAspectH;
        baseW = baseH * srcAspect;
      }

      if (this.isMobile) {
        const mobileBoost = lerp(1.07, 1.0, smoothstep(0, 0.35, animProgress));
        const candidateW = Math.min(baseW * mobileBoost, this.viewWidth * 1.08);
        const candidateH = candidateW / srcAspect;
        if (candidateH <= this.viewHeight * 0.86) {
          baseW = candidateW;
          baseH = candidateH;
        }
      }

      const floorScreenY = this.viewHeight * 0.975;
      // Garantiza que la cabeza (minY ~ 27/1200) nunca supere el borde superior del canvas
      const topHeadRatio = FLOOR_RATIO - (24 / SOURCE_HEIGHT);
      const maxSafeZoom = (floorScreenY - 8) / (baseH * topHeadRatio);
      const zoom = Math.min(desiredZoom, maxSafeZoom);

      const drawW = baseW * zoom;
      const drawH = baseH * zoom;
      const drawX = (this.viewWidth - drawW) * 0.5;
      const drawY = floorScreenY - drawH * FLOOR_RATIO;
      const destRect = { x: drawX, y: drawY, w: drawW, h: drawH };

      const { idxA, idxB, u } = this._resolvePoseSegment(animProgress);
      const imgA = this.imageManager.getPose(idxA);
      const imgB = this.imageManager.getPose(idxB);

      if (!imgA && !imgB) return;

      if (!imgB || idxA === idxB || u <= 0.001) {
        const pull = this._getMobileCompaction(idxA);
        const metaA = POSE_METRICS[idxA];
        this._drawPose(imgA || imgB, destRect, {
          alpha: 1,
          splitX: pull > 0 ? metaA.splitX : null,
          shiftLeft: pull,
          shiftRight: -pull,
        });
        return;
      }

      if (u >= 0.999) {
        const pull = this._getMobileCompaction(idxB);
        const metaB = POSE_METRICS[idxB];
        this._drawPose(imgB, destRect, {
          alpha: 1,
          splitX: pull > 0 ? metaB.splitX : null,
          shiftLeft: pull,
          shiftRight: -pull,
        });
        return;
      }

      const metaA = POSE_METRICS[idxA];
      const metaB = POSE_METRICS[idxB];

      const glideU = smoothstep(0.0, 1.0, u);
      const blendU = this.prefersReducedMotion
        ? smoothstep(0.25, 0.75, u)
        : smoothstep(0.12, 0.88, u);

      const alphaA = Math.pow(1 - blendU, 0.48);
      const alphaB = Math.pow(blendU, 0.48);

      const pullA = this._getMobileCompaction(idxA);
      const pullB = this._getMobileCompaction(idxB);

      if (metaA.canSplit && metaB.canSplit) {
        const targetL = lerp(metaA.headL + pullA, metaB.headL + pullB, glideU);
        const targetR = lerp(metaA.headR - pullA, metaB.headR - pullB, glideU);

        this._drawPose(imgA, destRect, {
          alpha: alphaA,
          splitX: metaA.splitX,
          shiftLeft: targetL - metaA.headL,
          shiftRight: targetR - metaA.headR,
        });

        this._drawPose(imgB, destRect, {
          alpha: alphaB,
          splitX: metaB.splitX,
          shiftLeft: targetL - metaB.headL,
          shiftRight: targetR - metaB.headR,
        });
        return;
      }

      if (idxA === 3 && idxB === 4) {
        const shiftAL = (metaB.headL - metaA.headL) * glideU;
        const shiftAR = (metaB.headR - metaA.headR) * glideU;
        this._drawPose(imgA, destRect, {
          alpha: alphaA,
          splitX: metaA.splitX,
          shiftLeft: shiftAL,
          shiftRight: shiftAR,
        });
        this._drawPose(imgB, destRect, { alpha: alphaB });
        return;
      }

      if (idxA === 6 && idxB === 7) {
        const shiftAL = (metaB.headL - metaA.headL) * 0.78 * glideU;
        const shiftAR = (metaB.headR - metaA.headR) * 0.78 * glideU;
        this._drawPose(imgA, destRect, {
          alpha: alphaA,
          splitX: metaA.splitX,
          shiftLeft: shiftAL,
          shiftRight: shiftAR,
          overlapPx: 14,
        });
        this._drawPose(imgB, destRect, { alpha: alphaB });
        return;
      }

      this._drawPose(imgA, destRect, { alpha: alphaA });
      this._drawPose(imgB, destRect, { alpha: alphaB });
    }

    _updateOverlays(progress) {
      if (this.introOverlay) {
        const introAlpha = 1 - smoothstep(0.01, 0.11, progress);
        const introOffset = -18 * smoothstep(0.01, 0.11, progress);
        this.introOverlay.style.opacity = introAlpha.toFixed(3);
        this.introOverlay.style.transform = `translate3d(-50%, ${introOffset.toFixed(1)}px, 0)`;
      }

      if (this.endingOverlay) {
        const endAlpha = smoothstep(0.885, 0.955, progress);
        const endOffset = 14 * (1 - endAlpha);
        this.endingOverlay.style.opacity = endAlpha.toFixed(3);
        this.endingOverlay.style.transform = `translate3d(-50%, ${endOffset.toFixed(1)}px, 0)`;
      }

      if (this.progressBar) {
        this.progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
    }
  }

  global.TwoSouls = global.TwoSouls || {};
  global.TwoSouls.ScrollAnimation = ScrollAnimation;
})(window);
