/**
 * Lazy loader for the self-hosted OpenCV.js + face detector assets used by
 * heartbeat-js. Assets live under `public/emr/heartbeat/` so the camera vitals
 * control works offline and does not depend on a third-party CDN at runtime.
 */

type CvModule = Record<string, unknown> & {
  Mat?: unknown;
  onRuntimeInitialized?: () => void;
};

/**
 * Uncompressed byte size of `public/emr/heartbeat/opencv.js`. Production nginx
 * gzips the asset on the fly and omits Content-Length, so this lets the UI show
 * a meaningful download percentage. Update it if the asset is replaced.
 */
export const OPENCV_EXPECTED_BYTES = 10_964_323;

export type OpenCvLoadStage = 'downloading' | 'initializing' | 'ready';

export type OpenCvLoadProgress = {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  stage: OpenCvLoadStage;
};

const OPENCV_DOWNLOAD_TIMEOUT_MS = 180_000;
const OPENCV_RUNTIME_TIMEOUT_MS = 60_000;

export function heartbeatAssetUrl(file: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return `${normalized}emr/heartbeat/${file}`;
}

let loadPromise: Promise<CvModule> | null = null;
let currentProgress: OpenCvLoadProgress = {
  loadedBytes: 0,
  totalBytes: OPENCV_EXPECTED_BYTES,
  percent: 0,
  stage: 'downloading',
};
const progressListeners = new Set<(progress: OpenCvLoadProgress) => void>();

function setProgress(next: OpenCvLoadProgress): void {
  currentProgress = next;
  for (const listener of progressListeners) {
    listener(next);
  }
}

function snapshotProgress(loadedBytes: number, stage: OpenCvLoadStage): OpenCvLoadProgress {
  const totalBytes = OPENCV_EXPECTED_BYTES;
  const clampedLoaded = Math.max(0, Math.min(loadedBytes, totalBytes));
  return {
    loadedBytes: clampedLoaded,
    totalBytes,
    percent:
      stage === 'downloading' ? Math.min(99, Math.round((clampedLoaded / totalBytes) * 100)) : 100,
    stage,
  };
}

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
        reject(new Error('Timed out while starting the camera vitals engine.'));
      }, OPENCV_RUNTIME_TIMEOUT_MS);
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
      } else if (Date.now() - started > OPENCV_RUNTIME_TIMEOUT_MS) {
        settled = true;
        clearInterval(poll);
        reject(new Error('Timed out while starting the camera vitals engine.'));
      }
    }, 100);
  });
}

function ensureLoad(): Promise<CvModule> {
  if (loadPromise) {
    return loadPromise;
  }
  const win = window as unknown as { cv?: CvModule };
  if (win.cv?.Mat) {
    setProgress(snapshotProgress(OPENCV_EXPECTED_BYTES, 'ready'));
    loadPromise = Promise.resolve(win.cv);
    return loadPromise;
  }

  setProgress(snapshotProgress(0, 'downloading'));
  loadPromise = new Promise<CvModule>((resolve, reject) => {
    const fail = (error: Error) => {
      loadPromise = null;
      setProgress(snapshotProgress(0, 'downloading'));
      reject(error);
    };

    const xhr = new XMLHttpRequest();
    xhr.open('GET', heartbeatAssetUrl('opencv.js'), true);
    xhr.responseType = 'text';
    xhr.timeout = OPENCV_DOWNLOAD_TIMEOUT_MS;

    let lastLoaded = 0;
    xhr.onprogress = (event) => {
      const loaded = Math.max(lastLoaded, event.loaded || 0);
      lastLoaded = loaded;
      setProgress(snapshotProgress(Math.min(loaded, OPENCV_EXPECTED_BYTES), 'downloading'));
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        fail(new Error(`Failed to load the camera vitals engine (${xhr.status}).`));
        return;
      }
      setProgress(snapshotProgress(OPENCV_EXPECTED_BYTES, 'initializing'));
      try {
        const script = document.createElement('script');
        script.dataset.emrOpencv = 'true';
        script.textContent = xhr.responseText;
        document.head.appendChild(script);
        script.remove();
      } catch (error) {
        fail(
          error instanceof Error ? error : new Error('Failed to start the camera vitals engine.')
        );
        return;
      }
      const cv = win.cv;
      if (!cv) {
        fail(new Error('OpenCV.js loaded but did not initialise.'));
        return;
      }
      waitForRuntime(cv)
        .then((module) => {
          if (!module?.Mat) {
            fail(new Error('OpenCV.js loaded without the expected API.'));
            return;
          }
          setProgress(snapshotProgress(OPENCV_EXPECTED_BYTES, 'ready'));
          resolve(module);
        })
        .catch((error: unknown) => {
          fail(
            error instanceof Error ? error : new Error('Failed to start the camera vitals engine.')
          );
        });
    };

    xhr.onerror = () => fail(new Error('Failed to download the camera vitals engine.'));
    xhr.ontimeout = () => fail(new Error('Timed out while downloading the camera vitals engine.'));
    xhr.onabort = () => fail(new Error('Camera vitals engine download was cancelled.'));
    xhr.send();
  });
  return loadPromise;
}

/**
 * Load OpenCV.js on demand and resolve once `cv.Mat` is usable. Progress is
 * reported while the one-time engine bundle downloads and initializes.
 */
export function loadOpenCv(onProgress?: (progress: OpenCvLoadProgress) => void): Promise<CvModule> {
  if (onProgress) {
    onProgress(currentProgress);
    progressListeners.add(onProgress);
  }
  const promise = ensureLoad();
  if (!onProgress) {
    return promise;
  }
  const listener = onProgress;
  return promise.then(
    (module) => {
      progressListeners.delete(listener);
      return module;
    },
    (error: unknown) => {
      progressListeners.delete(listener);
      throw error;
    }
  );
}
