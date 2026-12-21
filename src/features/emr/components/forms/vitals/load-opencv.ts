/**
 * Lazy loader for the self-hosted OpenCV.js + face detector assets used by
 * heartbeat-js. Assets live under `public/emr/heartbeat/` so the camera vitals
 * control works offline and does not depend on a third-party CDN at runtime.
 *
 * The WebAssembly binary is kept separate from the small OpenCV.js wrapper so
 * phones can stream/download it with progress instead of parsing a 10 MB JS
 * bundle containing a base64-inflated wasm payload.
 */

type CvModule = Record<string, unknown> & {
  Mat?: unknown;
  onRuntimeInitialized?: () => void;
};

/** Expected uncompressed byte size of `public/emr/heartbeat/opencv.wasm`. */
export const OPENCV_EXPECTED_BYTES = 8_053_876;

export type OpenCvLoadStage = 'downloading' | 'initializing' | 'ready';

export type OpenCvLoadProgress = {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  stage: OpenCvLoadStage;
};

const OPENCV_DOWNLOAD_TIMEOUT_MS = 180_000;
const OPENCV_RUNTIME_TIMEOUT_MS = 90_000;

/** Bump when any `public/emr/heartbeat/*` asset changes (nginx sends immutable). */
const HEARTBEAT_ASSET_VERSION = '2';

export function heartbeatAssetUrl(file: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return `${normalized}emr/heartbeat/${file}?v=${HEARTBEAT_ASSET_VERSION}`;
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

/**
 * Emscripten's Module object exposes a `.then` method, making it a thenable.
 * Resolving a native Promise with it makes the Promise machinery recursively
 * assimilate it forever (freezing the page / appearing stuck at initializing).
 * Strip `.then` once the runtime is ready before resolving with it.
 */
function detachThenable(module: CvModule | undefined | null): CvModule {
  if (!module) {
    throw new Error('OpenCV.js loaded without the expected API.');
  }
  const candidate = module as CvModule & { then?: unknown };
  if (typeof candidate.then === 'function') {
    try {
      candidate.then = undefined;
    } catch {
      // If non-writable, try deleting below.
      try {
        delete candidate.then;
      } catch {
        // Fall through; resolved wrapper remains non-thenable via check below.
      }
    }
  }
  return module;
}

function snapshotProgress(
  loadedBytes: number,
  stage: OpenCvLoadStage,
  totalBytes = OPENCV_EXPECTED_BYTES
): OpenCvLoadProgress {
  const total = totalBytes > 0 ? totalBytes : OPENCV_EXPECTED_BYTES;
  const clampedLoaded = Math.max(0, Math.min(loadedBytes, total));
  return {
    loadedBytes: clampedLoaded,
    totalBytes: total,
    percent:
      stage === 'downloading' ? Math.min(99, Math.round((clampedLoaded / total) * 100)) : 100,
    stage,
  };
}

function waitForRuntime(cv: CvModule): Promise<CvModule> {
  if (cv.Mat) {
    return Promise.resolve(detachThenable(cv));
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
        const ready = detachThenable(module ?? cv);
        const win = window as unknown as { cv?: CvModule };
        if (ready?.Mat && win.cv !== ready) {
          win.cv = ready;
        }
        resolve(detachThenable(win.cv ?? ready));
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
        resolve(detachThenable(win.cv));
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
  const win = window as unknown as {
    cv?: CvModule;
    Module?: Record<string, unknown>;
  };
  if (win.cv?.Mat) {
    setProgress(snapshotProgress(OPENCV_EXPECTED_BYTES, 'ready'));
    loadPromise = Promise.resolve(detachThenable(win.cv));
    return loadPromise;
  }

  setProgress(snapshotProgress(0, 'downloading'));
  loadPromise = new Promise<CvModule>((resolve, reject) => {
    const fail = (error: Error) => {
      loadPromise = null;
      setProgress(snapshotProgress(0, 'downloading'));
      reject(error);
    };

    const loadScript = (wasmBinary: ArrayBuffer) => {
      setProgress(snapshotProgress(OPENCV_EXPECTED_BYTES, 'initializing'));
      const previousModule = win.Module;
      let abortReject: ((error: Error) => void) | null = null;
      const aborted = new Promise<never>((_resolve, rejectAbort) => {
        abortReject = rejectAbort;
      });

      win.Module = {
        wasmBinary,
        locateFile: (path: string) => heartbeatAssetUrl(path),
        onAbort: (what: unknown) => {
          const detail = typeof what === 'string' ? what : String(what ?? 'unknown error');
          abortReject?.(new Error(`Camera vitals engine failed to initialize: ${detail}`));
        },
      };

      const cleanupModule = () => {
        if (previousModule === undefined) {
          delete win.Module;
        } else {
          win.Module = previousModule;
        }
      };

      const script = document.createElement('script');
      script.dataset.emrOpencv = 'true';
      script.src = heartbeatAssetUrl('opencv.js');
      script.async = true;
      script.onload = () => {
        cleanupModule();
        const cv = win.cv;
        if (!cv) {
          fail(new Error('OpenCV.js loaded but did not initialise.'));
          return;
        }
        Promise.race([waitForRuntime(cv), aborted])
          .then((module) => {
            if (!module?.Mat) {
              fail(new Error('OpenCV.js loaded without the expected API.'));
              return;
            }
            const ready = detachThenable(module);
            setProgress(snapshotProgress(OPENCV_EXPECTED_BYTES, 'ready'));
            resolve(ready);
          })
          .catch((error: unknown) => {
            fail(
              error instanceof Error
                ? error
                : new Error('Failed to start the camera vitals engine.')
            );
          });
      };
      script.onerror = () => {
        cleanupModule();
        script.remove();
        fail(new Error('Failed to load the camera vitals engine wrapper.'));
      };
      document.head.appendChild(script);
    };

    const xhr = new XMLHttpRequest();
    xhr.open('GET', heartbeatAssetUrl('opencv.wasm'), true);
    xhr.responseType = 'arraybuffer';
    xhr.timeout = OPENCV_DOWNLOAD_TIMEOUT_MS;

    let lastLoaded = 0;
    xhr.onprogress = (event) => {
      const loaded = Math.max(lastLoaded, event.loaded || 0);
      lastLoaded = loaded;
      const total = event.lengthComputable && event.total > 0 ? event.total : OPENCV_EXPECTED_BYTES;
      setProgress(snapshotProgress(loaded, 'downloading', total));
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        fail(new Error(`Failed to load the camera vitals engine (${xhr.status}).`));
        return;
      }
      loadScript(xhr.response as ArrayBuffer);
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
 * reported while the one-time wasm engine downloads and initializes.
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
