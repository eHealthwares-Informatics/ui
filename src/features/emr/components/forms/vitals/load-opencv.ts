/**
 * Lazy loader for the self-hosted OpenCV.js + face detector assets used by
 * heartbeat-js. Assets live under `public/emr/heartbeat/` so the camera vitals
 * control works offline and does not depend on a third-party CDN at runtime.
 */

type CvModule = Record<string, unknown> & {
  Mat?: unknown;
  onRuntimeInitialized?: () => void;
};

const OPENCV_TIMEOUT_MS = 60_000;

export function heartbeatAssetUrl(file: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return `${normalized}emr/heartbeat/${file}`;
}

let loadPromise: Promise<CvModule> | null = null;

function waitForRuntime(cv: CvModule): Promise<CvModule> {
  if (cv.Mat) {
    return Promise.resolve(cv);
  }
  const thenable = cv as unknown as {
    then?: (callback: (module: CvModule) => void) => unknown;
  };
  if (typeof thenable.then === 'function') {
    return new Promise<CvModule>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        reject(new Error('Timed out while loading the camera vitals engine.'));
      }, OPENCV_TIMEOUT_MS);
      thenable.then?.((module) => {
        window.clearTimeout(timeout);
        const ready = module ?? cv;
        const win = window as unknown as { cv?: CvModule };
        if (ready?.Mat && win.cv !== ready) {
          win.cv = ready;
        }
        resolve(win.cv ?? ready);
      });
    });
  }
  return new Promise<CvModule>((resolve, reject) => {
    const started = Date.now();
    const previous = cv.onRuntimeInitialized;
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      const win = window as unknown as { cv?: CvModule };
      if (win.cv?.Mat) {
        settled = true;
        resolve(win.cv);
      }
    };
    cv.onRuntimeInitialized = () => {
      previous?.();
      finish();
    };
    const poll = window.setInterval(() => {
      finish();
      if (settled) {
        clearInterval(poll);
      } else if (Date.now() - started > OPENCV_TIMEOUT_MS) {
        settled = true;
        clearInterval(poll);
        reject(new Error('Timed out while loading the camera vitals engine.'));
      }
    }, 100);
  });
}

/** Load OpenCV.js on demand and resolve once `cv.Mat` is usable. */
export function loadOpenCv(): Promise<CvModule> {
  if (loadPromise) {
    return loadPromise;
  }
  loadPromise = new Promise<CvModule>((resolve, reject) => {
    const win = window as unknown as { cv?: CvModule };
    const ready = () => {
      const cv = win.cv;
      if (!cv) {
        loadPromise = null;
        reject(new Error('OpenCV.js loaded but did not initialise.'));
        return;
      }
      waitForRuntime(cv)
        .then((module) => {
          if (!module?.Mat) {
            loadPromise = null;
            reject(new Error('OpenCV.js loaded without the expected API.'));
            return;
          }
          resolve(module);
        })
        .catch((error: unknown) => {
          loadPromise = null;
          reject(error);
        });
    };

    if (win.cv) {
      ready();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-emr-opencv]');
    if (existing) {
      existing.addEventListener('load', ready, { once: true });
      existing.addEventListener(
        'error',
        () => {
          loadPromise = null;
          reject(new Error('Failed to load the camera vitals engine.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = heartbeatAssetUrl('opencv.js');
    script.async = true;
    script.dataset.emrOpencv = 'true';
    script.onload = ready;
    script.onerror = () => {
      script.remove();
      loadPromise = null;
      reject(new Error('Failed to load the camera vitals engine.'));
    };
    document.head.appendChild(script);
  });
  return loadPromise;
}
