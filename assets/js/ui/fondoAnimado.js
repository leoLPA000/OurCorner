/**
 * fondoAnimado.js
 * Fondo animado romántico sincronizado con el scroll de la página principal.
 * Adapta la secuencia de siluetas (pose-01..pose-12) para ejecutarse en segundo plano
 * sin depender de carpetas externas ni alterar el flujo del contenido.
 */
(function (global) {
    'use strict';

    const TOTAL_POSES = 12;
    const BASE_PATH = 'assets/images/fondo-animado';
    const SOURCE_WIDTH = 1280;
    const SOURCE_HEIGHT = 1200;
    const FLOOR_Y = 1172;
    const FLOOR_RATIO = FLOOR_Y / SOURCE_HEIGHT;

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
        1.15, 1.00, 0.92, 0.95, 1.00, 1.08, 1.18, 1.00, 0.98, 1.02, 1.12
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

    class ImageManager {
        constructor({ basePath = BASE_PATH, onPoseReady } = {}) {
            this.basePath = basePath.replace(/\/$/, '');
            this.onPoseReady = onPoseReady;
            this.poses = new Array(TOTAL_POSES).fill(null);
            this.readyFlags = new Array(TOTAL_POSES).fill(false);
            this._preloadPromise = null;
        }

        getPoseSrc(index) {
            const num = String(index + 1).padStart(2, '0');
            return `${this.basePath}/pose-${num}.png`;
        }

        preloadAll() {
            if (this._preloadPromise) return this._preloadPromise;
            const tasks = Array.from({ length: TOTAL_POSES }, (_, i) => this._loadSingle(i));
            this._preloadPromise = Promise.all(tasks).then(() => this.poses);
            return this._preloadPromise;
        }

        _loadSingle(index) {
            return new Promise((resolve) => {
                const img = new Image();
                img.decoding = 'async';

                const markReady = () => {
                    if (this.readyFlags[index]) {
                        resolve(img);
                        return;
                    }
                    this.poses[index] = img;
                    this.readyFlags[index] = true;
                    if (typeof this.onPoseReady === 'function') {
                        this.onPoseReady(index, img);
                    }
                    resolve(img);
                };

                img.onload = () => {
                    if (typeof img.decode === 'function') {
                        img.decode().then(markReady).catch(markReady);
                    } else {
                        markReady();
                    }
                };

                img.onerror = () => resolve(null);
                img.src = this.getPoseSrc(index);
            });
        }

        getPose(index) {
            if (this.readyFlags[index]) return this.poses[index];
            for (let offset = 1; offset < TOTAL_POSES; offset += 1) {
                if (index - offset >= 0 && this.readyFlags[index - offset]) {
                    return this.poses[index - offset];
                }
                if (index + offset < TOTAL_POSES && this.readyFlags[index + offset]) {
                    return this.poses[index + offset];
                }
            }
            return null;
        }
    }

    class FondoAnimadoScroll {
        constructor({ canvas, imageManager }) {
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d', { alpha: true });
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
            this.resizeObserver = null;

            this.reducedMotionQuery = global.matchMedia('(prefers-reduced-motion: reduce)');
            this.prefersReducedMotion = this.reducedMotionQuery.matches;

            this._onScroll = this._onScroll.bind(this);
            this._onResize = this._onResize.bind(this);
            this._onPageShow = this._onPageShow.bind(this);
            this._onMotionChange = this._onMotionChange.bind(this);
            this._tick = this._tick.bind(this);
        }

        init() {
            this.resize();
            this._updateTargetFromScroll();
            this.currentProgress = this.targetProgress;
            this.render(this.currentProgress, true);

            global.addEventListener('scroll', this._onScroll, { passive: true });
            global.addEventListener('resize', this._onResize, { passive: true });
            global.addEventListener('pageshow', this._onPageShow);
            global.addEventListener('load', this._onResize, { once: true });

            if (global.visualViewport) {
                global.visualViewport.addEventListener('resize', this._onResize);
            }

            if (typeof global.ResizeObserver === 'function' && document.body) {
                this.resizeObserver = new global.ResizeObserver(() => {
                    this._updateTargetFromScroll();
                });
                this.resizeObserver.observe(document.body);
            }

            if (typeof this.reducedMotionQuery.addEventListener === 'function') {
                this.reducedMotionQuery.addEventListener('change', this._onMotionChange);
            }
        }

        resize() {
            const rect = this.canvas.getBoundingClientRect();
            if (!rect.width || !rect.height) return;

            this.dpr = Math.min(global.devicePixelRatio || 1, 2);
            this.viewWidth = rect.width;
            this.viewHeight = rect.height;
            this.isMobile = global.innerWidth <= 640;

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

        _onPageShow() {
            this.resize();
            this._updateTargetFromScroll();
            this.currentProgress = this.targetProgress;
            this.render(this.currentProgress, true);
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
            const doc = document.documentElement;
            const scrollable = Math.max(doc.scrollHeight - global.innerHeight, 0);
            if (scrollable <= 0) {
                this.targetProgress = 0;
                return;
            }
            const scrollY = global.scrollY || doc.scrollTop || 0;
            this.targetProgress = clamp(scrollY / scrollable, 0, 1);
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

            const STORY_END = 0.94;
            const animProgress = clamp(progress / STORY_END, 0, 1);

            const ctx = this.ctx;
            ctx.clearRect(0, 0, this.viewWidth, this.viewHeight);

            const desiredZoom = lerp(1.0, this.isMobile ? 1.14 : 1.16, smoothstep(0.35, 1.0, animProgress));

            const maxAspectW = this.viewWidth * 0.98;
            const maxAspectH = this.viewHeight * 0.92;
            const srcAspect = SOURCE_WIDTH / SOURCE_HEIGHT;

            let baseW = maxAspectW;
            let baseH = baseW / srcAspect;
            if (baseH > maxAspectH) {
                baseH = maxAspectH;
                baseW = baseH * srcAspect;
            }

            if (this.isMobile) {
                const mobileBoost = lerp(1.16, 1.04, smoothstep(0, 0.35, animProgress));
                const candidateW = Math.min(baseW * mobileBoost, this.viewWidth * 1.16);
                const candidateH = candidateW / srcAspect;
                if (candidateH <= this.viewHeight * 0.94) {
                    baseW = candidateW;
                    baseH = candidateH;
                }
            }

            const floorScreenY = this.viewHeight * 0.975;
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
    }

    function initFondoAnimado() {
        const canvas = document.getElementById('fondoAnimadoCanvas');
        if (!canvas) return;

        let animation = null;

        const imageManager = new ImageManager({
            basePath: BASE_PATH,
            onPoseReady(index) {
                if (index === 0) {
                    canvas.classList.add('is-ready');
                }
                if (animation) {
                    animation.requestRedraw();
                }
            },
        });

        animation = new FondoAnimadoScroll({
            canvas,
            imageManager,
        });

        animation.init();
        imageManager.preloadAll();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initFondoAnimado, { once: true });
    } else {
        initFondoAnimado();
    }
})(window);
