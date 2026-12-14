import * as THREE from '../vendor/three/three.module.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const PARTICLE_COUNT = 2400;
const SPARK_COUNT = 34;

function damp(a, b, lambda, dt) {
  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
  return THREE.MathUtils.lerp(a, b, 1 - Math.exp(-lambda * safeDt));
}

function readVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// PROCEDURAL 3D NOISE & WORLEY FRACTURE TOOLKIT (CPU, RUN ONCE AT LOAD)
// ============================================================================
function hash3(ix, iy, iz) {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function hash3Vec(ix, iy, iz) {
  return [
    hash3(ix, iy, iz),
    hash3(ix + 19.3, iy + 47.1, iz + 11.7),
    hash3(ix + 73.9, iy + 5.3, iz + 31.1),
  ];
}

function hash2Periodic(ix, iy, period, seedOff) {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  const n = Math.sin((px + seedOff) * 127.1 + (py + seedOff * 0.7) * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function valueNoise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * fx;
  const nx10 = n010 + (n110 - n010) * fx;
  const nx01 = n001 + (n101 - n001) * fx;
  const nx11 = n011 + (n111 - n011) * fx;

  const nxy0 = nx00 + (nx10 - nx00) * fy;
  const nxy1 = nx01 + (nx11 - nx01) * fy;
  return (nxy0 + (nxy1 - nxy0) * fz) * 2 - 1;
}

function fbm3(x, y, z, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise3(x * freq, y * freq, z * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

function ridgedFbm3(x, y, z, octaves = 3) {
  let sum = 0;
  let amp = 0.54;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(valueNoise3(x * freq, y * freq, z * freq));
    n = n * n * weight;
    weight = Math.min(1.0, Math.max(0.22, n * 1.55));
    sum += n * amp;
    freq *= 2.08;
    amp *= 0.5;
  }
  return sum;
}

function worley3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let f1 = 99.0;
  let f2 = 99.0;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx;
        const cy = iy + dy;
        const cz = iz + dz;
        const [rx, ry, rz] = hash3Vec(cx, cy, cz);
        const px = cx + 0.16 + rx * 0.68 - x;
        const py = cy + 0.16 + ry * 0.68 - y;
        const pz = cz + 0.16 + rz * 0.68 - z;
        const d2 = px * px + py * py + pz * pz;
        if (d2 < f1) {
          f2 = f1;
          f1 = d2;
        } else if (d2 < f2) {
          f2 = d2;
        }
      }
    }
  }
  return { f1: Math.sqrt(f1), f2: Math.sqrt(f2) };
}

function periodicNoise2(u, v, period, seedOff) {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const a = hash2Periodic(ix, iy, period, seedOff);
  const b = hash2Periodic(ix + 1, iy, period, seedOff);
  const c = hash2Periodic(ix, iy + 1, period, seedOff);
  const d = hash2Periodic(ix + 1, iy + 1, period, seedOff);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

// ============================================================================
// PRE-BAKED SEAMLESS PROCEDURAL METEORITE TEXTURES (512x512, MIPMAPPED)
// Pitted basalt micro-craters, rocky grain, hairline fissures & iron glints
// ============================================================================
function createProceduralRockTextures(texSize = 512) {
  const N = texSize;
  const height = new Float32Array(N * N);
  const detailBytes = new Uint8Array(N * N * 4); // R: rock grain, G: pit AO, B: hairline cracks, A: mineral glints
  const normalBytes = new Uint8Array(N * N * 4);

  const rand = mulberry32(51409);

  // 76 seamless toroidal craters & impact pockmarks across 3 scales
  const pits = [];
  for (let i = 0; i < 76; i++) {
    const tier = i < 12 ? 0 : i < 36 ? 1 : 2;
    pits.push({
      u: rand(),
      v: rand(),
      r: tier === 0 ? 0.052 + rand() * 0.042 : tier === 1 ? 0.022 + rand() * 0.024 : 0.008 + rand() * 0.012,
      depth: tier === 0 ? 0.56 + rand() * 0.2 : tier === 1 ? 0.36 + rand() * 0.16 : 0.22 + rand() * 0.12,
      rim: tier === 0 ? 0.19 + rand() * 0.07 : tier === 1 ? 0.11 + rand() * 0.05 : 0.05 + rand() * 0.03,
    });
  }

  // 160 crisp metallic nickel-iron & silicate mineral specks
  const specks = [];
  for (let i = 0; i < 160; i++) {
    specks.push({
      u: rand(),
      v: rand(),
      r: 0.0020 + rand() * 0.0036,
      bright: 0.65 + rand() * 0.35,
    });
  }

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;

      // Multi-octave stone grain (frequencies 6, 12, 24, 48, 96)
      const n1 = periodicNoise2(u, v, 6, 1.7);
      const n2 = periodicNoise2(u, v, 12, 9.3);
      const n3 = periodicNoise2(u, v, 24, 21.1);
      const n4 = periodicNoise2(u, v, 48, 43.8);
      const n5 = periodicNoise2(u, v, 96, 71.2);
      const strata = n1 * 0.34 + n2 * 0.25 + n3 * 0.19 + n4 * 0.13 + n5 * 0.09;

      // Thin, crisp intersecting hairline fracture veins (great for basalt cracks & glowing ember seams)
      const warpU = u + (n2 - 0.5) * 0.05;
      const warpV = v + (n1 - 0.5) * 0.05;
      const r1 = 1.0 - Math.abs(periodicNoise2(warpU, warpV, 5, 57.4) * 2 - 1);
      const r2 = 1.0 - Math.abs(periodicNoise2(warpU, warpV, 10, 82.9) * 2 - 1);
      const r3 = 1.0 - Math.abs(periodicNoise2(u, v, 20, 33.1) * 2 - 1);
      const majorCrack = smoothstep(0.90, 0.985, r1);
      const minorCrack = smoothstep(0.89, 0.975, r2 * 0.68 + r3 * 0.32);
      const fissure = Math.min(1.0, majorCrack * 0.96 + minorCrack * 0.66);

      // Tiny basaltic pores
      const poreMask = smoothstep(0.77, 0.93, n4 * 0.55 + n5 * 0.45);

      let h = strata - poreMask * 0.13;
      let pitAO = 1.0 - poreMask * 0.24;

      for (let k = 0; k < pits.length; k++) {
        const pt = pits[k];
        let du = Math.abs(u - pt.u);
        let dv = Math.abs(v - pt.v);
        if (du > 0.5) du = 1.0 - du;
        if (dv > 0.5) dv = 1.0 - dv;
        if (du > pt.r * 1.48 || dv > pt.r * 1.48) continue;
        const d = Math.hypot(du, dv) / pt.r;
        if (d < 1.46) {
          if (d < 1.0) {
            const bowl = Math.pow(1.0 - d * d, 1.25);
            const flatFloor = 0.78 + 0.22 * smoothstep(0.0, 0.44, d);
            h -= pt.depth * bowl * flatFloor;
            pitAO *= 1.0 - 0.74 * bowl;
          }
          const lip = Math.exp(-Math.pow((d - 1.03) / 0.18, 2));
          h += pt.rim * lip;
        }
      }

      h -= fissure * 0.36;
      pitAO *= 1.0 - fissure * 0.65;

      let speck = 0.0;
      for (let k = 0; k < specks.length; k++) {
        const sp = specks[k];
        let du = Math.abs(u - sp.u);
        let dv = Math.abs(v - sp.v);
        if (du > 0.5) du = 1.0 - du;
        if (dv > 0.5) dv = 1.0 - dv;
        if (du > sp.r || dv > sp.r) continue;
        const d = Math.hypot(du, dv) / sp.r;
        if (d < 1.0) {
          const val = smoothstep(1.0, 0.14, d) * sp.bright;
          if (val > speck) speck = val;
        }
      }

      const idx = y * N + x;
      height[idx] = h;

      const o = idx * 4;
      detailBytes[o] = Math.round(Math.max(0, Math.min(1, strata)) * 255);
      detailBytes[o + 1] = Math.round(Math.max(0, Math.min(1, pitAO)) * 255);
      detailBytes[o + 2] = Math.round(Math.max(0, Math.min(1, fissure)) * 255);
      detailBytes[o + 3] = Math.round(Math.max(0, Math.min(1, speck * (0.4 + 0.6 * pitAO))) * 255);
    }
  }

  // Bake crisp Sobel tangent-space normal map from seamless 512x512 heightfield
  const strength = 6.4;
  for (let y = 0; y < N; y++) {
    const ym = (y - 1 + N) % N;
    const yp = (y + 1) % N;
    for (let x = 0; x < N; x++) {
      const xm = (x - 1 + N) % N;
      const xp = (x + 1) % N;

      const tl = height[ym * N + xm];
      const tc = height[ym * N + x];
      const tr = height[ym * N + xp];
      const ml = height[y * N + xm];
      const mr = height[y * N + xp];
      const bl = height[yp * N + xm];
      const bc = height[yp * N + x];
      const br = height[yp * N + xp];

      const dhdx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * 0.25 * strength;
      const dhdy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * 0.25 * strength;

      let nx = -dhdx;
      let ny = -dhdy;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const o = (y * N + x) * 4;
      normalBytes[o] = Math.round((nx * 0.5 + 0.5) * 255);
      normalBytes[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalBytes[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalBytes[o + 3] = 255;
    }
  }

  const detailTex = new THREE.DataTexture(detailBytes, N, N, THREE.RGBAFormat);
  detailTex.wrapS = THREE.RepeatWrapping;
  detailTex.wrapT = THREE.RepeatWrapping;
  detailTex.generateMipmaps = true;
  detailTex.minFilter = THREE.LinearMipmapLinearFilter;
  detailTex.magFilter = THREE.LinearFilter;
  detailTex.needsUpdate = true;

  const normalTex = new THREE.DataTexture(normalBytes, N, N, THREE.RGBAFormat);
  normalTex.wrapS = THREE.RepeatWrapping;
  normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.generateMipmaps = true;
  normalTex.minFilter = THREE.LinearMipmapLinearFilter;
  normalTex.magFilter = THREE.LinearFilter;
  normalTex.needsUpdate = true;

  return { detailTex, normalTex };
}

// ============================================================================
// WELDED ICOSAHEDRON + SOLID METEORITE / ASTEROID SCULPTOR
// Heavy solid basalt/iron silhouettes: broad irregular lobes, clean flat-ish
// broken cleavage faces, well-spaced deep impact craters & hairline seams.
// ============================================================================
function buildWeldedIcosahedron(detail) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  const pos = raw.attributes.position;
  const vertMap = new Map();
  const uniquePositions = [];
  const indices = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let idx = vertMap.get(key);
    if (idx === undefined) {
      idx = uniquePositions.length / 3;
      vertMap.set(key, idx);
      uniquePositions.push(x, y, z);
    }
    indices.push(idx);
  }
  raw.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(uniquePositions, 3));
  geo.setIndex(indices);
  return geo;
}

function createMeteoriteGeometry(seed, config) {
  const {
    detail = 13,
    axes = [1.28, 0.80, 0.94],
    craterCount = 8,
    cleavageCount = 6,
    lobePinch = 0.12,
    roughAmp = 0.14,
  } = config;

  const rand = mulberry32(seed);
  const geo = buildWeldedIcosahedron(detail);
  const posAttr = geo.attributes.position;
  const vertCount = posAttr.count;
  const rockData = new Float32Array(vertCount * 3); // x: cavity AO, y: ridge exposure, z: hairline 3D crack mask

  const offX = (rand() - 0.5) * 32;
  const offY = (rand() - 0.5) * 32;
  const offZ = (rand() - 0.5) * 32;

  // 3 broad asymmetric boulder lobes (lumpy asteroid massing, never spiky)
  const lobes = [];
  for (let l = 0; l < 3; l++) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    lobes.push({
      dx: s * Math.cos(phi),
      dy: u,
      dz: s * Math.sin(phi),
      amp: (l === 0 ? 0.18 : 0.12) + rand() * 0.06,
      sharp: 1.8 + rand() * 0.9,
    });
  }

  // Well-spaced deep impact craters (enforced angular spacing so bowls stay clean & recognizable)
  const craters = [];
  for (let attempt = 0; attempt < 90 && craters.length < craterCount; attempt++) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const dx = s * Math.cos(phi);
    const dy = u;
    const dz = s * Math.sin(phi);

    const isMajor = craters.length < 3;
    const radius = isMajor ? 0.34 + rand() * 0.14 : 0.16 + rand() * 0.12;
    let tooClose = false;
    for (let k = 0; k < craters.length; k++) {
      const other = craters[k];
      const chord = Math.hypot(dx - other.dx, dy - other.dy, dz - other.dz);
      if (chord < (radius + other.radius) * 0.78) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const depth = isMajor ? 0.22 + rand() * 0.07 : 0.11 + rand() * 0.06;
    const rim = depth * (0.36 + rand() * 0.14);
    craters.push({ dx, dy, dz, radius, depth, rim });
  }

  // Clean angular cleavage planes (broken stone faces meeting at sharp fractured ridges)
  const planes = [];
  for (let p = 0; p < cleavageCount; p++) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    planes.push({
      nx: s * Math.cos(phi),
      ny: u,
      nz: s * Math.sin(phi),
      cut: 0.64 + rand() * 0.18,
      strength: 0.56 + rand() * 0.28,
    });
  }

  for (let i = 0; i < vertCount; i++) {
    const nx = posAttr.getX(i);
    const ny = posAttr.getY(i);
    const nz = posAttr.getZ(i);

    const sx = nx * 1.15 + offX;
    const sy = ny * 1.15 + offY;
    const sz = nz * 1.15 + offZ;

    // Low-to-mid frequency boulder deformation (keeps silhouette solid & heavy, zero spiky coral look)
    const broad = fbm3(sx * 0.68, sy * 0.68, sz * 0.68, 3);
    const ridge = ridgedFbm3(sx * 1.18 + 4.1, sy * 1.18 - 2.3, sz * 1.18 + 7.4, 2);
    const fine = fbm3(sx * 2.6 - 6.2, sy * 2.6 + 5.1, sz * 2.6 - 3.7, 2);

    const cell = worley3(sx * 1.55 + 11.2, sy * 1.55 - 8.4, sz * 1.55 + 3.9);
    const seamWidth = cell.f2 - cell.f1;
    // Crisp hairline Voronoi fracture cracks
    const crackSeam = 1.0 - smoothstep(0.012, 0.095, seamWidth);
    // Subtle meteorite thumbprint hollows (regmaglypts)
    const regmaglypt = smoothstep(0.14, 0.78, cell.f1);

    let r = 1.0;
    r += broad * (roughAmp * 1.45);
    r += (ridge - 0.46) * (roughAmp * 0.62);
    r += (regmaglypt - 0.5) * (roughAmp * 0.42);
    r += fine * (roughAmp * 0.16);
    r -= crackSeam * (roughAmp * 0.24);

    // Broad organic asteroid lobes
    for (let l = 0; l < lobes.length; l++) {
      const lb = lobes[l];
      const align = Math.max(0, nx * lb.dx + ny * lb.dy + nz * lb.dz);
      r += Math.pow(align, lb.sharp) * lb.amp;
    }

    const waist = Math.exp(-nx * nx * 3.8);
    r *= 1.0 - lobePinch * waist;
    r *= 1.0 + 0.09 * nx * ny - 0.07 * nz * nx + 0.05 * ny * nz;

    // Flat-ish broken rock cleavage planes with sharp stone edge ridges
    let cleavageRidge = 0;
    for (let p = 0; p < planes.length; p++) {
      const pl = planes[p];
      const proj = nx * pl.nx + ny * pl.ny + nz * pl.nz;
      const excess = proj - (pl.cut + fine * 0.025);
      if (excess > 0) {
        const flatten = (excess * excess) / (excess + 0.065);
        r -= flatten * pl.strength;
        cleavageRidge = Math.max(
          cleavageRidge,
          smoothstep(0.0, 0.06, excess) * (1.0 - smoothstep(0.06, 0.20, excess))
        );
      }
    }

    let cavityAO = 1.0 - crackSeam * 0.42;
    let ridgeFactor =
      Math.max(0, (ridge - 0.42) * 1.15) + cleavageRidge * 0.72;

    // Clean, deep concave impact craters with steep interior shadow bowls & worn rims
    for (let c = 0; c < craters.length; c++) {
      const cr = craters[c];
      const chord = Math.hypot(nx - cr.dx, ny - cr.dy, nz - cr.dz);
      const rMod = cr.radius * (1.0 + fine * 0.11);
      const u = chord / rMod;

      if (u < 1.48) {
        if (u < 1.0) {
          const bowlShape = Math.pow(1.0 - u * u, 1.32);
          const flatFloor = 0.76 + 0.24 * smoothstep(0.0, 0.45, u);
          r -= cr.depth * bowlShape * flatFloor;
          cavityAO *= 1.0 - 0.80 * bowlShape;
        }
        const rimGauss = Math.exp(-Math.pow((u - 1.02) / 0.19, 2));
        r += cr.rim * rimGauss * (0.86 + 0.24 * ridge);
        ridgeFactor += rimGauss * 0.85;
      }
    }

    cavityAO *= 0.74 + 0.26 * regmaglypt;
    cavityAO = Math.max(0.14, Math.min(1.0, cavityAO));
    ridgeFactor = Math.max(0.0, Math.min(1.0, ridgeFactor));

    posAttr.setXYZ(i, nx * r * axes[0], ny * r * axes[1], nz * r * axes[2]);
    rockData[i * 3] = cavityAO;
    rockData[i * 3 + 1] = ridgeFactor;
    rockData[i * 3 + 2] = Math.max(0.0, Math.min(1.0, crackSeam));
  }

  geo.setAttribute('aRockData', new THREE.BufferAttribute(rockData, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// ============================================================================
// PROCEDURAL METEORITE PBR MATERIAL
// Dark basalt/iron-nickel stone, deep crevice AO, subtle mineral glints,
// real PCFShadowMap self-shadowing & focused ember cracks on burning flank
// ============================================================================
function createMeteoriteMaterial(uniforms) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.91,
    metalness: 0.15,
    clearcoat: 0.0,
    envMapIntensity: 0.24,
  });

  mat.customProgramCacheKey = () => 'xb-meteorite-triplanar-pbr-v5';

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aRockData;
        attribute vec3 aInstTint;
        attribute float aRoughVar;
        attribute vec3 aFireSpec;
        attribute vec3 aSeedOffset;
        varying vec3 vRockPos;
        varying vec3 vRockLocalNorm;
        varying vec3 vRockData;
        varying vec3 vRockTint;
        varying float vRoughVar;
        varying vec3 vFireSpec;
        varying vec3 vRockWorldNormal;
        varying vec3 vObjAxisX;
        varying vec3 vObjAxisY;
        varying vec3 vObjAxisZ;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        vRockLocalNorm = normalize( objectNormal );
        mat3 xb_instM = mat3( 1.0 );
        #ifdef USE_INSTANCING
          xb_instM = mat3( instanceMatrix );
        #endif
        vRockWorldNormal = normalize( mat3( modelMatrix ) * ( xb_instM * objectNormal ) );
        mat3 xb_viewObj = normalMatrix * xb_instM;
        vObjAxisX = normalize( xb_viewObj * vec3( 1.0, 0.0, 0.0 ) );
        vObjAxisY = normalize( xb_viewObj * vec3( 0.0, 1.0, 0.0 ) );
        vObjAxisZ = normalize( xb_viewObj * vec3( 0.0, 0.0, 1.0 ) );`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRockPos = position + aSeedOffset;
        vRockData = aRockData;
        vRockTint = aInstTint;
        vRoughVar = aRoughVar;
        vFireSpec = aFireSpec;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uRockDetailTex;
        uniform sampler2D uRockNormalTex;
        uniform vec3 uRockDark;
        uniform vec3 uRockMid;
        uniform vec3 uRockLight;
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        uniform vec3 uSunDir;
        uniform float uIsLight;
        uniform float uReduced;
        uniform float uPageScroll;
        uniform float uTime;
        uniform float uZonePulse;
        varying vec3 vRockPos;
        varying vec3 vRockLocalNorm;
        varying vec3 vRockData;
        varying vec3 vRockTint;
        varying float vRoughVar;
        varying vec3 vFireSpec;
        varying vec3 vRockWorldNormal;
        varying vec3 vObjAxisX;
        varying vec3 vObjAxisY;
        varying vec3 vObjAxisZ;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 xb_ln = normalize( vRockLocalNorm );
        vec3 xb_tw = pow( abs( xb_ln ), vec3( 4.0 ) );
        xb_tw /= max( xb_tw.x + xb_tw.y + xb_tw.z, 1e-4 );

        // 512px mipmapped triplanar rock texture lookup
        float xb_uvScale = 0.80;
        vec2 xb_uvX = vRockPos.zy * xb_uvScale;
        vec2 xb_uvY = vRockPos.xz * xb_uvScale;
        vec2 xb_uvZ = vRockPos.xy * xb_uvScale;

        vec4 xb_det = texture2D( uRockDetailTex, xb_uvX ) * xb_tw.x
                    + texture2D( uRockDetailTex, xb_uvY ) * xb_tw.y
                    + texture2D( uRockDetailTex, xb_uvZ ) * xb_tw.z;

        float xb_strata = xb_det.r;
        float xb_pitAO = xb_det.g;
        float xb_fissure = xb_det.b;
        float xb_speck = smoothstep( 0.22, 0.64, xb_det.a );

        // Dark basalt & iron-nickel stone albedo with crisp weathered edges
        vec3 xb_base = mix( uRockDark, uRockMid, smoothstep( 0.18, 0.80, xb_strata ) );
        xb_base = mix( xb_base, uRockLight, vRockData.y * 0.44 + smoothstep( 0.62, 0.92, xb_strata ) * 0.22 );
        xb_base *= vRockTint;

        // Deep crater & crevice ambient occlusion + analytical sun-grazing bowl shadow
        float xb_ao = vRockData.x * mix( 0.40, 1.0, xb_pitAO );
        float xb_sunDot = dot( normalize( vRockWorldNormal ), normalize( uSunDir ) );
        float xb_cavityShadow = mix( 0.58, 1.0, smoothstep( -0.30, 0.55, xb_sunDot ) );
        xb_base *= mix( 0.16, 1.16, xb_ao * mix( xb_cavityShadow, 1.0, xb_ao ) );

        // Dark hairline stone fractures
        float xb_crackNet = clamp( vRockData.z * 0.82 + xb_fissure * 0.78, 0.0, 1.0 );
        xb_base *= 1.0 - xb_crackNet * 0.45;

        // Focused charred pocket strictly on the hot upper shoulder (75%+ rock remains natural stone)
        vec3 xb_hotDir = normalize( vec3( vFireSpec.y > 0.5 ? 0.24 : -0.24, 0.88, 0.40 ) );
        float xb_hotFace = dot( normalize( vRockWorldNormal ), xb_hotDir );
        float xb_charMask = smoothstep( 0.44, 0.92, xb_hotFace ) * vFireSpec.x;
        xb_base *= mix( 1.0, 0.36, xb_charMask * 0.82 );

        // Crisp subtle mineral glints (nickel-iron & quartz flecks)
        vec3 xb_mineral = mix( vec3( 0.82, 0.87, 0.94 ), vec3( 0.94, 0.88, 0.78 ), xb_strata );
        xb_base = mix( xb_base, xb_mineral, xb_speck * mix( 0.58, 0.42, uIsLight ) * ( 1.0 - xb_charMask * 0.75 ) );

        diffuseColor.rgb = xb_base;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float xb_rockRough = mix( 0.96, 0.72, vRockData.y * 0.54 + xb_strata * 0.46 ) + vRoughVar;
        xb_rockRough = mix( xb_rockRough, 0.16, xb_speck * 0.90 );
        roughnessFactor = clamp( xb_rockRough, 0.16, 0.98 );`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float xb_rockMetal = mix( 0.06, 0.28, vRockData.y * 0.52 + xb_strata * 0.48 ) - vRoughVar * 0.55;
        xb_rockMetal = mix( xb_rockMetal, 0.88, xb_speck * 0.92 );
        metalnessFactor = clamp( xb_rockMetal, 0.04, 0.90 );`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Mipmapped triplanar normal perturbation (deep craters, basalt grit & fractured faces)
        vec2 xb_nX = texture2D( uRockNormalTex, xb_uvX ).xy * 2.0 - 1.0;
        vec2 xb_nY = texture2D( uRockNormalTex, xb_uvY ).xy * 2.0 - 1.0;
        vec2 xb_nZ = texture2D( uRockNormalTex, xb_uvZ ).xy * 2.0 - 1.0;

        vec3 xb_pertObj = vec3( 0.0, xb_nX.y, xb_nX.x ) * xb_tw.x
                        + vec3( xb_nY.x, 0.0, xb_nY.y ) * xb_tw.y
                        + vec3( xb_nZ.x, xb_nZ.y, 0.0 ) * xb_tw.z;

        vec3 xb_pertView = vObjAxisX * xb_pertObj.x
                         + vObjAxisY * xb_pertObj.y
                         + vObjAxisZ * xb_pertObj.z;
        normal = normalize( normal + xb_pertView * 0.80 );`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 xb_viewDir = normalize( vViewPosition );
        float xb_ndotv = max( dot( normalize( normal ), xb_viewDir ), 0.0 );
        float xb_fresnel = pow( 1.0 - xb_ndotv, 3.6 );

        // Soft rim separation so dark rocks read crisply against deep backgrounds
        float xb_rimMask = xb_fresnel * mix( 0.24, 1.0, vRockData.x ) * ( 0.72 + 0.36 * vRockData.y );
        vec3 xb_rimEmit = uRimColor * xb_rimMask * ( uRimStrength + uZonePulse * 0.12 );

        // Focused glowing ember cracks & subtle hot pocket on the 2 burning hero rocks
        vec3 xb_hotEmit = vec3( 0.0 );
        if ( vFireSpec.x > 0.01 ) {
          // Razor-sharp glowing ember fissures crawling out from the burning shoulder
          float xb_veinReach = smoothstep( 0.20, 0.88, xb_hotFace );
          float xb_veinSharp = smoothstep( 0.50, 0.90, xb_crackNet ) * xb_veinReach;

          // Tight recessed glowing ember pockets inside pits & deep crevices under the flame base
          float xb_coalSeat = pow( smoothstep( 0.68, 0.98, xb_hotFace ), 2.6 )
                            * smoothstep( 0.18, 0.85, 1.0 - xb_pitAO + xb_crackNet * 0.65 ) * 0.62;

          // Irregular organic wood-coal breathing flicker (steady gentle glow under reduced motion)
          float xb_flk = 0.84;
          if ( uReduced < 0.5 ) {
            float xb_sd = vFireSpec.z * 19.7;
            xb_flk = 0.78
                   + 0.12 * sin( uTime * 3.4 + xb_sd + xb_strata * 5.0 )
                   + 0.07 * sin( uTime * 8.1 + xb_sd * 1.7 + xb_crackNet * 6.0 )
                   + 0.05 * sin( uTime * 14.7 + xb_sd * 2.9 );
          }

          float xb_heat = clamp( xb_veinSharp * 1.15 + xb_coalSeat * 0.85, 0.0, 1.25 );
          float xb_hotCore = smoothstep( 0.62, 1.10, xb_heat );

          // Red-orange wood embers vs Blue-white hottest core embers
          vec3 xb_redCol = mix( vec3( 0.62, 0.06, 0.01 ), vec3( 1.24, 0.28, 0.02 ), smoothstep( 0.06, 0.52, xb_heat ) );
          xb_redCol = mix( xb_redCol, vec3( 1.65, 1.08, 0.44 ), xb_hotCore );

          vec3 xb_blueCol = mix( vec3( 0.04, 0.22, 0.92 ), vec3( 0.14, 0.68, 1.28 ), smoothstep( 0.06, 0.52, xb_heat ) );
          xb_blueCol = mix( xb_blueCol, vec3( 1.18, 1.48, 1.76 ), xb_hotCore );

          vec3 xb_emberCol = vFireSpec.y < 0.5 ? xb_redCol : xb_blueCol;
          float xb_scrollDim = 1.0 - uPageScroll * 0.60;
          float xb_themeDim = mix( 0.84, 0.46, uIsLight );
          float xb_reducedDim = mix( 1.0, 0.76, uReduced );
          xb_hotEmit = xb_emberCol * xb_heat * vFireSpec.x * xb_flk * xb_themeDim * xb_scrollDim * xb_reducedDim;
        }

        totalEmissiveRadiance += xb_rimEmit + xb_hotEmit;`
      );
  };

  return mat;
}

// ============================================================================
// PROCEDURAL WOOD-LIKE LICKING FLAME PLUMES (1 InstancedMesh Draw Call)
// Realistic soft licking flames rising from the hot upper rim, flickering
// irregularly with domain-warped fBM & fading cleanly into thin wisps
// ============================================================================
function createFlamePlumesMesh(flameUniforms, plumeDefs) {
  const geo = new THREE.PlaneGeometry(1.0, 1.0, 8, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i) + 0.5; // base anchored at y=0, tip at y=1
    const z = -(x * x) * 0.24 * (1.0 - y * 0.5);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  const count = plumeDefs.length;
  const params = new Float32Array(count * 4); // x: fireType (0=red,1=blue), y: seed, z: speed, w: opacityScale
  for (let i = 0; i < count; i++) {
    const p = plumeDefs[i];
    params[i * 4] = p.fireType;
    params[i * 4 + 1] = p.seed;
    params[i * 4 + 2] = p.speed;
    params[i * 4 + 3] = p.opacity;
  }
  geo.setAttribute('aFlameParams', new THREE.InstancedBufferAttribute(params, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: flameUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: `
      attribute vec4 aFlameParams;
      uniform float uTime;
      uniform float uReduced;

      varying vec2 vUv;
      varying float vFireType;
      varying float vSeed;
      varying float vSpeed;
      varying float vOpacityScale;

      void main() {
        vUv = uv;
        vFireType = aFlameParams.x;
        vSeed = aFlameParams.y;
        vSpeed = aFlameParams.z;
        vOpacityScale = aFlameParams.w;

        vec3 p = position;
        if ( uReduced < 0.5 ) {
          float t = uTime * vSpeed;
          float sd = vSeed * 19.3;
          // Lively organic rising sway & irregular breathing height
          float sway = ( sin( t * 2.6 + sd - uv.y * 4.6 ) * 0.14
                       + sin( t * 5.9 + sd * 1.7 - uv.y * 8.2 ) * 0.06 )
                       * pow( uv.y, 1.38 );
          float breath = 0.94 + 0.09 * sin( t * 3.8 + sd * 2.3 ) + 0.06 * sin( t * 8.7 + sd );
          p.x += sway;
          p.y *= breath;
        }

        vec4 worldPos = vec4( p, 1.0 );
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uReduced;
      uniform float uIsLight;
      uniform float uFlameOpacity;
      uniform float uPageScroll;

      varying vec2 vUv;
      varying float vFireType;
      varying float vSeed;
      varying float vSpeed;
      varying float vOpacityScale;

      float hash21( vec2 p ) {
        p = fract( p * vec2( 127.1, 311.7 ) );
        p += dot( p, p + 34.53 );
        return fract( p.x * p.y );
      }

      float vnoise( vec2 p ) {
        vec2 i = floor( p );
        vec2 f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        return mix(
          mix( hash21( i ), hash21( i + vec2( 1.0, 0.0 ) ), f.x ),
          mix( hash21( i + vec2( 0.0, 1.0 ) ), hash21( i + vec2( 1.0, 1.0 ) ), f.x ),
          f.y
        );
      }

      float fbm( vec2 p ) {
        float s = 0.0;
        float a = 0.54;
        for ( int i = 0; i < 3; i++ ) {
          s += a * vnoise( p );
          p = p * 2.05 + vec2( 11.7, 7.3 );
          a *= 0.5;
        }
        return s;
      }

      void main() {
        if ( uReduced > 0.5 ) discard;

        float t = uTime * vSpeed;
        float sd = vSeed * 37.3;

        // Irregular wood-burning height & flicker cadence
        float flk = 0.84
                  + 0.12 * sin( t * 3.1 + sd )
                  + 0.08 * sin( t * 7.3 + sd * 1.9 )
                  + 0.05 * sin( t * 13.7 + sd * 3.1 );

        float y = vUv.y;
        float x = ( vUv.x - 0.5 ) * 2.0;

        // Rising S-curve domain warp & fine curl turbulence (natural wood-fire tongues & wisps)
        vec2 p1 = vec2( x * 1.65 + sd * 0.17, y * 2.25 - t * 1.55 );
        float n1 = fbm( p1 );
        float n2 = fbm( vec2( x * 3.1 + n1 * 1.45 + sd * 0.31, y * 4.1 - t * 2.65 ) );

        // Smooth cohesive S-bend drift as warm air lifts & curls the flame tips
        float sBend = sin( y * 3.4 - t * 2.2 + sd ) * 0.24 * pow( y, 1.15 );
        float warpX = sBend + ( n1 - 0.5 ) * ( 0.36 + 0.98 * pow( y, 0.82 ) )
                            + ( n2 - 0.5 ) * ( 0.22 + 0.62 * y );
        float effY = y / max( 0.70, flk );

        // Broad, hugging campfire base that organically breaks into 2-3 soft dancing tongues
        float baseWidth = mix( 0.84, 0.12, pow( clamp( effY, 0.0, 1.0 ), 0.88 ) );
        float tongueSplit = ( n2 - 0.48 ) * ( 0.38 * smoothstep( 0.14, 0.75, y ) );
        float dist = abs( x + warpX * 0.68 ) / max( baseWidth + tongueSplit, 0.06 );

        // Very soft base fade (melts seamlessly onto charred cracks — zero sharp white dots)
        float baseIn = smoothstep( 0.0, 0.22, y );
        float topFade = 1.0 - smoothstep( 0.18, 0.98, effY + ( 0.54 - n2 ) * 0.56 );
        float shape = smoothstep( 1.16, 0.08, dist + ( 0.50 - n1 ) * 0.48 );

        // Clean margin so quad edges can never show
        float quadEdge = smoothstep( 0.0, 0.14, vUv.x ) * smoothstep( 1.0, 0.86, vUv.x )
                       * smoothstep( 1.0, 0.84, vUv.y );

        float density = baseIn * topFade * shape * quadEdge;
        if ( density < 0.012 ) discard;

        // Soft warm inner heart (never harsh chalky white dots; glows subtly like wood embers)
        float coreShape = smoothstep( 0.68, 0.04, dist ) * smoothstep( 0.62, 0.08, effY ) * smoothstep( 0.06, 0.28, y );
        float heat = clamp( density * 0.82 + coreShape * ( 0.36 + 0.28 * n2 ), 0.0, 1.0 );

        // Wood-burning Red-Orange palette (translucent crimson wisps -> rich flame orange -> soft warm gold core)
        vec3 redDark = mix( vec3( 0.46, 0.05, 0.01 ), vec3( 0.98, 0.24, 0.02 ), smoothstep( 0.05, 0.44, heat ) );
        redDark = mix( redDark, vec3( 1.24, 0.62, 0.12 ), smoothstep( 0.42, 0.78, heat ) );
        redDark = mix( redDark, vec3( 1.48, 1.22, 0.70 ), smoothstep( 0.78, 1.00, heat ) );

        // Blue fire palette (deep sapphire wisps -> rich cobalt -> electric cyan -> soft blue-white core)
        vec3 blueDark = mix( vec3( 0.04, 0.16, 0.64 ), vec3( 0.09, 0.46, 1.14 ), smoothstep( 0.05, 0.44, heat ) );
        blueDark = mix( blueDark, vec3( 0.28, 0.84, 1.32 ), smoothstep( 0.42, 0.78, heat ) );
        blueDark = mix( blueDark, vec3( 1.08, 1.38, 1.58 ), smoothstep( 0.78, 1.00, heat ) );

        // Light-theme restrained palettes (delicate translucent amber-crimson & sapphire wisps)
        vec3 redLight = mix( vec3( 0.48, 0.08, 0.02 ), vec3( 0.88, 0.26, 0.04 ), smoothstep( 0.08, 0.56, heat ) );
        redLight = mix( redLight, vec3( 1.02, 0.58, 0.12 ), smoothstep( 0.56, 0.96, heat ) );

        vec3 blueLight = mix( vec3( 0.05, 0.18, 0.58 ), vec3( 0.08, 0.44, 0.92 ), smoothstep( 0.08, 0.56, heat ) );
        blueLight = mix( blueLight, vec3( 0.22, 0.72, 1.00 ), smoothstep( 0.56, 0.96, heat ) );

        vec3 col = vFireType < 0.5
          ? mix( redDark, redLight, uIsLight )
          : mix( blueDark, blueLight, uIsLight );

        float scrollFade = 1.0 - smoothstep( 0.0, 0.82, uPageScroll ) * 0.80;
        float alpha = pow( clamp( density, 0.0, 1.0 ), 1.05 ) * vOpacityScale * uFlameOpacity * scrollFade;
        alpha = clamp( alpha, 0.0, mix( 0.80, 0.44, uIsLight ) );
        if ( alpha < 0.008 ) discard;

        gl_FragColor = vec4( col, alpha );
      }
    `,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

// ============================================================================
// OCCASIONAL TINY DRIFTING SPARKS / EMBERS (1 GPU Points Draw Call)
// ============================================================================
function createSparksCloud(sparkUniforms) {
  const rand = mulberry32(99173);
  const positions = new Float32Array(SPARK_COUNT * 3);
  const slots = new Float32Array(SPARK_COUNT);
  const fireTypes = new Float32Array(SPARK_COUNT);
  const phases = new Float32Array(SPARK_COUNT);
  const drifts = new Float32Array(SPARK_COUNT * 3); // x: speed, y: swayAmp, z: maxRise

  for (let i = 0; i < SPARK_COUNT; i++) {
    // 17 sparks for right red hero rock (slot 0), 17 sparks for left blue hero rock (slot 1)
    const slot = i < 17 ? 0 : 1;
    const isBlue = slot === 1 ? 1.0 : 0.0;
    slots[i] = slot;
    fireTypes[i] = isBlue;
    phases[i] = rand();

    const sideBias = isBlue > 0.5 ? 0.24 : -0.24;
    positions[i * 3] = sideBias + (rand() - 0.5) * 0.58;
    positions[i * 3 + 1] = 0.72 + rand() * 0.34;
    positions[i * 3 + 2] = 0.20 + (rand() - 0.5) * 0.36;

    drifts[i * 3] = 0.20 + rand() * 0.18;
    drifts[i * 3 + 1] = 0.18 + rand() * 0.28;
    drifts[i * 3 + 2] = 1.25 + rand() * 1.15;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSlot', new THREE.BufferAttribute(slots, 1));
  geo.setAttribute('aFireType', new THREE.BufferAttribute(fireTypes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aDrift', new THREE.BufferAttribute(drifts, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: sparkUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      attribute float aSlot;
      attribute float aFireType;
      attribute float aPhase;
      attribute vec3 aDrift;

      uniform vec3 uBurnPos0;
      uniform vec3 uBurnPos1;
      uniform vec2 uBurnScale;
      uniform float uTime;
      uniform float uReduced;
      uniform float uIsLight;
      uniform float uPageScroll;
      uniform float uPixelRatio;

      varying float vFireType;
      varying float vAlpha;
      varying float vAge;

      void main() {
        vFireType = aFireType;

        if ( uReduced > 0.5 ) {
          gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
          gl_PointSize = 0.0;
          vAlpha = 0.0;
          vAge = 1.0;
          return;
        }

        // Sporadic duty cycle (~46% active) so only a handful of tiny sparks drift at any moment
        float cycle = fract( uTime * aDrift.x + aPhase );
        if ( cycle > 0.46 ) {
          gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
          gl_PointSize = 0.0;
          vAlpha = 0.0;
          vAge = 1.0;
          return;
        }

        float age = cycle / 0.46;
        vAge = age;

        vec3 origin = aSlot < 0.5 ? uBurnPos0 : uBurnPos1;
        float sc = aSlot < 0.5 ? uBurnScale.x : uBurnScale.y;

        float rise = pow( age, 0.84 ) * aDrift.z * sc;
        float curlX = sin( age * 6.2 + aPhase * 29.0 ) * aDrift.y * sc * age;
        float curlZ = cos( age * 5.0 + aPhase * 17.0 ) * aDrift.y * 0.5 * sc * age;

        vec3 p = origin + position * sc + vec3( curlX, rise, curlZ );
        vec4 mvPos = modelViewMatrix * vec4( p, 1.0 );
        gl_Position = projectionMatrix * mvPos;

        float dist = max( -mvPos.z, 1.0 );
        float sz = ( 44.0 * sc * ( 1.0 - age * 0.58 ) * uPixelRatio ) / dist;
        gl_PointSize = clamp( sz, 1.8 * uPixelRatio, 5.2 * uPixelRatio );

        float twinkle = 0.72 + 0.28 * sin( uTime * 15.0 + aPhase * 43.0 );
        float fade = smoothstep( 0.0, 0.12, age ) * ( 1.0 - smoothstep( 0.52, 1.0, age ) );
        float scrollDim = 1.0 - smoothstep( 0.0, 0.8, uPageScroll ) * 0.84;
        vAlpha = fade * twinkle * scrollDim * mix( 0.94, 0.52, uIsLight );
      }
    `,
    fragmentShader: `
      uniform float uIsLight;
      varying float vFireType;
      varying float vAlpha;
      varying float vAge;

      void main() {
        vec2 c = gl_PointCoord - vec2( 0.5 );
        float r = length( c ) * 2.0;
        if ( r > 1.0 || vAlpha < 0.01 ) discard;

        float glow = pow( 1.0 - r, 2.0 );
        vec3 redCol = mix( vec3( 1.55, 1.24, 0.62 ), vec3( 0.96, 0.26, 0.04 ), smoothstep( 0.05, 0.72, vAge ) );
        vec3 blueCol = mix( vec3( 1.22, 1.48, 1.65 ), vec3( 0.14, 0.58, 1.15 ), smoothstep( 0.05, 0.72, vAge ) );
        vec3 col = vFireType < 0.5 ? redCol : blueCol;
        col *= mix( 1.0, 0.80, uIsLight );

        gl_FragColor = vec4( col, glow * vAlpha );
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  return points;
}

// ============================================================================
// 5 CONTINUOUS PARTICLE FORMATIONS (Same 2,400 nodes, calm atmospheric sweep)
// 0: Hero Wave | 1: Matrix | 2: Aperture | 3: Vortex | 4: Horizon
// ============================================================================
function generateFormations(count) {
  const wave = new Float32Array(count * 3);
  const matrix = new Float32Array(count * 3);
  const aperture = new Float32Array(count * 3);
  const vortex = new Float32Array(count * 3);
  const horizon = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);

  const cols = 60;
  const rows = Math.ceil(count / cols);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const t = i / count;
    const seed = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const seed2 = ((Math.sin(i * 78.233 + 1.3) * 28461.9123) % 1 + 1) % 1;
    seeds[i] = seed;
    sizes[i] = 0.6 + Math.pow(seed2, 2.2) * 0.96;

    // 0: Elevated Hero Wave (graceful atmospheric ribbon across upper hero sky)
    const gx = (i % cols) / (cols - 1) - 0.5;
    const gz = Math.floor(i / cols) / Math.max(rows - 1, 1) - 0.5;
    const wx = gx * 22.0;
    const wz = gz * 12.5;
    const ridge = Math.exp(-Math.pow((gx - 0.08) * 1.85, 2)) * 1.15;
    const wy = Math.sin(wx * 0.42) * 0.72 + Math.cos(wz * 0.54) * 0.56 + ridge + 1.15;
    wave[i3] = wx;
    wave[i3 + 1] = wy;
    wave[i3 + 2] = wz - 2.4;

    // 1: Zone 01 Software Matrix (disciplined 4-deck architectural lattice)
    const layer = i % 4;
    const mx = ((Math.floor(i / 4) % 25) / 24 - 0.5) * 18.0;
    const mz = (Math.floor(i / 100) / 23 - 0.5) * 12.0;
    matrix[i3] = mx;
    matrix[i3 + 1] = (layer - 1.5) * 1.55 + 0.65;
    matrix[i3 + 2] = mz - 2.2;

    // 2: Zone 02 Tools Aperture (concentric optical shutter rings, airy center)
    const ringIdx = i % 8;
    const radius = 1.85 + ringIdx * 0.92;
    const ang = t * Math.PI * 2 * 20 + ringIdx * 0.65;
    aperture[i3] = Math.cos(ang) * radius;
    aperture[i3 + 1] = Math.sin(ang) * radius * 0.8 + 0.95;
    aperture[i3 + 2] = (ringIdx - 3.5) * 0.66 - 2.0;

    // 3: Zone 03 Games Vortex (kinetic diamond helical tunnel swirl)
    const turns = t * Math.PI * 14;
    const vRad = 1.65 + Math.pow(seed, 0.74) * 7.0;
    vortex[i3] = Math.cos(turns) * vRad;
    vortex[i3 + 1] = Math.sin(turns) * vRad * 0.66 + 0.7;
    vortex[i3 + 2] = (t - 0.5) * 14.5 - 2.0;

    // 4: Blueprint & Studio Horizon Constellation
    const hx = (seed - 0.5) * 23.5;
    const hy = (Math.sin(i * 0.17) * 0.45 + (t - 0.5) * 0.48) * 3.6 + 0.85;
    const hz = Math.cos(i * 0.13) * 5.0 - 2.6;
    horizon[i3] = hx;
    horizon[i3 + 1] = hy;
    horizon[i3 + 2] = hz;
  }

  return { formations: [wave, matrix, aperture, vortex, horizon], seeds, sizes };
}

// ============================================================================
// MAIN LIVING FIELD ENGINE (Lazy-initialized from site.js)
// Modes: 'home' (full Concept 5), 'inner' (lighter flank rocks, no flames),
//        'calm' (ultra-calm legal reading backdrop)
// ============================================================================
export function initLivingField({ canvas, mode = 'home', sectionIds = [], onPhaseChange, onFallback }) {
  const isHome = mode === 'home';
  const isCalm = mode === 'calm';
  const particleCount = isHome ? PARTICLE_COUNT : isCalm ? 800 : 1200;
  const opacityScale = isHome ? 1.0 : isCalm ? 0.54 : 0.74;
  const pageScrollFloor = isHome ? 0.0 : isCalm ? 0.96 : 0.78;
  const motionScale = isHome ? 1.0 : isCalm ? 0.36 : 0.56;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let fallbackTriggered = false;
  let rafId = 0;

  function failToFallback(reason, detail) {
    if (fallbackTriggered) return;
    fallbackTriggered = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (detail) {
      console.warn(`[LivingField] ${reason}`, detail);
    } else {
      console.warn(`[LivingField] ${reason}`);
    }
    if (typeof onFallback === 'function') {
      onFallback();
    }
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    failToFallback('WebGLRenderer initialization failed; switching to static fallback.', err);
    return null;
  }

  const gl = renderer.getContext();
  if (!gl || gl.isContextLost()) {
    failToFallback('WebGL context unavailable or lost; switching to static fallback.');
    return null;
  }

  renderer.debug.checkShaderErrors = true;
  renderer.debug.onShaderError = (ctx, program, glVertexShader, glFragmentShader) => {
    const vLog = glVertexShader ? ctx.getShaderInfoLog(glVertexShader) : '';
    const fLog = glFragmentShader ? ctx.getShaderInfoLog(glFragmentShader) : '';
    const pLog = program ? ctx.getProgramInfoLog(program) : '';
    failToFallback('WebGL shader compile/link failed; switching to static fallback.', {
      vertexLog: vLog,
      fragmentLog: fLog,
      programLog: pLog,
    });
  };

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    failToFallback('WebGL context lost; switching to static fallback.');
  });

  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = isHome;
    if (isHome) {
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }

    const scene = new THREE.Scene();
    const bgCol = new THREE.Color(readVar('--field-bg', '#070A16'));
    scene.background = bgCol;
    scene.fog = new THREE.FogExp2(bgCol.getHex(), 0.040);

    // Calibrated PBR Studio Environment (directional contrast so craters & broken faces read crisply)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const addSoftbox = (w, h, col, mult, pos, rot) => {
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color(col).multiplyScalar(mult),
        side: THREE.DoubleSide,
      });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      p.position.set(...pos);
      p.rotation.set(...rot);
      envScene.add(p);
    };
    addSoftbox(8.5, 3.0, 0xfff7ec, 1.50, [-6.5, 9.0, 5.5], [Math.PI / 2.2, 0.25, 0]);
    addSoftbox(2.8, 7.8, 0xa8c6f8, 0.65, [9.0, 1.5, -3.5], [0, -Math.PI / 2.2, 0]);
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    scene.environmentIntensity = 0.22;
    pmrem.dispose();
    envScene.dispose();

    const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 80);
    camera.position.set(0, 1.27, 11.4);

    // Passive OrbitControls instance for damped orbital framing (scroll stays 100% native)
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enabled = false;
    controls.target.set(0, 0.62, -1.8);
    controls.update();

    // High-contrast solar key light with soft PCF self-shadowing on homepage
    const sunDir = new THREE.Vector3(-7.4, 8.2, 6.2).normalize();
    const keyLight = new THREE.DirectionalLight(0xfff5e8, 3.85);
    keyLight.position.set(-7.4, 8.2, 6.2);
    if (isHome) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2.0;
      keyLight.shadow.camera.far = 26.0;
      keyLight.shadow.camera.left = -9.5;
      keyLight.shadow.camera.right = 9.5;
      keyLight.shadow.camera.top = 6.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.bias = -0.0006;
      keyLight.shadow.normalBias = 0.04;
      keyLight.shadow.radius = 2.8;
    }
    scene.add(keyLight);

    const rimDirLight = new THREE.DirectionalLight(new THREE.Color(readVar('--field-a', '#6D63FF')), 0.96);
    rimDirLight.position.set(8.0, -2.2, -6.2);
    scene.add(rimDirLight);

    // Subtle zone-reactive ambient bounce lights
    const driftLightA = new THREE.PointLight(new THREE.Color(readVar('--field-a', '#6D63FF')), 4.4, 22);
    driftLightA.position.set(-4.5, 2.8, 2.5);
    scene.add(driftLightA);

    const driftLightB = new THREE.PointLight(new THREE.Color(readVar('--field-b', '#38BDF8')), 4.0, 22);
    driftLightB.position.set(4.5, 0.8, 2.0);
    scene.add(driftLightB);

    // Tight-radius flickering firelights (homepage burning rocks only)
    const redFireLight = isHome ? new THREE.PointLight(0xff621a, 2.8, 3.8, 2.0) : null;
    const blueFireLight = isHome ? new THREE.PointLight(0x2eb8ff, 2.6, 3.8, 2.0) : null;
    if (redFireLight) scene.add(redFireLight);
    if (blueFireLight) scene.add(blueFireLight);

    // =========================================================================
    // 1. CALM GPU-MORPHING PARTICLE BACKDROP (1 draw call, soft glow, text-calm)
    // =========================================================================
    const { formations, seeds, sizes } = generateFormations(particleCount);
    const particleGeom = new THREE.BufferGeometry();
    particleGeom.setAttribute('position', new THREE.BufferAttribute(formations[0], 3));
    particleGeom.setAttribute('aMatrix', new THREE.BufferAttribute(formations[1], 3));
    particleGeom.setAttribute('aAperture', new THREE.BufferAttribute(formations[2], 3));
    particleGeom.setAttribute('aVortex', new THREE.BufferAttribute(formations[3], 3));
    particleGeom.setAttribute('aHorizon', new THREE.BufferAttribute(formations[4], 3));
    particleGeom.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    particleGeom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const particleUniforms = {
      uW03: { value: new THREE.Vector4(1, 0, 0, 0) },
      uW4: { value: 0 },
      uBreathe: { value: 0 },
      uBreathAmp: { value: 0.1 },
      uReduced: { value: prefersReduced ? 1.0 : 0.0 },
      uCursorWorld: { value: new THREE.Vector3(99, 99, 0) },
      uCursorEnergy: { value: 0 },
      uFocusWorld: { value: new THREE.Vector3(99, 99, 0) },
      uFocusEnergy: { value: 0 },
      uColA: { value: new THREE.Color('#6D63FF') },
      uColB: { value: new THREE.Color('#38BDF8') },
      uColC: { value: new THREE.Color('#2DD4BF') },
      uBgCol: { value: bgCol.clone() },
      uIsLight: { value: 0.0 },
      uPageScroll: { value: 0.0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uBaseOpacity: { value: 0.72 },
    };

    const particleMat = new THREE.ShaderMaterial({
      uniforms: particleUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: `
        attribute vec3 aMatrix;
        attribute vec3 aAperture;
        attribute vec3 aVortex;
        attribute vec3 aHorizon;
        attribute float aSeed;
        attribute float aSize;

        uniform vec4 uW03;
        uniform float uW4;
        uniform float uBreathe;
        uniform float uBreathAmp;
        uniform float uReduced;
        uniform vec3 uCursorWorld;
        uniform float uCursorEnergy;
        uniform vec3 uFocusWorld;
        uniform float uFocusEnergy;
        uniform vec3 uColA;
        uniform vec3 uColB;
        uniform vec3 uColC;
        uniform float uIsLight;
        uniform float uPageScroll;
        uniform float uPixelRatio;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vFogFactor;

        void main() {
          vec3 p = position * uW03.x
                 + aMatrix * uW03.y
                 + aAperture * uW03.z
                 + aVortex * uW03.w
                 + aHorizon * uW4;

          if ( uReduced < 0.5 ) {
            float s = aSeed * 6.2831853;
            p.y += sin( uBreathe + p.x * 0.34 + s ) * uBreathAmp;
            p.x += cos( uBreathe * 0.72 + p.z * 0.28 + s ) * ( uBreathAmp * 0.45 );
          }

          if ( uCursorEnergy > 0.02 ) {
            vec2 d = p.xy - uCursorWorld.xy;
            float distSq = dot( d, d );
            if ( distSq < 8.5 ) {
              float force = ( 1.0 - distSq / 8.5 ) * uCursorEnergy;
              p.z += force * 0.95;
              p.xy += d * force * 0.08;
            }
          }

          float focusHalo = 0.0;
          if ( uFocusEnergy > 0.01 && uReduced < 0.5 ) {
            vec2 fd = uFocusWorld.xy - p.xy;
            float fDistSq = dot( fd, fd );
            if ( fDistSq < 18.0 ) {
              float pull = exp( -fDistSq * 0.16 ) * uFocusEnergy;
              vec2 tangent = vec2( -fd.y, fd.x );
              p.xy += fd * pull * 0.14 + tangent * pull * 0.035;
              p.z += pull * 1.15;
              focusHalo = pull;
            }
          }

          vec4 mvPos = modelViewMatrix * vec4( p, 1.0 );
          vec4 clipPos = projectionMatrix * mvPos;
          gl_Position = clipPos;

          float dist = max( -mvPos.z, 1.0 );
          float rawSize = ( 92.0 * aSize * ( 1.0 + focusHalo * 0.24 ) * uPixelRatio ) / dist;
          gl_PointSize = clamp( rawSize, 2.2 * uPixelRatio, 10.8 * uPixelRatio );

          vec2 ndc = clipPos.xy / max( clipPos.w, 0.0001 );

          float heroBottomCalm = smoothstep( -0.22, 0.16, ndc.y );
          float heroBottomThin = mix( smoothstep( 0.62, 0.92, aSeed ), 1.0, heroBottomCalm );
          float navCalm = 1.0 - smoothstep( 0.72, 0.94, ndc.y ) * 0.70;
          float heroMask = mix( 0.14, 1.0, heroBottomCalm ) * heroBottomThin * navCalm;

          float centerX = 1.0 - smoothstep( 0.36, 0.92, abs( ndc.x ) );
          float contentY = smoothstep( -0.92, -0.52, ndc.y ) * ( 1.0 - smoothstep( 0.66, 0.96, ndc.y ) );
          float inTextZone = centerX * contentY;
          float zoneThin = mix( 1.0, smoothstep( 0.56, 0.88, aSeed ), inTextZone );
          float zoneMask = mix( 0.66, 0.25, inTextZone ) * zoneThin * navCalm;

          float textCalmMask = mix( heroMask, zoneMask, uPageScroll );

          float depthFade = smoothstep( 27.0, 10.0, dist ) * smoothstep( 2.0, 4.8, dist );
          vFogFactor = clamp( 1.0 - exp( -0.040 * 0.040 * dist * dist ), 0.0, 0.76 );

          vec3 baseCol = aSeed < 0.5
            ? mix( uColA, uColB, aSeed * 2.0 )
            : mix( uColB, uColC, ( aSeed - 0.5 ) * 2.0 );

          float luma = dot( baseCol, vec3( 0.299, 0.587, 0.114 ) );
          vec3 mutedCol = mix( baseCol, vec3( luma ), mix( 0.14, 0.30, uIsLight ) );
          vColor = mix( mutedCol, mutedCol * 1.20 + vec3( 0.12 ), ( 1.0 - uIsLight ) * 0.50 );
          vColor = mix( vColor, uColA * mix( 1.24, 0.92, uIsLight ) + vec3( mix( 0.12, 0.0, uIsLight ) ), clamp( focusHalo * 0.52, 0.0, 0.52 ) );

          float seedVar = 0.58 + 0.42 * fract( aSeed * 17.31 );
          vAlpha = min( 1.0, textCalmMask * depthFade * seedVar + focusHalo * depthFade * mix( 0.36, 0.22, uIsLight ) );
        }
      `,
      fragmentShader: `
        uniform vec3 uBgCol;
        uniform float uBaseOpacity;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vFogFactor;

        void main() {
          vec2 c = gl_PointCoord - vec2( 0.5 );
          float r = length( c ) * 2.0;
          if ( r > 1.0 ) discard;

          float glow = pow( 1.0 - r, 2.2 ) * 0.68 + pow( 1.0 - r, 5.0 ) * 0.32;
          float alpha = glow * vAlpha * uBaseOpacity;
          if ( alpha < 0.005 ) discard;

          vec3 col = mix( vColor, uBgCol, vFogFactor * 0.58 );
          gl_FragColor = vec4( col, alpha );
        }
      `,
    });

    const particleCloud = new THREE.Points(particleGeom, particleMat);
    particleCloud.frustumCulled = false;
    particleCloud.renderOrder = 1;
    scene.add(particleCloud);

    // =========================================================================
    // 2. REALISTIC PROCEDURAL METEORITES / ASTEROID ROCKS (Instanced Archetypes)
    // Homepage: 12 rocks (2 burning hero rocks). Inner: 4 calm flank rocks. Calm: 2 distant flank rocks.
    // =========================================================================
    const { detailTex, normalTex } = createProceduralRockTextures(isHome ? 512 : 256);

    const rockUniforms = {
      uRockDetailTex: { value: detailTex },
      uRockNormalTex: { value: normalTex },
      uRockDark: { value: new THREE.Color('#11151E') },
      uRockMid: { value: new THREE.Color('#343B4A') },
      uRockLight: { value: new THREE.Color('#6C768B') },
      uRimColor: { value: new THREE.Color(readVar('--field-a', '#6D63FF')) },
      uRimStrength: { value: 0.34 },
      uSunDir: { value: sunDir },
      uIsLight: { value: 0.0 },
      uReduced: { value: prefersReduced ? 1.0 : 0.0 },
      uPageScroll: { value: 0.0 },
      uTime: { value: 0.0 },
      uZonePulse: { value: 0.0 },
    };

    const rockMaterial = createMeteoriteMaterial(rockUniforms);

    const rockGeos = isHome
      ? [
          // Archetype 0: Heavy irregular iron-basalt hero boulder (detail 13 -> 3,920 tris)
          createMeteoriteGeometry(4127, {
            detail: 13,
            axes: [1.30, 0.82, 0.94],
            craterCount: 8,
            cleavageCount: 6,
            lobePinch: 0.11,
            roughAmp: 0.14,
          }),
          // Archetype 1: Fractured craggy carbonaceous hero asteroid (detail 13 -> 3,920 tris)
          createMeteoriteGeometry(7349, {
            detail: 13,
            axes: [1.18, 0.80, 1.06],
            craterCount: 9,
            cleavageCount: 7,
            lobePinch: 0.14,
            roughAmp: 0.145,
          }),
          // Archetype 2: Angular chiseled basalt shard (detail 8 -> 1,620 tris)
          createMeteoriteGeometry(9587, {
            detail: 8,
            axes: [1.38, 0.74, 0.80],
            craterCount: 6,
            cleavageCount: 6,
            lobePinch: 0.10,
            roughAmp: 0.14,
          }),
          // Archetype 3: Lumpy cratered chondrite fragment (detail 7 -> 1,280 tris)
          createMeteoriteGeometry(14293, {
            detail: 7,
            axes: [1.06, 0.86, 1.22],
            craterCount: 6,
            cleavageCount: 5,
            lobePinch: 0.13,
            roughAmp: 0.135,
          }),
        ]
      : [
          // Lighter flank rock archetypes for fast inner & calm pages (zero flames)
          createMeteoriteGeometry(9587, {
            detail: isCalm ? 5 : 7,
            axes: [1.32, 0.78, 0.88],
            craterCount: 6,
            cleavageCount: 5,
            lobePinch: 0.10,
            roughAmp: 0.13,
          }),
          createMeteoriteGeometry(14293, {
            detail: isCalm ? 5 : 6,
            axes: [1.12, 0.84, 1.16],
            craterCount: 5,
            cleavageCount: 5,
            lobePinch: 0.12,
            roughAmp: 0.13,
          }),
        ];

    const rockSpecs = isHome
      ? [
          // Archetype 0: Left foreground hero (BLUE wood-like fire) + 1 plain upper-mid boulder
          { arch: 0, heroPos: [-3.82, 1.56, -0.82], scale: 0.64, tint: [0.92, 0.97, 1.06], roughVar: -0.08, fire: 1.0, fireType: 1, burnSlot: 1, rot: [0.38, 1.08, 0.18], spin: [0.026, 0.040, 0.014], phase: 0.22, flank: -1, orbitR: 7.4 },
          { arch: 0, heroPos: [-0.82, 2.48, -2.05], scale: 0.46, tint: [1.06, 1.01, 0.95], roughVar: 0.05, fire: 0.0, fireType: 0, burnSlot: -1, rot: [2.1, 1.5, 0.4], spin: [0.040, -0.030, 0.024], phase: 2.35, flank: -1, orbitR: 7.9 },

          // Archetype 1: Right foreground hero (RED-ORANGE wood-like fire) + 1 plain far-left companion
          { arch: 1, heroPos: [3.38, 1.84, -0.60], scale: 0.68, tint: [1.06, 0.98, 0.91], roughVar: -0.04, fire: 1.0, fireType: 0, burnSlot: 0, rot: [0.56, 0.48, 0.42], spin: [0.022, 0.036, -0.015], phase: 0.95, flank: 1, orbitR: 7.2 },
          { arch: 1, heroPos: [-6.12, 2.66, -2.62], scale: 0.37, tint: [1.02, 0.96, 0.90], roughVar: 0.03, fire: 0.0, fireType: 0, burnSlot: -1, rot: [1.5, 0.8, 0.3], spin: [0.042, -0.034, 0.022], phase: 3.15, flank: -1, orbitR: 8.1 },

          // Archetype 2: 4 plain chiseled basalt/iron mid-depth rocks
          { arch: 2, heroPos: [0.88, 1.48, -3.15], scale: 0.34, tint: [0.88, 0.93, 1.02], roughVar: -0.10, fire: 0.0, fireType: 0, burnSlot: -1, rot: [0.85, 2.15, 0.42], spin: [0.044, -0.052, 0.024], phase: 1.55, flank: 1, orbitR: 7.6 },
          { arch: 2, heroPos: [6.48, 2.82, -3.65], scale: 0.35, tint: [0.86, 0.89, 0.95], roughVar: 0.06, fire: 0.0, fireType: 0, burnSlot: -1, rot: [1.2, 0.5, 0.8], spin: [-0.036, 0.050, 0.026], phase: 2.05, flank: 1, orbitR: 8.2 },
          { arch: 2, heroPos: [-2.68, 1.04, -4.25], scale: 0.26, tint: [1.08, 1.02, 0.95], roughVar: 0.05, fire: 0.0, fireType: 0, burnSlot: -1, rot: [0.2, 2.9, 0.7], spin: [0.058, 0.034, -0.040], phase: 4.35, flank: -1, orbitR: 8.5 },
          { arch: 2, heroPos: [5.52, 1.08, -5.60], scale: 0.22, tint: [0.84, 0.87, 0.94], roughVar: -0.08, fire: 0.0, fireType: 0, burnSlot: -1, rot: [1.8, 0.4, 2.2], spin: [-0.052, 0.064, 0.034], phase: 5.45, flank: 1, orbitR: 8.9 },

          // Archetype 3: 4 plain lumpy chondrite companion fragments
          { arch: 3, heroPos: [1.96, 2.92, -4.05], scale: 0.30, tint: [1.04, 0.98, 0.92], roughVar: 0.07, fire: 0.0, fireType: 0, burnSlot: -1, rot: [1.9, 1.3, 0.6], spin: [-0.054, 0.042, -0.030], phase: 3.72, flank: 1, orbitR: 8.4 },
          { arch: 3, heroPos: [-5.18, 1.26, -4.65], scale: 0.24, tint: [0.88, 0.91, 0.98], roughVar: -0.06, fire: 0.0, fireType: 0, burnSlot: -1, rot: [0.5, 1.9, 2.5], spin: [0.056, 0.048, -0.036], phase: 4.92, flank: -1, orbitR: 8.8 },
          { arch: 3, heroPos: [-2.22, 3.04, -5.25], scale: 0.23, tint: [0.96, 0.97, 1.02], roughVar: 0.02, fire: 0.0, fireType: 0, burnSlot: -1, rot: [2.5, 0.7, 1.4], spin: [0.054, -0.046, 0.032], phase: 0.68, flank: -1, orbitR: 8.7 },
          { arch: 3, heroPos: [6.72, 1.82, -4.95], scale: 0.24, tint: [0.99, 0.95, 0.90], roughVar: 0.04, fire: 0.0, fireType: 0, burnSlot: -1, rot: [2.7, 0.9, 1.2], spin: [-0.046, -0.058, 0.040], phase: 5.95, flank: 1, orbitR: 9.0 },
        ]
      : isCalm
        ? [
            { arch: 0, heroPos: [-6.65, 2.10, -5.20], scale: 0.34, tint: [0.92, 0.96, 1.04], roughVar: 0.02, fire: 0.0, fireType: 0, burnSlot: -1, rot: [0.6, 1.2, 0.3], spin: [0.014, 0.018, 0.008], phase: 0.4, flank: -1, orbitR: 8.8 },
            { arch: 1, heroPos: [6.75, 1.55, -5.45], scale: 0.32, tint: [1.02, 0.97, 0.92], roughVar: 0.04, fire: 0.0, fireType: 0, burnSlot: -1, rot: [1.4, 0.7, 0.5], spin: [-0.012, 0.016, -0.009], phase: 3.1, flank: 1, orbitR: 9.0 },
          ]
        : [
            { arch: 0, heroPos: [-6.15, 2.15, -3.90], scale: 0.42, tint: [0.92, 0.97, 1.05], roughVar: -0.04, fire: 0.0, fireType: 0, burnSlot: -1, rot: [0.5, 1.1, 0.2], spin: [0.020, 0.026, 0.010], phase: 0.35, flank: -1, orbitR: 8.2 },
            { arch: 0, heroPos: [6.45, 2.40, -4.35], scale: 0.38, tint: [0.88, 0.92, 0.98], roughVar: 0.04, fire: 0.0, fireType: 0, burnSlot: -1, rot: [1.3, 0.6, 0.7], spin: [-0.022, 0.028, 0.014], phase: 2.15, flank: 1, orbitR: 8.5 },
            { arch: 1, heroPos: [-5.85, 0.45, -5.15], scale: 0.28, tint: [1.04, 0.98, 0.92], roughVar: 0.05, fire: 0.0, fireType: 0, burnSlot: -1, rot: [2.0, 1.4, 0.5], spin: [0.026, -0.022, 0.014], phase: 4.55, flank: -1, orbitR: 8.9 },
            { arch: 1, heroPos: [6.20, 0.65, -5.30], scale: 0.30, tint: [0.96, 0.95, 0.98], roughVar: -0.03, fire: 0.0, fireType: 0, burnSlot: -1, rot: [2.6, 0.9, 1.1], spin: [-0.024, -0.026, 0.016], phase: 5.75, flank: 1, orbitR: 9.1 },
          ];

    const rockBuckets = rockGeos.map(() => []);
    rockSpecs.forEach((spec, idx) => rockBuckets[spec.arch].push({ ...spec, globalIdx: idx }));

    const rockMeshes = rockBuckets.map((items, archIdx) => {
      const geo = rockGeos[archIdx];
      const count = items.length;
      const tints = new Float32Array(count * 3);
      const roughVars = new Float32Array(count);
      const fireSpecs = new Float32Array(count * 3);
      const offsets = new Float32Array(count * 3);

      items.forEach((it, j) => {
        tints[j * 3] = it.tint[0];
        tints[j * 3 + 1] = it.tint[1];
        tints[j * 3 + 2] = it.tint[2];
        roughVars[j] = it.roughVar;
        fireSpecs[j * 3] = it.fire;
        fireSpecs[j * 3 + 1] = it.fireType;
        fireSpecs[j * 3 + 2] = 0.21 + it.globalIdx * 0.37;
        offsets[j * 3] = (archIdx * 7.3 + j * 11.9) % 29.0;
        offsets[j * 3 + 1] = (archIdx * 13.1 + j * 5.7) % 23.0;
        offsets[j * 3 + 2] = (archIdx * 4.9 + j * 17.3) % 31.0;
      });

      geo.setAttribute('aInstTint', new THREE.InstancedBufferAttribute(tints, 3));
      geo.setAttribute('aRoughVar', new THREE.InstancedBufferAttribute(roughVars, 1));
      geo.setAttribute('aFireSpec', new THREE.InstancedBufferAttribute(fireSpecs, 3));
      geo.setAttribute('aSeedOffset', new THREE.InstancedBufferAttribute(offsets, 3));

      const mesh = new THREE.InstancedMesh(geo, rockMaterial, count);
      mesh.frustumCulled = false;
      mesh.castShadow = isHome;
      mesh.receiveShadow = isHome;
      scene.add(mesh);
      return { mesh, items };
    });

    // =========================================================================
    // 3. SUBTLE MICRO-DEBRIS ROCK BELT (1 draw call; omitted in calm mode)
    // =========================================================================
    const DEBRIS_COUNT = isHome ? 34 : isCalm ? 0 : 12;
    const debrisItems = [];
    let debrisMesh = null;

    if (DEBRIS_COUNT > 0) {
      const debrisGeo = createMeteoriteGeometry(12049, {
        detail: 2,
        axes: [1.38, 0.72, 0.88],
        craterCount: 2,
        cleavageCount: 3,
        lobePinch: 0.05,
        roughAmp: 0.16,
      });
      const debrisTints = new Float32Array(DEBRIS_COUNT * 3);
      const debrisRoughVars = new Float32Array(DEBRIS_COUNT);
      const debrisFireSpecs = new Float32Array(DEBRIS_COUNT * 3);
      const debrisOffsets = new Float32Array(DEBRIS_COUNT * 3);
      const debrisRand = mulberry32(88421);

      for (let i = 0; i < DEBRIS_COUNT; i++) {
        const t = i / DEBRIS_COUNT;
        const ang = t * Math.PI * 2 + (debrisRand() - 0.5) * 0.24;
        const band = (debrisRand() - 0.5) * 1.4;
        const rx = (isHome ? 5.9 : 6.8) + band * 1.35;
        const rz = 2.4 + (debrisRand() - 0.5) * 1.5;
        const shade = 0.84 + debrisRand() * 0.24;
        debrisTints[i * 3] = shade;
        debrisTints[i * 3 + 1] = shade * 0.99;
        debrisTints[i * 3 + 2] = shade * 1.02;
        debrisRoughVars[i] = (debrisRand() - 0.5) * 0.14;
        debrisFireSpecs[i * 3] = 0.0;
        debrisFireSpecs[i * 3 + 1] = 0.0;
        debrisFireSpecs[i * 3 + 2] = 0.0;
        debrisOffsets[i * 3] = debrisRand() * 25;
        debrisOffsets[i * 3 + 1] = debrisRand() * 25;
        debrisOffsets[i * 3 + 2] = debrisRand() * 25;

        debrisItems.push({
          ang,
          rx,
          rz,
          yOff: (debrisRand() - 0.5) * 0.65,
          scale: 0.022 + Math.pow(debrisRand(), 1.9) * 0.044,
          rot: [debrisRand() * 6.28, debrisRand() * 6.28, debrisRand() * 6.28],
          spin: [
            (debrisRand() - 0.5) * 0.22,
            (debrisRand() - 0.5) * 0.26,
            (debrisRand() - 0.5) * 0.18,
          ],
          speed: 0.014 + debrisRand() * 0.016,
        });
      }
      debrisGeo.setAttribute('aInstTint', new THREE.InstancedBufferAttribute(debrisTints, 3));
      debrisGeo.setAttribute('aRoughVar', new THREE.InstancedBufferAttribute(debrisRoughVars, 1));
      debrisGeo.setAttribute('aFireSpec', new THREE.InstancedBufferAttribute(debrisFireSpecs, 3));
      debrisGeo.setAttribute('aSeedOffset', new THREE.InstancedBufferAttribute(debrisOffsets, 3));

      debrisMesh = new THREE.InstancedMesh(debrisGeo, rockMaterial, DEBRIS_COUNT);
      debrisMesh.frustumCulled = false;
      scene.add(debrisMesh);
    }

    // =========================================================================
    // 4. REALISTIC WOOD-BURNING FLAME PLUMES & SPARKS (Homepage Hero Only)
    // Inner & legal pages skip flames completely so long text stays calm
    // =========================================================================
    const plumeDefs = isHome
      ? [
          // Slot 0: Right Foreground Hero Rock — RED-ORANGE wood fire (5 tightly nested organic layers)
          { slot: 0, fireType: 0, off: [-0.22, 0.44,  0.56], w: 1.46, h: 0.96, lean:  0.14, seed: 0.17, speed: 0.84, opacity: 0.78 },
          { slot: 0, fireType: 0, off: [-0.26, 0.52,  0.60], w: 1.08, h: 1.54, lean:  0.16, seed: 0.43, speed: 0.96, opacity: 0.88 },
          { slot: 0, fireType: 0, off: [-0.04, 0.54,  0.46], w: 0.94, h: 1.28, lean:  0.08, seed: 0.71, speed: 1.08, opacity: 0.76 },
          { slot: 0, fireType: 0, off: [-0.46, 0.34,  0.52], w: 0.82, h: 1.04, lean:  0.24, seed: 0.29, speed: 1.18, opacity: 0.70 },
          { slot: 0, fireType: 0, off: [-0.14, 0.62, -0.06], w: 1.18, h: 1.72, lean:  0.12, seed: 0.89, speed: 0.74, opacity: 0.60 },

          // Slot 1: Left Foreground Hero Rock — BLUE fire (5 tightly nested organic layers)
          { slot: 1, fireType: 1, off: [ 0.22, 0.44,  0.56], w: 1.44, h: 0.94, lean: -0.14, seed: 0.31, speed: 0.90, opacity: 0.78 },
          { slot: 1, fireType: 1, off: [ 0.24, 0.52,  0.60], w: 1.06, h: 1.50, lean: -0.16, seed: 0.59, speed: 1.02, opacity: 0.88 },
          { slot: 1, fireType: 1, off: [ 0.02, 0.54,  0.46], w: 0.92, h: 1.24, lean: -0.08, seed: 0.83, speed: 1.12, opacity: 0.76 },
          { slot: 1, fireType: 1, off: [ 0.44, 0.34,  0.52], w: 0.80, h: 1.00, lean: -0.24, seed: 0.47, speed: 1.22, opacity: 0.70 },
          { slot: 1, fireType: 1, off: [ 0.14, 0.62, -0.06], w: 1.16, h: 1.66, lean: -0.12, seed: 0.11, speed: 0.78, opacity: 0.60 },
        ]
      : [];

    const flameUniforms = {
      uTime: { value: 0 },
      uReduced: { value: prefersReduced ? 1.0 : 0.0 },
      uIsLight: { value: 0.0 },
      uFlameOpacity: { value: 0.86 },
      uPageScroll: { value: 0.0 },
    };
    const flameMesh = isHome ? createFlamePlumesMesh(flameUniforms, plumeDefs) : null;
    if (flameMesh) scene.add(flameMesh);

    const burnPositions = [new THREE.Vector3(), new THREE.Vector3()];
    const burnScales = new THREE.Vector2(0.68, 0.64);

    const sparkUniforms = {
      uBurnPos0: { value: burnPositions[0] },
      uBurnPos1: { value: burnPositions[1] },
      uBurnScale: { value: burnScales },
      uTime: { value: 0 },
      uReduced: { value: prefersReduced ? 1.0 : 0.0 },
      uIsLight: { value: 0.0 },
      uPageScroll: { value: 0.0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
    };
    const sparkCloud = isHome ? createSparksCloud(sparkUniforms) : null;
    if (sparkCloud) scene.add(sparkCloud);

    const dummyObj = new THREE.Object3D();
    const camDirVec = new THREE.Vector3();

    // =========================================================================
    // THEME & ZONE COLOR PALETTE SYNC (Dark & light calibrated)
    // =========================================================================
    const colA = new THREE.Color();
    const colB = new THREE.Color();
    const colC = new THREE.Color();
    const zoneLightA = new THREE.Color();
    const zoneLightB = new THREE.Color();
    const tmpThemeTint = new THREE.Color();
    let isLightTheme = false;

    function syncThemeColors() {
      const bgHex = readVar('--field-bg', '#070A16');
      colA.set(readVar('--field-a', '#6D63FF'));
      colB.set(readVar('--field-b', '#38BDF8'));
      colC.set(readVar('--field-c', '#2DD4BF'));

      scene.background.set(bgHex);
      scene.fog.color.set(bgHex);
      particleUniforms.uBgCol.value.set(bgHex);
      particleUniforms.uColA.value.copy(colA);
      particleUniforms.uColB.value.copy(colB);
      particleUniforms.uColC.value.copy(colC);

      const lum = 0.2126 * scene.background.r + 0.7152 * scene.background.g + 0.0722 * scene.background.b;
      isLightTheme = lum > 0.45;
      const lightFlag = isLightTheme ? 1.0 : 0.0;

      particleUniforms.uIsLight.value = lightFlag;
      particleUniforms.uBaseOpacity.value = (isLightTheme ? 0.46 : 0.72) * opacityScale;
      rockUniforms.uIsLight.value = lightFlag;
      flameUniforms.uIsLight.value = lightFlag;
      sparkUniforms.uIsLight.value = lightFlag;

      tmpThemeTint.copy(colA).lerp(colB, 0.45);
      if (isLightTheme) {
        const isWarmLight = scene.background.r > scene.background.b + 0.015;
        rockUniforms.uRockDark.value.set(isWarmLight ? '#201C18' : '#1C222D');
        rockUniforms.uRockMid.value.set(isWarmLight ? '#4D463E' : '#434C5E');
        rockUniforms.uRockLight.value.set(isWarmLight ? '#867C71' : '#7B879B');
        rockUniforms.uRimStrength.value = 0.16;
        scene.environmentIntensity = 0.32;
        scene.fog.density = 0.034;
        keyLight.intensity = 3.05;
        rimDirLight.intensity = 0.74;
        flameUniforms.uFlameOpacity.value = isWarmLight ? 0.46 : 0.52;
      } else {
        rockUniforms.uRockDark.value.set('#11151E').lerp(tmpThemeTint, 0.04);
        rockUniforms.uRockMid.value.set('#343B4A').lerp(tmpThemeTint, 0.06);
        rockUniforms.uRockLight.value.set('#6C768B').lerp(tmpThemeTint, 0.07);
        rockUniforms.uRimStrength.value = 0.34;
        scene.environmentIntensity = 0.22;
        scene.fog.density = 0.040;
        keyLight.intensity = 3.85;
        rimDirLight.intensity = 0.96;
        flameUniforms.uFlameOpacity.value = 0.88;
      }

      if (prefersReduced && !fallbackTriggered) renderOnce(0);
    }

    // =========================================================================
    // ZONE-ANCHORED SCROLL CHOREOGRAPHY + CURSOR RAYCAST GRAVITY
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(99, 99);
    const hitPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1.8);
    const cursorWorld = new THREE.Vector3(99, 99, 0);
    const smoothCursor = new THREE.Vector3(99, 99, 0);
    const focusWorld = new THREE.Vector3(99, 99, 0);
    const smoothFocus = new THREE.Vector3(99, 99, 0);
    const focusNdc = new THREE.Vector2(99, 99);
    let cursorEnergy = 0;
    let focusEnergy = 0;
    let focusTarget = 0;
    let horizonPulse = 0;

    let scrollProgress = 0;
    let smoothProgress = 0;
    let smoothPageScroll = 0;
    let overrideTarget = null;
    let lastReportedPhase = -1;
    let viewportAspect = 16 / 9;

    const chapterEls = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);

    function computeScrollProgress() {
      if (window.scrollY <= 4) return 0;
      if (chapterEls.length === 5) {
        const y = window.scrollY + window.innerHeight * 0.28;
        const tops = chapterEls.map((el) => el.offsetTop);
        if (y <= tops[0]) return 0;
        const last = tops.length - 1;
        if (y >= tops[last]) return 1;
        for (let i = 0; i < last; i++) {
          if (y >= tops[i] && y <= tops[i + 1]) {
            const span = Math.max(tops[i + 1] - tops[i], 1);
            return (i + (y - tops[i]) / span) / last;
          }
        }
      }
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      return THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
    }

    function computeActualPageScroll() {
      if (!isHome) {
        if (window.scrollY <= 4) return pageScrollFloor;
        const vh = Math.max(window.innerHeight, 1);
        return Math.max(pageScrollFloor, THREE.MathUtils.clamp(window.scrollY / (vh * 0.56), 0, 1));
      }
      if (window.scrollY <= 4) return 0;
      const vh = Math.max(window.innerHeight, 1);
      return THREE.MathUtils.clamp(window.scrollY / (vh * 0.56), 0, 1);
    }

    window.addEventListener(
      'scroll',
      () => {
        overrideTarget = null;
        scrollProgress = computeScrollProgress();
        if (prefersReduced && !fallbackTriggered) {
          smoothProgress = scrollProgress;
          smoothPageScroll = computeActualPageScroll();
          renderOnce(0);
        }
      },
      { passive: true }
    );

    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        raycaster.ray.intersectPlane(hitPlane, cursorWorld);
        cursorEnergy = 1.0;
      },
      { passive: true }
    );

    window.addEventListener(
      'touchstart',
      (e) => {
        const t = e.touches[0];
        if (!t) return;
        pointerNdc.x = (t.clientX / window.innerWidth) * 2 - 1;
        pointerNdc.y = -(t.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        raycaster.ray.intersectPlane(hitPlane, cursorWorld);
        cursorEnergy = 1.15;
      },
      { passive: true }
    );

    function setPreviewFormation(idx) {
      overrideTarget = THREE.MathUtils.clamp(idx / 4, 0, 1);
      if (prefersReduced && !fallbackTriggered) {
        smoothProgress = overrideTarget;
        renderOnce(0);
      }
    }

    function pulseHorizon() {
      horizonPulse = 1.0;
    }

    function projectClientToField(clientX, clientY, targetVec) {
      const w = Math.max(window.innerWidth || 1280, 1);
      const h = Math.max(window.innerHeight || 800, 1);
      focusNdc.x = (clientX / w) * 2 - 1;
      focusNdc.y = -(clientY / h) * 2 + 1;
      raycaster.setFromCamera(focusNdc, camera);
      raycaster.ray.intersectPlane(hitPlane, targetVec);
    }

    function setButtonFocus(clientX, clientY, boost = 0.85) {
      if (prefersReduced) return;
      projectClientToField(clientX, clientY, focusWorld);
      focusTarget = Math.max(0, Math.min(1.35, boost));
    }

    function clearButtonFocus() {
      focusTarget = 0;
    }

    function pulseButton(clientX, clientY) {
      if (prefersReduced) return;
      projectClientToField(clientX, clientY, focusWorld);
      focusEnergy = Math.max(focusEnergy, 1.25);
      horizonPulse = Math.max(horizonPulse, 0.52);
    }

    function handleResize() {
      const w = Math.max(window.innerWidth || 1280, 1);
      const h = Math.max(window.innerHeight || 800, 1);
      viewportAspect = w / h;
      camera.fov = viewportAspect < 0.85 ? Math.min(60, Math.round(44 / Math.pow(viewportAspect, 0.42))) : 44;
      camera.aspect = viewportAspect;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      const dpr = renderer.getPixelRatio();
      particleUniforms.uPixelRatio.value = dpr;
      sparkUniforms.uPixelRatio.value = dpr;
      scrollProgress = computeScrollProgress();
      if (prefersReduced && !fallbackTriggered) {
        smoothProgress = overrideTarget !== null ? overrideTarget : scrollProgress;
        smoothPageScroll = computeActualPageScroll();
        renderOnce(0);
      }
    }

    let lastTime = null;
    let elapsed = 0;

    function renderOnce(dt) {
      if (fallbackTriggered) return;
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.05)) : 0;
      if (!prefersReduced) {
        elapsed += safeDt;
      }

      const targetP = overrideTarget !== null ? overrideTarget : scrollProgress;
      const actualPageP = computeActualPageScroll();
      smoothProgress = prefersReduced || safeDt === 0 ? targetP : damp(smoothProgress, targetP, 4.4, safeDt);
      smoothPageScroll = prefersReduced || safeDt === 0 ? actualPageP : damp(smoothPageScroll, actualPageP, 5.2, safeDt);

      const scaled = isHome
        ? smoothProgress * 4
        : isCalm
          ? 4.0
          : THREE.MathUtils.lerp(4.0, 2.0, smoothProgress);
      const idxA = Math.min(3, Math.floor(scaled));
      const idxB = idxA + 1;
      const blend = scaled - idxA;
      const easedBlend = blend * blend * (3 - 2 * blend);

      const weights = [0, 0, 0, 0, 0];
      weights[idxA] = 1 - easedBlend;
      weights[idxB] = easedBlend;
      particleUniforms.uW03.value.set(weights[0], weights[1], weights[2], weights[3]);
      particleUniforms.uW4.value = weights[4];
      particleUniforms.uPageScroll.value = smoothPageScroll;

      if (isHome) {
        const phaseIdx = overrideTarget !== null ? Math.round(overrideTarget * 4) : Math.round(scaled);
        if (phaseIdx !== lastReportedPhase) {
          lastReportedPhase = phaseIdx;
          if (onPhaseChange) onPhaseChange(phaseIdx);
        }
      }

      cursorEnergy = prefersReduced ? 0 : Math.max(0, cursorEnergy - safeDt * 0.9);
      focusEnergy = prefersReduced ? 0 : damp(focusEnergy, focusTarget, focusTarget > focusEnergy ? 7.5 : 4.2, safeDt);
      horizonPulse = prefersReduced ? 0 : Math.max(0, horizonPulse - safeDt * 1.4);
      smoothCursor.lerp(cursorWorld, 0.12);
      smoothFocus.lerp(focusWorld, 0.18);

      const toolsWeight = Math.max(0, 1 - Math.abs(scaled - 2));
      const gamesWeight = Math.max(0, 1 - Math.abs(scaled - 3));
      const softwareWeight = Math.max(0, 1 - Math.abs(scaled - 1));
      const heroWeight = Math.max(0, 1 - scaled);

      zoneLightA.copy(colA).lerp(colB, toolsWeight * 0.72).lerp(colC, gamesWeight * 0.58);
      zoneLightB.copy(colB).lerp(colC, toolsWeight * 0.65 + gamesWeight * 0.4).lerp(colA, softwareWeight * 0.45);
      driftLightA.color.copy(zoneLightA);
      driftLightB.color.copy(zoneLightB);
      rimDirLight.color.copy(zoneLightA);
      rockUniforms.uRimColor.value.copy(zoneLightA).lerp(zoneLightB, 0.35);
      rockUniforms.uZonePulse.value = horizonPulse;
      rockUniforms.uPageScroll.value = smoothPageScroll;

      const tMotion = prefersReduced ? 0 : elapsed * motionScale;
      rockUniforms.uTime.value = tMotion;
      flameUniforms.uTime.value = tMotion;
      flameUniforms.uPageScroll.value = smoothPageScroll;
      sparkUniforms.uTime.value = tMotion;
      sparkUniforms.uPageScroll.value = smoothPageScroll;

      const tempo = 0.52 + gamesWeight * 0.32 - softwareWeight * 0.12;
      particleUniforms.uBreathe.value = tMotion * tempo;
      particleUniforms.uBreathAmp.value = (0.1 + gamesWeight * 0.05 + horizonPulse * 0.14) * (isHome ? 1.0 : 0.65);
      particleUniforms.uCursorWorld.value.copy(smoothCursor);
      particleUniforms.uCursorEnergy.value = cursorEnergy;
      particleUniforms.uFocusWorld.value.copy(smoothFocus);
      particleUniforms.uFocusEnergy.value = focusEnergy;

      // Responsive framing: keep meteorites & rising flames cleanly inside open hero sky on 1440 / 768 / 390
      const isPortrait = viewportAspect < 0.85;
      const xSpread = isPortrait ? (viewportAspect < 0.58 ? 0.46 : 0.68) : viewportAspect < 1.15 ? 0.78 : 1.0;
      const portraitLift = isPortrait ? (viewportAspect < 0.58 ? 1.82 : 0.96) * (1 - smoothPageScroll * 0.75) : 0.0;

      const zoneDriftBlend = 1.0 - heroWeight;

      for (let b = 0; b < rockMeshes.length; b++) {
        const { mesh, items } = rockMeshes[b];
        for (let j = 0; j < items.length; j++) {
          const spec = items[j];
          const driftPhase = spec.phase + smoothProgress * Math.PI * 1.35 + tMotion * (0.015 + gamesWeight * 0.010);

          const hx = spec.heroPos[0] * xSpread + Math.sin(tMotion * 0.09 + spec.phase) * 0.13;
          const hy = spec.heroPos[1] + portraitLift + Math.cos(tMotion * 0.11 + spec.phase * 1.3) * 0.09;
          const hz = spec.heroPos[2];

          const orbR = spec.orbitR * xSpread * (1.04 + toolsWeight * 0.06 + gamesWeight * 0.08);
          let ox = Math.cos(driftPhase) * orbR;
          if (smoothPageScroll > 0.05) {
            const minFlank = 4.9 * xSpread;
            const absX = Math.abs(ox);
            if (absX < minFlank) {
              const side = spec.flank || (ox >= 0 ? 1 : -1);
              ox = THREE.MathUtils.lerp(ox, side * (minFlank + absX * 0.35), smoothPageScroll * 0.82);
            }
          }
          const oy = Math.sin(driftPhase * 1.1 + spec.globalIdx) * 2.35 + 0.2;
          const oz = -4.2 + Math.sin(driftPhase * 0.82) * 1.5 - (spec.globalIdx % 3) * 0.9;

          const px = THREE.MathUtils.lerp(hx, ox, zoneDriftBlend * 0.88);
          const py = THREE.MathUtils.lerp(hy, oy, zoneDriftBlend * 0.88);
          const pz = THREE.MathUtils.lerp(hz, oz, zoneDriftBlend * 0.88) - smoothPageScroll * 2.2;

          const sc = spec.scale * (isPortrait ? 0.68 : 1.0) * (1 - smoothPageScroll * 0.14);

          dummyObj.position.set(px, py, pz);
          dummyObj.rotation.set(
            spec.rot[0] + tMotion * spec.spin[0] + smoothProgress * 0.65,
            spec.rot[1] + tMotion * spec.spin[1] + smoothProgress * 0.9,
            spec.rot[2] + tMotion * spec.spin[2]
          );
          dummyObj.scale.setScalar(sc);
          dummyObj.updateMatrix();
          mesh.setMatrixAt(j, dummyObj.matrix);

          if (spec.burnSlot === 0) {
            burnPositions[0].set(px, py, pz);
            burnScales.x = sc;
          } else if (spec.burnSlot === 1) {
            burnPositions[1].set(px, py, pz);
            burnScales.y = sc;
          }
        }
        mesh.instanceMatrix.needsUpdate = true;
      }

      // Position camera smoothly BEFORE cylindrical-billboarding flames toward camera
      const camX = Math.sin(smoothProgress * Math.PI * 1.15) * 1.3 + (cursorEnergy > 0.02 ? pointerNdc.x * 0.3 : 0);
      const camY = 0.95 + heroWeight * 0.32 - smoothProgress * 0.72 + (cursorEnergy > 0.02 ? pointerNdc.y * 0.22 : 0);
      camera.position.x = prefersReduced || safeDt === 0 ? camX : damp(camera.position.x, camX, 3.5, safeDt);
      camera.position.y = prefersReduced || safeDt === 0 ? camY : damp(camera.position.y, camY, 3.5, safeDt);
      camera.lookAt(0, heroWeight * 0.62 - smoothProgress * 0.15, -1.8);

      // Local flickering firelights & flame plumes (homepage only)
      if (isHome && redFireLight && blueFireLight && flameMesh) {
        const fireLightScale = (isLightTheme ? 0.38 : 1.0) * (1 - smoothPageScroll * 0.72);
        const redFlk = prefersReduced
          ? 0.70
          : 0.82 + 0.14 * Math.sin(tMotion * 5.2 + 0.4) + 0.08 * Math.sin(tMotion * 11.8 + 1.9);
        const blueFlk = prefersReduced
          ? 0.70
          : 0.82 + 0.14 * Math.sin(tMotion * 5.8 + 2.7) + 0.08 * Math.sin(tMotion * 12.6 + 0.8);

        redFireLight.position.set(
          burnPositions[0].x - burnScales.x * 0.38,
          burnPositions[0].y + burnScales.x * 0.94,
          burnPositions[0].z + burnScales.x * 0.68
        );
        redFireLight.intensity = 2.9 * redFlk * fireLightScale;

        blueFireLight.position.set(
          burnPositions[1].x + burnScales.y * 0.38,
          burnPositions[1].y + burnScales.y * 0.92,
          burnPositions[1].z + burnScales.y * 0.68
        );
        blueFireLight.intensity = 2.7 * blueFlk * fireLightScale;

        for (let i = 0; i < plumeDefs.length; i++) {
          const pl = plumeDefs[i];
          const origin = burnPositions[pl.slot];
          const rScale = pl.slot === 0 ? burnScales.x : burnScales.y;

          const fx = origin.x + pl.off[0] * rScale;
          const fy = origin.y + pl.off[1] * rScale;
          const fz = origin.z + pl.off[2] * rScale;

          camDirVec.set(camera.position.x - fx, 0, camera.position.z - fz);
          const yaw = Math.atan2(camDirVec.x, camDirVec.z);

          dummyObj.position.set(fx, fy, fz);
          dummyObj.rotation.set(0, yaw, pl.lean);
          dummyObj.scale.set(pl.w * rScale, pl.h * rScale, pl.w * rScale);
          dummyObj.updateMatrix();
          flameMesh.setMatrixAt(i, dummyObj.matrix);
        }
        flameMesh.instanceMatrix.needsUpdate = true;
      }

      // Update subtle tilted micro-debris rock stream (if active)
      if (debrisMesh && DEBRIS_COUNT > 0) {
        const tiltCos = Math.cos(0.28);
        const tiltSin = Math.sin(0.28);
        for (let i = 0; i < DEBRIS_COUNT; i++) {
          const d = debrisItems[i];
          const ang = d.ang + tMotion * d.speed + smoothProgress * 1.25;
          const expand = 1 + smoothPageScroll * 0.42;
          const lx = Math.cos(ang) * d.rx * xSpread * expand;
          const lz = Math.sin(ang) * d.rz;
          const ly = d.yOff + Math.sin(ang * 2.0) * 0.34;

          const px = lx * tiltCos - ly * tiltSin;
          const py = lx * tiltSin + ly * tiltCos + 1.95 * heroWeight + 0.25 * (1 - heroWeight) + portraitLift;
          const pz = lz - 2.9 - smoothPageScroll * 2.4;

          dummyObj.position.set(px, py, pz);
          dummyObj.rotation.set(
            d.rot[0] + tMotion * d.spin[0],
            d.rot[1] + tMotion * d.spin[1],
            d.rot[2] + tMotion * d.spin[2]
          );
          dummyObj.scale.setScalar(d.scale * (isPortrait ? 0.78 : 1.0) * (1 - smoothPageScroll * 0.28));
          dummyObj.updateMatrix();
          debrisMesh.setMatrixAt(i, dummyObj.matrix);
        }
        debrisMesh.instanceMatrix.needsUpdate = true;
      }

      driftLightA.position.set(Math.cos(tMotion * 0.24 + smoothProgress * 3) * 6, 2.6 - smoothProgress * 2.0, 2.8);
      driftLightB.position.set(Math.sin(tMotion * 0.19 + smoothProgress * 3) * 6, -0.8 + smoothProgress * 2.4, 1.8);

      renderer.render(scene, camera);
    }

    function tick(now) {
      rafId = 0;
      if (document.hidden || prefersReduced || fallbackTriggered) return;
      if (lastTime === null) {
        lastTime = now;
      }
      const rawDt = (now - lastTime) / 1000;
      const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(rawDt, 0.05)) : 1 / 60;
      lastTime = now;
      renderOnce(dt);
      if (!fallbackTriggered) {
        rafId = requestAnimationFrame(tick);
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      if (!prefersReduced && !fallbackTriggered && !rafId) {
        lastTime = null;
        rafId = requestAnimationFrame(tick);
      }
    });

    window.addEventListener('xb-theme-change', syncThemeColors);
    window.addEventListener('resize', handleResize);

    syncThemeColors();
    handleResize();

    scrollProgress = computeScrollProgress();
    smoothProgress = scrollProgress;
    smoothPageScroll = computeActualPageScroll();

    // Render frame 0 synchronously so hero canvas is immediately populated and shader errors surface now
    renderOnce(0);

    if (fallbackTriggered || gl.isContextLost()) {
      failToFallback('Initial WebGL render failed; switching to static fallback.');
      return null;
    }

    if (!prefersReduced) {
      lastTime = null;
      rafId = requestAnimationFrame(tick);
    }

    return { setPreviewFormation, syncThemeColors, pulseHorizon, setButtonFocus, clearButtonFocus, pulseButton };
  } catch (err) {
    failToFallback('Unexpected error during WebGL scene setup; switching to static fallback.', err);
    return null;
  }
}
