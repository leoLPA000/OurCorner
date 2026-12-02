/**
 * main.js
 * Punto de entrada de la experiencia Two Souls.
 */
(function (global) {
  'use strict';

  function bootstrap() {
    const ns = global.TwoSouls;
    if (!ns || !ns.ImageManager || !ns.ScrollAnimation) {
      return;
    }

    const canvas = document.getElementById('scene-canvas');
    const scrollStory = document.getElementById('scroll-story');
    const introOverlay = document.getElementById('intro-overlay');
    const endingOverlay = document.getElementById('ending-overlay');
    const progressBar = document.getElementById('progress-bar');

    if (!canvas || !scrollStory) {
      return;
    }

    let animation = null;

    const imageManager = new ns.ImageManager({
      basePath: 'assets/images',
      onPoseReady(index) {
        if (index === 0) {
          canvas.classList.add('is-ready');
        }
        if (animation) {
          animation.requestRedraw();
        }
      },
    });

    animation = new ns.ScrollAnimation({
      canvas,
      scrollStory,
      introOverlay,
      endingOverlay,
      progressBar,
      imageManager,
    });

    animation.init();
    imageManager.preloadAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})(window);
