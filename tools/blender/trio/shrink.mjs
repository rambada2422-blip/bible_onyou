import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { quantize, resample, prune, dedup, reorder, textureCompress, meshopt } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'node:fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [,, src, dst, mode='meshopt'] = process.argv; const doc = await io.read(src);
for (const t of doc.getRoot().listTextures()) console.log(t.getName(), t.getMimeType(), t.getSize(), (t.getImage().byteLength/1024|0)+'KB');
let a=0; for (const n of doc.getRoot().listAnimations()) for (const s of n.listSamplers()) a += s.getInput().getArray().byteLength + s.getOutput().getArray().byteLength; console.log('anim', a/1024|0, 'KB');
await doc.transform(dedup(), resample({ tolerance: 1e-4 }), prune({ keepAttributes: false, keepLeaves: true }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 86, slots: /baseColor|emissive/i }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 80, slots: /normal/i }));
if (mode === 'meshopt') await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: 8 })); else await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8 }));
await io.write(dst, doc); console.log(dst, fs.statSync(dst).size/1024|0, 'KB');
