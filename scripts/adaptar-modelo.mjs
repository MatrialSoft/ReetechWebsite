// Adapta el modelo provisorio (jugador completo, malla única con UV de atlas automático)
// al contrato del Anexo A de docs/SPEC.md:
//   - separa camiseta, short y cuerpo (maniquí) en archivos distintos;
//   - genera UV nuevas para camiseta y short que coinciden con las plantillas SVG
//     (public/plantillas-uv/*.svg), que también genera este script;
//   - el cuerpo conserva sus colores como colores de vértice (sin texturas pesadas);
//   - cuantiza y comprime con meshopt (cada archivo queda muy por debajo de 5 MB).
//
// Uso: node scripts/adaptar-modelo.mjs <modelo.glb> [carpeta_salida_publica]
// Es un paso único: los .glb resultantes se versionan en public/modelos.

import { NodeIO, Document } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';

const [, , entrada, salidaArg] = process.argv;
if (!entrada) {
  console.error('Uso: node scripts/adaptar-modelo.mjs <modelo.glb> [public]');
  process.exit(1);
}
const salida = salidaArg ?? 'public';

// ---------- Layout de las plantillas (fracciones del lienzo cuadrado, origen arriba a la izquierda) ----------
// Debe coincidir con src/lib/disenador/layout.ts
const L = {
  camiseta: {
    frente: [0.005, 0.0, 0.495, 0.72],
    espalda: [0.505, 0.0, 0.995, 0.72],
    manga_der: [0.005, 0.74, 0.345, 0.995],
    manga_izq: [0.355, 0.74, 0.695, 0.995],
    cuello: [0.715, 0.74, 0.995, 0.86],
  },
  short: {
    frente: [0.005, 0.0, 0.495, 0.995],
    espalda: [0.505, 0.0, 0.995, 0.995],
  },
};

// ---------- Lectura ----------
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
});
await MeshoptEncoder.ready;
const doc = await io.read(entrada);
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const pos = prim.getAttribute('POSITION').getArray();
const nor = prim.getAttribute('NORMAL').getArray();
const uv = prim.getAttribute('TEXCOORD_0').getArray();
const idx = prim.getIndices().getArray();
const nV = pos.length / 3;
const nT = idx.length / 3;

const raw = Buffer.from(prim.getMaterial().getBaseColorTexture().getImage());
const img = PNG.sync.read(raw.subarray(0, raw.indexOf(Buffer.from('IEND')) + 8));

function colorEn(u, v) {
  const x = Math.min(img.width - 1, Math.max(0, Math.floor(u * img.width)));
  const y = Math.min(img.height - 1, Math.max(0, Math.floor(v * img.height)));
  const o = (y * img.width + x) * 4;
  return [img.data[o], img.data[o + 1], img.data[o + 2]];
}

function aLineal(v) {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function hsv([r, g, b]) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === R) h = 60 * (((G - B) / d) % 6);
    else if (max === G) h = 60 * ((B - R) / d + 2);
    else h = 60 * ((R - G) / d + 4);
  }
  if (h < 0) h += 360;
  return [h, max === 0 ? 0 : d / max, max];
}

// ---------- Clasificación por vértice ----------
const Y_MIN_PRENDA = -0.36; // debajo: medias y botines
const Y_MAX_PRENDA = 0.72; // arriba: cabeza
const colores = new Float32Array(nV * 3);
let esPrenda = new Uint8Array(nV);
for (let i = 0; i < nV; i++) {
  const c = colorEn(uv[2 * i], uv[2 * i + 1]);
  // glTF guarda COLOR_0 en espacio lineal.
  colores.set([aLineal(c[0]), aLineal(c[1]), aLineal(c[2])], 3 * i);
  const [h, s, v] = hsv(c);
  const piel = (h <= 45 || h >= 345) && s >= 0.1 && s <= 0.62 && v >= 0.2;
  const y = pos[3 * i + 1];
  esPrenda[i] = y > Y_MIN_PRENDA && y < Y_MAX_PRENDA && !piel ? 1 : 0;
}

// Suavizado por vecindad (voto de mayoría) para limpiar ruido de color.
const vecinos = Array.from({ length: nV }, () => new Set());
for (let t = 0; t < nT; t++) {
  const a = idx[3 * t], b = idx[3 * t + 1], c = idx[3 * t + 2];
  vecinos[a].add(b).add(c);
  vecinos[b].add(a).add(c);
  vecinos[c].add(a).add(b);
}
for (let pasada = 0; pasada < 4; pasada++) {
  const nuevo = new Uint8Array(nV);
  for (let i = 0; i < nV; i++) {
    let si = esPrenda[i], total = 1;
    for (const j of vecinos[i]) { si += esPrenda[j]; total++; }
    nuevo[i] = si * 2 > total ? 1 : si * 2 === total ? esPrenda[i] : 0;
  }
  esPrenda = nuevo;
}

// ---------- Clasificación por triángulo ----------
const Y_RUEDO = -0.04; // ruedo de la camiseta
const PIEZA = { CUERPO: 0, CAMISETA: 1, SHORT: 2 };
const piezaTri = new Uint8Array(nT);
const centro = (t, eje) => (pos[3 * idx[3 * t] + eje] + pos[3 * idx[3 * t + 1] + eje] + pos[3 * idx[3 * t + 2] + eje]) / 3;
for (let t = 0; t < nT; t++) {
  const votos = esPrenda[idx[3 * t]] + esPrenda[idx[3 * t + 1]] + esPrenda[idx[3 * t + 2]];
  if (votos < 2) { piezaTri[t] = PIEZA.CUERPO; continue; }
  piezaTri[t] = centro(t, 1) > Y_RUEDO ? PIEZA.CAMISETA : PIEZA.SHORT;
}

// Centro del torso / de la cadera por franjas de altura.
function centrosPorFranja(pieza, filtro = () => true) {
  const franjas = new Map();
  for (let t = 0; t < nT; t++) {
    if (piezaTri[t] !== pieza || !filtro(t)) continue;
    for (let k = 0; k < 3; k++) {
      const i = idx[3 * t + k];
      const f = Math.floor(pos[3 * i + 1] / 0.02);
      const e = franjas.get(f) ?? { xmin: 1e9, xmax: -1e9, zmin: 1e9, zmax: -1e9 };
      e.xmin = Math.min(e.xmin, pos[3 * i]); e.xmax = Math.max(e.xmax, pos[3 * i]);
      e.zmin = Math.min(e.zmin, pos[3 * i + 2]); e.zmax = Math.max(e.zmax, pos[3 * i + 2]);
      franjas.set(f, e);
    }
  }
  return (y) => {
    const f = Math.floor(y / 0.02);
    for (let d = 0; d < 50; d++) {
      const e = franjas.get(f - d) ?? franjas.get(f + d);
      if (e) return { cx: (e.xmin + e.xmax) / 2, cz: (e.zmin + e.zmax) / 2, ...e };
    }
    return { cx: 0, cz: 0, xmin: -0.2, xmax: 0.2 };
  };
}

// Ancho del torso medido debajo de la axila (ahí los brazos son piel, no tela).
// Se usan percentiles para que algún triángulo suelto del brazo no ensanche el torso.
const xsTorso = [];
for (let t = 0; t < nT; t++) {
  if (piezaTri[t] !== PIEZA.CAMISETA) continue;
  const y = centro(t, 1);
  if (y < 0.05 || y > 0.25) continue;
  xsTorso.push(centro(t, 0));
}
xsTorso.sort((a, b) => a - b);
const pct = (p) => xsTorso[Math.floor(p * (xsTorso.length - 1))];
const torsoCx = (pct(0.02) + pct(0.98)) / 2;
const torsoMedio = (pct(0.98) - pct(0.02)) / 2;
const Y_AXILA = 0.3;
const esManga = (t) => centro(t, 1) > Y_AXILA - 0.06 && Math.abs(centro(t, 0) - torsoCx) > torsoMedio * 1.02;

const centroTorso = centrosPorFranja(PIEZA.CAMISETA, (t) => !esManga(t));
const centroShort = centrosPorFranja(PIEZA.SHORT);

// Regiones: camiseta 0 frente, 1 espalda, 2 manga_izq (x > centro), 3 manga_der. Short 0 frente, 1 espalda.
const regionTri = new Uint8Array(nT);
for (let t = 0; t < nT; t++) {
  const x = centro(t, 0), y = centro(t, 1), z = centro(t, 2);
  if (piezaTri[t] === PIEZA.CAMISETA) {
    if (esManga(t)) regionTri[t] = x > torsoCx ? 2 : 3;
    else regionTri[t] = z > centroTorso(y).cz ? 0 : 1;
  } else if (piezaTri[t] === PIEZA.SHORT) {
    regionTri[t] = z > centroShort(y).cz ? 0 : 1;
  }
}

// Extensiones para normalizar proyecciones.
function extension(pieza, regiones) {
  const e = { xmin: 1e9, xmax: -1e9, ymin: 1e9, ymax: -1e9, zmin: 1e9, zmax: -1e9, sx: 0, sz: 0, n: 0 };
  for (let t = 0; t < nT; t++) {
    if (piezaTri[t] !== pieza || !regiones.includes(regionTri[t])) continue;
    for (let k = 0; k < 3; k++) {
      const i = idx[3 * t + k];
      const [x, y, z] = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]];
      e.xmin = Math.min(e.xmin, x); e.xmax = Math.max(e.xmax, x);
      e.ymin = Math.min(e.ymin, y); e.ymax = Math.max(e.ymax, y);
      e.zmin = Math.min(e.zmin, z); e.zmax = Math.max(e.zmax, z);
      e.sx += x; e.sz += z; e.n++;
    }
  }
  return e;
}
const eTorso = extension(PIEZA.CAMISETA, [0, 1]);
const eMangaIzq = extension(PIEZA.CAMISETA, [2]);
const eMangaDer = extension(PIEZA.CAMISETA, [3]);
const eShort = extension(PIEZA.SHORT, [0, 1]);

const enRect = (r, fu, fv) => [r[0] + (r[2] - r[0]) * fu, r[1] + (r[3] - r[1]) * fv];
const clamp01 = (n) => Math.min(1, Math.max(0, n));

function uvCamiseta(region, x, y, z) {
  if (region === 0 || region === 1) {
    const fu = clamp01((x - eTorso.xmin) / (eTorso.xmax - eTorso.xmin));
    const fv = clamp01((eTorso.ymax - y) / (eTorso.ymax - eTorso.ymin));
    return region === 0 ? enRect(L.camiseta.frente, fu, fv) : enRect(L.camiseta.espalda, 1 - fu, fv);
  }
  const e = region === 2 ? eMangaIzq : eMangaDer;
  const ax = e.sx / e.n, az = e.sz / e.n;
  const ang = Math.atan2(x - ax, z - az); // 0 = frente de la manga
  const fu = clamp01(0.5 + ang / (2 * Math.PI));
  const fv = clamp01((e.ymax - y) / (e.ymax - e.ymin));
  return enRect(region === 2 ? L.camiseta.manga_izq : L.camiseta.manga_der, fu, fv);
}

function uvShort(region, x, y) {
  const fu = clamp01((x - eShort.xmin) / (eShort.xmax - eShort.xmin));
  const fv = clamp01((eShort.ymax - y) / (eShort.ymax - eShort.ymin));
  return region === 0 ? enRect(L.short.frente, fu, fv) : enRect(L.short.espalda, 1 - fu, fv);
}

// ---------- Construcción de las mallas nuevas ----------
function construir(pieza) {
  const mapa = new Map();
  const P = [], N = [], U = [], C = [], I = [];
  for (let t = 0; t < nT; t++) {
    if (piezaTri[t] !== pieza) continue;
    const region = regionTri[t];
    for (let k = 0; k < 3; k++) {
      const i = idx[3 * t + k];
      const clave = i * 8 + region;
      let nuevo = mapa.get(clave);
      if (nuevo === undefined) {
        nuevo = P.length / 3;
        mapa.set(clave, nuevo);
        const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
        P.push(x, y, z);
        N.push(nor[3 * i], nor[3 * i + 1], nor[3 * i + 2]);
        if (pieza === PIEZA.CAMISETA) U.push(...uvCamiseta(region, x, y, z));
        else if (pieza === PIEZA.SHORT) U.push(...uvShort(region, x, y));
        else C.push(colores[3 * i], colores[3 * i + 1], colores[3 * i + 2]);
      }
      I.push(nuevo);
    }
  }
  return { P, N, U, C, I };
}

async function escribir(nombre, malla, conColores) {
  const d = new Document();
  const buffer = d.createBuffer();
  const p = d.createPrimitive()
    .setAttribute('POSITION', d.createAccessor().setType('VEC3').setArray(new Float32Array(malla.P)).setBuffer(buffer))
    .setAttribute('NORMAL', d.createAccessor().setType('VEC3').setArray(new Float32Array(malla.N)).setBuffer(buffer))
    .setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint32Array(malla.I)).setBuffer(buffer));
  const material = d.createMaterial(nombre).setDoubleSided(true).setRoughnessFactor(0.85).setMetallicFactor(0);
  if (conColores) {
    p.setAttribute('COLOR_0', d.createAccessor().setType('VEC3').setArray(new Float32Array(malla.C)).setBuffer(buffer));
  } else {
    p.setAttribute('TEXCOORD_0', d.createAccessor().setType('VEC2').setArray(new Float32Array(malla.U)).setBuffer(buffer));
  }
  p.setMaterial(material);
  const mesh = d.createMesh(nombre).addPrimitive(p);
  const node = d.createNode(nombre).setMesh(mesh);
  d.createScene('escena').addChild(node);
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await d.transform(reorder({ encoder: MeshoptEncoder }), quantize());
  const archivo = path.join(salida, 'modelos', `${nombre}.glb`);
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  await io.write(archivo, d);
  console.log(`${archivo}: ${(fs.statSync(archivo).size / 1e6).toFixed(2)} MB, ${malla.I.length / 3} triángulos`);
}

await escribir('camiseta_v_corta', construir(PIEZA.CAMISETA), false);
await escribir('short', construir(PIEZA.SHORT), false);
await escribir('maniqui', construir(PIEZA.CUERPO), true);

// ---------- Plantillas UV (SVG) ----------
// Las áreas de estampado se expresan en fracciones de cada pieza.
const S = 1024;
const px = (r, fx, fy, fw, fh) => {
  const [x0, y0, x1, y1] = r;
  const w = (x1 - x0) * S, h = (y1 - y0) * S;
  return { x: x0 * S + fx * w, y: y0 * S + fy * h, w: fw * w, h: fh * h };
};
const rect = (id, r, extra = '') =>
  `<rect id="${id}" x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${r.w.toFixed(1)}" height="${r.h.toFixed(1)}" ${extra}/>`;
const pieza = (id, r) => `<g id="${id}">${rect(`${id}_contorno`, px(r, 0, 0, 1, 1), 'fill="none" stroke="#94a3b8" stroke-width="2"')}</g>`;
const area = (id, r) => rect(id, r, 'fill="none" stroke="#f97316" stroke-width="2" stroke-dasharray="8 6"');

// Fracciones verticales del torso: 0 = hombro, 1 = ruedo.
const svgCamiseta = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
${pieza('frente', L.camiseta.frente)}
${pieza('espalda', L.camiseta.espalda)}
${pieza('manga_izq', L.camiseta.manga_izq)}
${pieza('manga_der', L.camiseta.manga_der)}
${pieza('cuello', L.camiseta.cuello)}
<g id="areas">
${area('escudo', px(L.camiseta.frente, 0.6, 0.2, 0.16, 0.13))}
${area('numero_frente', px(L.camiseta.frente, 0.24, 0.2, 0.16, 0.13))}
${area('sponsor_frente', px(L.camiseta.frente, 0.22, 0.4, 0.56, 0.14))}
${area('nombre_espalda', px(L.camiseta.espalda, 0.2, 0.16, 0.6, 0.08))}
${area('numero_espalda', px(L.camiseta.espalda, 0.28, 0.26, 0.44, 0.3))}
</g>
</svg>
`;
const svgShort = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
<g id="cintura">${rect('cintura_contorno', px([0.005, 0, 0.995, 0.12], 0, 0, 1, 1), 'fill="none" stroke="#94a3b8" stroke-width="2"')}</g>
<g id="delantero_der">${rect('delantero_der_contorno', px([0.005, 0.12, 0.25, 0.995], 0, 0, 1, 1), 'fill="none" stroke="#94a3b8" stroke-width="2"')}</g>
<g id="delantero_izq">${rect('delantero_izq_contorno', px([0.25, 0.12, 0.495, 0.995], 0, 0, 1, 1), 'fill="none" stroke="#94a3b8" stroke-width="2"')}</g>
<g id="trasero_izq">${rect('trasero_izq_contorno', px([0.505, 0.12, 0.75, 0.995], 0, 0, 1, 1), 'fill="none" stroke="#94a3b8" stroke-width="2"')}</g>
<g id="trasero_der">${rect('trasero_der_contorno', px([0.75, 0.12, 0.995, 0.995], 0, 0, 1, 1), 'fill="none" stroke="#94a3b8" stroke-width="2"')}</g>
<g id="areas">
${area('numero_short', px(L.short.frente, 0.12, 0.42, 0.16, 0.2))}
</g>
</svg>
`;
fs.mkdirSync(path.join(salida, 'plantillas-uv'), { recursive: true });
fs.writeFileSync(path.join(salida, 'plantillas-uv', 'camiseta_v_corta.svg'), svgCamiseta);
fs.writeFileSync(path.join(salida, 'plantillas-uv', 'short.svg'), svgShort);
console.log('Plantillas UV escritas en', path.join(salida, 'plantillas-uv'));
console.log('Torso', { torsoCx, torsoMedio, eTorso: { ...eTorso, sx: undefined, sz: undefined }, eShort: { ymin: eShort.ymin, ymax: eShort.ymax } });
