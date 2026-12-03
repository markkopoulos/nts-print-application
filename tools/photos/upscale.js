/**
 * 4x upscaling of every crop listed in <work>/jobs.json with ESRGAN-thick (UpscalerJS weights, MIT).
 *   npm i --no-save --legacy-peer-deps @tensorflow/tfjs@4.22.0 @tensorflow/tfjs-backend-wasm@4.22.0 @upscalerjs/esrgan-thick
 *   node tools/photos/upscale.js <work-dir> [workers=4]
 * Reads <name>.raw (RGB) and writes <name>.x4.raw. Already-done crops are skipped.
 */
const fs = require('fs'), path = require('path'), { fork } = require('child_process');
const [work, workersArg] = process.argv.slice(2);
const SCALE = 4;

if (process.env.UPSCALE_CHILD) {
  const tf = require('@tensorflow/tfjs');
  require('@tensorflow/tfjs-backend-wasm');
  // the package has no "exports" entry for its model files: find it on the module search paths
  const pkg = require.resolve.paths('@upscalerjs/esrgan-thick').map(p => path.join(p, '@upscalerjs/esrgan-thick')).find(p => fs.existsSync(p));
  const dir = path.join(pkg, 'models', 'x' + SCALE);
  class MultiplyBeta extends tf.layers.Layer { constructor() { super({}); } call(i) { return tf.mul(Array.isArray(i) ? i[0] : i, 0.2); } static get className() { return 'MultiplyBeta'; } }
  class PS extends tf.layers.Layer { constructor() { super({}); } computeOutputShape(s) { return [s[0], s[1], s[2], 3]; } call(i) { return tf.depthToSpace(Array.isArray(i) ? i[0] : i, SCALE, 'NHWC'); } static get className() { return `PixelShuffle${SCALE}x`; } }
  tf.serialization.registerClass(MultiplyBeta); tf.serialization.registerClass(PS);
  const io = { load: async () => {
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'model.json')));
    const specs = [], bufs = [];
    for (const g of m.weightsManifest) { specs.push(...g.weights); for (const p of g.paths) bufs.push(fs.readFileSync(path.join(dir, p))); }
    const all = Buffer.concat(bufs);
    return { modelTopology: m.modelTopology, weightSpecs: specs, weightData: all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength) };
  } };
  (async () => {
    await tf.setBackend('wasm'); await tf.ready();
    const model = await tf.loadLayersModel(io);
    process.on('message', async job => {
      const { name, w: W, h: H } = job;
      const img = tf.tensor3d(new Uint8Array(fs.readFileSync(path.join(work, name + '.raw'))), [H, W, 3], 'int32').toFloat().div(255);
      const T = 96, P = 10, out = new Uint8Array(H * SCALE * W * SCALE * 3);
      for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) {
        const y0 = Math.max(0, y - P), x0 = Math.max(0, x - P), y1 = Math.min(H, y + T + P), x1 = Math.min(W, x + T + P);
        const tile = img.slice([y0, x0, 0], [y1 - y0, x1 - x0, 3]).expandDims(0);
        const up = model.predict(tile).squeeze().clipByValue(0, 1);
        const d = await up.data(), tw = (x1 - x0) * SCALE;
        const cy0 = (y - y0) * SCALE, cx0 = (x - x0) * SCALE, ch = (Math.min(H, y + T) - y) * SCALE, cw = (Math.min(W, x + T) - x) * SCALE;
        for (let r = 0; r < ch; r++) for (let c = 0; c < cw; c++) {
          const si = ((cy0 + r) * tw + (cx0 + c)) * 3, di = ((y * SCALE + r) * W * SCALE + (x * SCALE + c)) * 3;
          out[di] = Math.round(d[si] * 255); out[di + 1] = Math.round(d[si + 1] * 255); out[di + 2] = Math.round(d[si + 2] * 255);
        }
        tf.dispose([tile, up]);
      }
      tf.dispose(img);
      fs.writeFileSync(path.join(work, name + '.x4.raw'), out);
      process.send({ done: name });
    });
    process.send({ ready: true });
  })();
} else {
  const jobs = JSON.parse(fs.readFileSync(path.join(work, 'jobs.json'))).filter(j => !fs.existsSync(path.join(work, j.name + '.x4.raw')));
  jobs.sort((a, b) => b.w * b.h - a.w * a.h);
  const n = Math.min(+workersArg || 4, jobs.length);
  let left = jobs.length, t0 = Date.now();
  console.log(`${left} crops, ${n} workers`);
  if (!left) process.exit(0);
  for (let i = 0; i < n; i++) {
    const child = fork(__filename, [work], { env: { ...process.env, UPSCALE_CHILD: '1' } });
    const next = () => { const j = jobs.shift(); if (j) child.send(j); else child.kill(); };
    child.on('message', m => {
      if (m.done) { left--; console.log(`done ${m.done} (${left} left, ${Math.round((Date.now() - t0) / 1000)}s)`); }
      next();
    });
  }
}
