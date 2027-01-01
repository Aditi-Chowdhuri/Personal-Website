// Builds the chatbot's vector index ahead of time: embeds every knowledge chunk
// with the same open-source model the browser uses (bge-small-en-v1.5) and writes
// public/kb-index.json. The browser then only has to embed the visitor's question.
//
//   npm run index        (also runs automatically before `npm run build`)
//
// Never fails the build: if the model can't be downloaded, the existing index is
// kept, and the browser re-embeds on its own if the index is stale.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pipeline } from "@huggingface/transformers";
import { buildChunks, embedText, indexHash } from "../src/chat/knowledge";
import { EMBED_DTYPE, EMBED_MODEL, INDEX_FILE } from "../src/chat/config";

const out = fileURLToPath(new URL(`../public/${INDEX_FILE}`, import.meta.url));

async function main() {
  const texts = buildChunks().map(embedText);
  const hash = indexHash(EMBED_MODEL, texts);
  const fx = await pipeline("feature-extraction", EMBED_MODEL, { dtype: EMBED_DTYPE });

  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += 8) {
    const t = await fx(texts.slice(i, i + 8), { pooling: "cls", normalize: true });
    const dim = t.dims[t.dims.length - 1];
    const data = t.data as Float32Array;
    for (let j = 0; j < data.length; j += dim) vectors.push(Array.from(data.subarray(j, j + dim)));
  }

  const flat = new Float32Array(vectors.flat());
  const b64 = Buffer.from(flat.buffer).toString("base64");
  writeFileSync(out, JSON.stringify({ model: EMBED_MODEL, hash, count: vectors.length, dim: vectors[0].length, vectors: b64 }));
  console.log(`kb-index: ${vectors.length} chunks embedded (hash ${hash}) -> public/${INDEX_FILE}`);
}

main().catch((err) => {
  console.warn(`kb-index: skipped (${String(err).slice(0, 200)}). Keeping the existing index.`);
});
