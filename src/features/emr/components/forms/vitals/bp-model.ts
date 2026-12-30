import { buildBpFeatureVector, type BpDemographics, type BpFeatureInput } from './bp-features';
import { heartbeatAssetUrl } from './load-opencv';

export type BpPrediction = {
  sbp: number;
  dbp: number;
  features: number[];
};

type OrtTensorLike = { data: ArrayLike<number> };
type OrtSessionLike = {
  run: (feeds: Record<string, unknown>) => Promise<Record<string, OrtTensorLike>>;
};

type BpSessions = {
  ort: typeof import('onnxruntime-web');
  sbp: OrtSessionLike;
  dbp: OrtSessionLike;
};

let sessionsPromise: Promise<BpSessions> | null = null;

async function loadSessions(): Promise<BpSessions> {
  if (sessionsPromise) {
    return sessionsPromise;
  }
  sessionsPromise = (async () => {
    const ort = await import('onnxruntime-web');
    const base = import.meta.env.BASE_URL || '/';
    const assetDir = `${base.endsWith('/') ? base : `${base}/`}emr/heartbeat/ort/`;
    // Use .js (not .mjs) so nginx serves a JavaScript MIME type for the ORT loader.
    ort.env.wasm.wasmPaths = {
      mjs: `${assetDir}ort-wasm-simd-threaded.js`,
      wasm: `${assetDir}ort-wasm-simd-threaded.wasm`,
    };
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    const options = { executionProviders: ['wasm'] };
    const [sbp, dbp] = await Promise.all([
      ort.InferenceSession.create(heartbeatAssetUrl('sbp_model.onnx'), options),
      ort.InferenceSession.create(heartbeatAssetUrl('dbp_model.onnx'), options),
    ]);
    return { ort, sbp: sbp as unknown as OrtSessionLike, dbp: dbp as unknown as OrtSessionLike };
  })();
  try {
    return await sessionsPromise;
  } catch (error) {
    sessionsPromise = null;
    throw error;
  }
}

function readFirstOutput(outputs: Record<string, OrtTensorLike>): number | null {
  const key = outputs.variable ? 'variable' : Object.keys(outputs)[0];
  const value = key ? outputs[key]?.data?.[0] : null;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export async function predictBloodPressure(
  waveform: BpFeatureInput,
  demographics: BpDemographics
): Promise<BpPrediction | null> {
  const features = buildBpFeatureVector(waveform, demographics);
  if (!features) {
    return null;
  }
  const { ort, sbp, dbp } = await loadSessions();
  const input = new ort.Tensor('float32', features, [1, features.length]);
  const [sbpOut, dbpOut] = await Promise.all([
    sbp.run({ float_input: input }),
    dbp.run({ float_input: input }),
  ]);
  const sbpValue = readFirstOutput(sbpOut);
  const dbpValue = readFirstOutput(dbpOut);
  if (sbpValue === null || dbpValue === null) {
    return null;
  }
  const sbpRounded = Math.round(sbpValue);
  const dbpRounded = Math.round(dbpValue);
  // Reject implausible model outputs rather than writing them into the form.
  if (
    sbpRounded < 60 ||
    sbpRounded > 260 ||
    dbpRounded < 30 ||
    dbpRounded > 160 ||
    sbpRounded - dbpRounded < 10
  ) {
    return null;
  }
  return {
    sbp: sbpRounded,
    dbp: dbpRounded,
    features: Array.from(features),
  };
}
