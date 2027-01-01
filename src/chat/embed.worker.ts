// Web Worker that turns text into embeddings with an open-source model
// (BAAI bge-small-en-v1.5, ONNX, ~34 MB) via Transformers.js. Running it off the
// main thread keeps the page responsive while chunks are embedded.
import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

import { EMBED_DTYPE, EMBED_MODEL } from "./config";

env.allowLocalModels = false;

type Request = { id: number; texts: string[] };

let extractor: Promise<FeatureExtractionPipeline> | null = null;

function getExtractor() {
  extractor ??= pipeline("feature-extraction", EMBED_MODEL, {
    dtype: EMBED_DTYPE,
    progress_callback: (p: { status: string; progress?: number }) => {
      if (p.status === "progress" && typeof p.progress === "number") {
        self.postMessage({ type: "progress", progress: p.progress });
      }
    }
  }) as Promise<FeatureExtractionPipeline>;
  return extractor;
}

self.onmessage = async (e: MessageEvent<Request>) => {
  const { id, texts } = e.data;
  try {
    const fx = await getExtractor();
    const out = await fx(texts, { pooling: "cls", normalize: true });
    const dim = out.dims[out.dims.length - 1];
    const data = new Float32Array(out.data as Float32Array); // copy off the WASM heap before transfer
    self.postMessage({ type: "result", id, dim, data }, { transfer: [data.buffer] });
  } catch (err) {
    self.postMessage({ type: "error", id, error: String(err) });
  }
};
