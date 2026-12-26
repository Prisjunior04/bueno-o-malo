// Compacta los GLB (EXT_meshopt_compression) sin cuantizar posiciones: los shaders dependen de ellas.
// Uso: node optimize.mjs entrada.glb salida.glb   (requiere @gltf-transform/* y meshoptimizer)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, weld, reorder, quantize, prune } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import fs from 'node:fs';
const [, , a, b] = process.argv; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); const doc = await io.read(a);
for (const acc of doc.getRoot().listAccessors()) if (acc.getArray() instanceof Float32Array) { const s = acc.getType() === 'MAT4' ? 0 : 8192; if (s) { const v = acc.getArray(); for (let i = 0; i < v.length; i++) v[i] = Math.round(v[i] * s) / s; } }
await doc.transform(dedup({ propertyTypes: ['Accessor'] }), weld(), quantize({ pattern: /^(NORMAL|COLOR_0|WEIGHTS_0|JOINTS_0)$/, quantizeNormal: 8, quantizeColor: 8 }), reorder({ encoder: MeshoptEncoder }), prune({ keepAttributes: true, keepLeaves: true }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); await io.write(b, doc); console.log(b, fs.statSync(a).size, '->', fs.statSync(b).size);
