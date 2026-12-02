/**
 * image-manager.js
 * Precarga única, ordenada y optimizada de las 12 ilustraciones de siluetas.
 */
(function (global) {
  'use strict';

  const TOTAL_POSES = 12;

  class ImageManager {
    /**
     * @param {Object} options
     * @param {string} [options.basePath='assets/images']
     * @param {(index: number, img: HTMLImageElement) => void} [options.onPoseReady]
     * @param {(loaded: number, total: number) => void} [options.onProgress]
     */
    constructor({ basePath = 'assets/images', onPoseReady, onProgress } = {}) {
      this.basePath = basePath.replace(/\/$/, '');
      this.onPoseReady = onPoseReady;
      this.onProgress = onProgress;
      this.poses = new Array(TOTAL_POSES).fill(null);
      this.readyFlags = new Array(TOTAL_POSES).fill(false);
      this.loadedCount = 0;
      this._preloadPromise = null;
    }

    /**
     * Genera la ruta del archivo pose-XX.png.
     * @param {number} index Índice base 0 (0..11)
     * @returns {string}
     */
    getPoseSrc(index) {
      const num = String(index + 1).padStart(2, '0');
      return `${this.basePath}/pose-${num}.png`;
    }

    /**
     * Precarga todas las imágenes una sola vez evitando solicitudes repetidas.
     * @returns {Promise<HTMLImageElement[]>}
     */
    preloadAll() {
      if (this._preloadPromise) {
        return this._preloadPromise;
      }

      const tasks = Array.from({ length: TOTAL_POSES }, (_, i) => this._loadSingle(i));
      this._preloadPromise = Promise.all(tasks).then(() => this.poses);
      return this._preloadPromise;
    }

    /**
     * @param {number} index
     * @returns {Promise<HTMLImageElement | null>}
     */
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
          this.loadedCount += 1;

          if (typeof this.onProgress === 'function') {
            this.onProgress(this.loadedCount, TOTAL_POSES);
          }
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

        img.onerror = () => {
          resolve(null);
        };

        img.src = this.getPoseSrc(index);
      });
    }

    /**
     * Devuelve la imagen solicitada si está lista, o la más cercana disponible.
     * @param {number} index
     * @returns {HTMLImageElement | null}
     */
    getPose(index) {
      if (this.readyFlags[index]) {
        return this.poses[index];
      }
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

  global.TwoSouls = global.TwoSouls || {};
  global.TwoSouls.ImageManager = ImageManager;
  global.TwoSouls.TOTAL_POSES = TOTAL_POSES;
})(window);
