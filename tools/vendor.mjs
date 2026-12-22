// 외부 라이브러리를 lib/ 로 묶는다: node vendor.mjs   (three.js MIT, Rapier Apache-2.0)
import { build } from 'esbuild';
import { copyFileSync } from 'node:fs';
const three = `export * from 'three';
export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
export { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
export { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
export { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';`;
const out = (contents, outfile) => build({ stdin: { contents, resolveDir: '.' }, bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'inline', outfile });
await Promise.all([
  out(three, '../lib/three.js'),
  out(`export * from '@dimforge/rapier3d-compat'; export { default } from '@dimforge/rapier3d-compat';`, '../lib/rapier.js')
]);
copyFileSync('node_modules/three/LICENSE', '../lib/three.LICENSE');
copyFileSync('node_modules/@dimforge/rapier3d-compat/LICENSE', '../lib/rapier.LICENSE');
