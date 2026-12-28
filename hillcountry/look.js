// How the Hill Country is lit: textured surfaces, baked sun and corner shading, lamps,
// light shafts, dust in the air, leaves, glow and film color.
//
// The approach is inspired by Abyssal Garden by Maksymilian Dendura
// (https://github.com/Noniv/abyssal-garden). No code was copied, and nothing here is wet.
import * as T from './three.min.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ===== Surface texture: rg = slope, b = height, a = soft blotches. It repeats without a seam =====
function makeDetail(n = 256) {
    const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const noise = (u, v, per, s) => {
        const x = u * per, y = v * per, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), w = k => ((k % per) + per) % per;
        const top = hash(w(i), w(j), s) * (1 - p) + hash(w(i + 1), w(j), s) * p, low = hash(w(i), w(j + 1), s) * (1 - p) + hash(w(i + 1), w(j + 1), s) * p;
        return top * (1 - q) + low * q;
    };
    const fbm = (u, v, per, s, count) => { let a = 0.5, sum = 0, all = 0; for (let k = 0; k < count; k++) { sum += a * noise(u, v, per, s + k); all += a; per *= 2; a *= 0.5; } return sum / all; };
    const h = new Float32Array(n * n), blot = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = x / n, v = y / n, i = y * n + x;
        const grain = fbm(u, v, 6, 1, 5), crack = Math.min(1, Math.abs(fbm(u, v, 4, 20, 4) * 2 - 1) * 9), pit = noise(u, v, 48, 40);
        h[i] = grain * 0.72 + crack * 0.2 + (pit > 0.75 ? -0.1 : 0) + 0.04;
        blot[i] = smooth(0.25, 0.75, fbm(u, v, 3, 60, 4));
    }
    const out = new Uint8Array(n * n * 4), at = (x, y) => h[((y + n) % n) * n + (x + n) % n];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        out[i] = clamp(128 + (at(x + 1, y) - at(x - 1, y)) * 700, 0, 255);
        out[i + 1] = clamp(128 + (at(x, y + 1) - at(x, y - 1)) * 700, 0, 255);
        out[i + 2] = clamp(h[y * n + x] * 255, 0, 255);
        out[i + 3] = blot[y * n + x] * 255;
    }
    const t = new T.DataTexture(out, n, n);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
}

// ===== Numbers every shader shares =====
const blank = () => { const t = new T.DataTexture(new Uint8Array([0, 255, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
export const LIGHT = {
    uTime: { value: 0 }, uBend: { value: 0 },
    hcDetail: { value: makeDetail() },
    hcBake: { value: blank() },              // r = height the shadow reaches, g = openness, b = contact shadow
    hcLamp: { value: blank() },              // rgb = lamplight, a = the lamps that wait for the power company
    hcMap: { value: new T.Vector4(0, 0, 1, 1) }, // world position to texture position
    hcSunDir: { value: new T.Vector3(0.5, 0.8, 0.3) },
    hcSunColor: { value: new T.Color() },
    hcLow: { value: new T.Color() }, hcHigh: { value: new T.Color() },
    hcDapple: { value: 0 }, hcPower: { value: 0 }, hcLampUp: { value: 1 },
    hcCam: { value: new T.Vector3() }
};
const DECLARE = `
    uniform float uTime; uniform float uBend; uniform sampler2D hcDetail; uniform sampler2D hcBake; uniform sampler2D hcLamp; uniform vec4 hcMap;
    uniform vec3 hcSunDir; uniform vec3 hcSunColor; uniform vec3 hcLow; uniform vec3 hcHigh; uniform float hcDapple; uniform float hcPower; uniform float hcLampUp;\n`;
// Works anywhere in the air, not just on surfaces, so the light shafts use it too
const MAZE_LIGHT = `
    vec4 hcBakeAt(vec3 p) { return texture2D(hcBake, (p.xz + hcMap.xy) * hcMap.zw); }
    float hcSunAt(vec3 p, float reach, float soft) {
        vec2 q = p.xz - hcSunDir.xz * (p.y / hcSunDir.y);
        float leaf = texture2D(hcDetail, q * 0.085 + uTime * 0.0035).b * 0.6 + texture2D(hcDetail, q.yx * 0.19 - uTime * 0.005).b * 0.4;
        return smoothstep(-0.1, soft, p.y - reach * 8.0) * mix(1.0, smoothstep(0.4, 0.58, leaf) * 1.25, hcDapple);
    }
    vec3 hcLampAt(vec3 p) {
        vec4 l = texture2D(hcLamp, (p.xz + hcMap.xy) * hcMap.zw);
        float up = (p.y - 2.3) / 1.7;
        return (l.rgb * hcLampUp + l.a * hcPower * vec3(1.0, 0.72, 0.36)) * 1.9 * exp(-up * up);
    }`;

// ===== Surfaces =====
// bend: leans with the maze and uses its baked light. detail: texture repeats per meter.
// bump, gloss, flesh: 0 to 1. bevel: soft edges on boxes. leaf: thin, lit from behind, moved by wind.
export function surface(material, { bend = false, detail = 0, bump = 0.5, gloss = 0, flesh = 0, bevel = false, leaf = false } = {}) {
    const lit = material.isMeshLambertMaterial, f = v => Number(v).toFixed(3);
    material.customProgramCacheKey = () => ['hc', bend, detail, bump, gloss, flesh, bevel, leaf, lit].join();
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, LIGHT);
        let v = shader.vertexShader, s = shader.fragmentShader;
        const vary = lit ? 'varying vec3 hcP; varying vec3 hcN; varying vec3 hcW; varying vec3 hcWN; varying vec3 hcB; varying vec3 hcS;\n' : '';
        v = DECLARE + vary + v.replace('#include <project_vertex>', `
            #include <project_vertex>
            vec4 hc = vec4(transformed, 1.0);
            ${lit ? 'vec3 hcn = objectNormal; hcB = position; hcS = vec3(1.0);' : ''}
            #ifdef USE_INSTANCING
                hc = instanceMatrix * hc;
                ${lit ? `mat3 hcI = mat3(instanceMatrix); vec3 hcQ = max(vec3(dot(hcI[0], hcI[0]), dot(hcI[1], hcI[1]), dot(hcI[2], hcI[2])), 1e-8);
                hcn = hcI * (hcn / hcQ); hcS = sqrt(hcQ);` : ''}
            #endif
            ${lit ? 'hcP = hc.xyz; hcN = hcn;' : ''}
            hc = modelMatrix * hc;
            ${lit ? 'hcW = hc.xyz; hcWN = normalize(mat3(modelMatrix) * hcn);' : ''}
            ${leaf ? 'hc.xz += vec2(sin(uTime * 1.6 + hc.x * 0.7 + hc.z * 0.5), cos(uTime * 1.3 + hc.z * 0.8)) * 0.045 * uv.y * length(vec3(instanceMatrix[1]));' : ''}
            ${bend ? `float hcY = max(hc.y, 0.0) * uBend * 0.12;
            hc.x += hcY * sin(hc.z * 0.21 + uTime * 0.4);
            hc.z += hcY * cos(hc.x * 0.19 + uTime * 0.31);` : ''}
            mvPosition = viewMatrix * hc;
            gl_Position = projectionMatrix * mvPosition;`);
        if (lit) {
            // Lighting needs the leaning position too, or the haze and shine slide around
            v = v.replace('#include <fog_vertex>', 'vViewPosition = -mvPosition.xyz;\n#include <fog_vertex>');
            s = DECLARE + vary + 'uniform mat3 normalMatrix;\n' + MAZE_LIGHT + `
                vec3 hcTilt(vec3 p, vec3 w, out vec2 look) { // the same texture from three sides
                    vec4 a = texture2D(hcDetail, p.zy), b = texture2D(hcDetail, p.xz), c = texture2D(hcDetail, p.xy);
                    look = a.ba * w.x + b.ba * w.y + c.ba * w.z;
                    vec3 x = a.rgb * 2.0 - 1.0, y = b.rgb * 2.0 - 1.0, z = c.rgb * 2.0 - 1.0;
                    return vec3(0.0, x.y, x.x) * w.x + vec3(y.x, 0.0, y.y) * w.y + vec3(z.x, z.y, 0.0) * w.z;
                }
            ` + s.replace('#include <normal_fragment_maps>', `
                #include <normal_fragment_maps>
                float hcCave = 1.0, hcFar = length(vViewPosition);
                ${detail ? `{
                    vec3 w = pow(abs(normalize(hcN)), vec3(4.0)); w /= w.x + w.y + w.z;
                    vec2 a, b;
                    vec3 t = hcTilt(hcP * ${f(detail)}, w, a) + hcTilt(hcP * ${f(detail * 4.3)}, w, b) * 0.6 * smoothstep(16.0, 3.0, hcFar);
                    normal = normalize(normal - normalMatrix * t * ${f(bump)});
                    float h = a.x * 0.65 + b.x * 0.35;
                    diffuseColor.rgb *= mix(1.0, 0.45 + 1.0 * h, ${f(Math.min(1, bump * 1.3))}) * mix(vec3(0.90, 0.93, 1.0), vec3(1.08, 1.04, 0.96), a.y);
                    hcCave = mix(1.0, smoothstep(0.1, 0.55, h), ${f(bump * 0.7)});
                }` : ''}
                ${bevel ? `{
                    vec3 e = 0.5 * hcS - abs(hcB) * hcS;
                    float w = clamp(min(hcS.x, min(hcS.y, hcS.z)) * 0.22, 0.004, 0.05);
                    vec3 k = smoothstep(w, 0.0, e);
                    float worn = clamp(k.x + k.y + k.z - 1.0, 0.0, 1.0), near = smoothstep(w * 1.2, w * 0.3, length(fwidth(hcP)));
                    float lift = -worn * worn * w * 0.8;
                    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
                    float det = dot(sx, r1);
                    vec3 g = sign(det) * (dFdx(lift) * r1 + dFdy(lift) * r2);
                    normal = normalize(mix(normal, normalize(abs(det) * normal - g + 1e-9), near));
                    diffuseColor.rgb *= 1.0 + 0.3 * worn * near;
                }` : ''}`)
                .replace('#include <lights_fragment_end>', `
                #include <lights_fragment_end>
                vec3 hcV = normalize(vViewPosition), hcNW = normalize((vec4(normal, 0.0) * viewMatrix).xyz), hcVW = (vec4(hcV, 0.0) * viewMatrix).xyz;
                float hcSunny = 1.0, hcOpen = hcCave;
                ${bend ? `
                vec3 hcOut = hcW + normalize(hcWN) * 0.2;
                vec4 hcK = hcBakeAt(hcOut);
                hcSunny = hcSunAt(hcOut, hcK.r, 0.28);
                hcOpen *= mix(mix(0.3, 1.0, smoothstep(0.35, 0.95, hcK.g)), mix(0.72, 1.0, hcK.g), smoothstep(0.0, 2.6, hcW.y));
                hcOpen *= 1.0 - 0.75 * hcK.b * smoothstep(0.7, 0.0, hcW.y);
                reflectedLight.indirectDiffuse += diffuseColor.rgb * hcLampAt(hcW + hcNW * 0.45) * mix(0.6, 1.0, hcOpen);` : ''}
                reflectedLight.directDiffuse *= hcSunny;
                reflectedLight.indirectDiffuse *= hcOpen;
                ${flesh ? `{ // light goes a little way in and comes out red
                    float wrap = dot(hcNW, hcSunDir);
                    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.24, 0.13) * hcSunColor * hcSunny * ${f(flesh * 0.4)} * smoothstep(-0.5, 0.1, wrap) * smoothstep(0.6, 0.0, wrap);
                }` : ''}
                ${leaf ? 'reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.2, 0.5) * hcSunColor * hcSunny * 0.4 * pow(max(dot(-hcVW, hcSunDir), 0.0), 2.0) * hcOpen;' : ''}
                ${gloss ? `{
                    vec3 half_ = normalize(hcVW + hcSunDir), r = reflect(-hcVW, hcNW);
                    float edge = pow(1.0 - max(dot(hcNW, hcVW), 0.0), 4.0);
                    totalEmissiveRadiance += hcSunColor * hcSunny * pow(max(dot(hcNW, half_), 0.0), ${f(18 + gloss * 70)}) * ${f(gloss * 0.7)} * step(0.0, dot(hcNW, hcSunDir));
                    totalEmissiveRadiance += (mix(hcLow, hcHigh, smoothstep(0.0, 0.8, r.y)) * smoothstep(-0.3, 0.5, r.y)${bend ? ' + hcLampAt(hcW + r * 1.1) * 0.6' : ''}) * hcOpen * ${f(gloss)} * (0.05 + 0.7 * edge);
                }` : ''}`);
        }
        shader.vertexShader = v;
        shader.fragmentShader = s;
    };
    return material;
}

// Distance haze that starts gently, in place of a straight fade
T.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
    float fogFactor = 1.0 - exp(-pow(vFogDepth / fogFar * 1.5, 1.7));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`;

// ===== Baked light for the maze =====
// Works like a map seen from above. For each point it stores how high the shadow reaches there,
// so one small picture lights the floors, the walls, the characters and the air.
export function bakeMaze({ S, cols, rows, isOpen, wallHeight, things, lamps, sun }) {
    const K = 10, W = (cols + 2) * K, H = (rows + 2) * K, m = S / K; // K points per square, one square of margin
    const cell = i => Math.floor(i / K) - 1;
    const tall = new Float32Array(W * H), open = new Float32Array(W * H), out = new Uint8Array(W * H * 4), lamp = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = cell(x), r = cell(y), i = y * W + x;
        open[i] = isOpen(c, r) ? 1 : 0;
        tall[i] = open[i] ? 0 : wallHeight(c, r);
    }
    const flat = Math.hypot(sun.x, sun.z), sx = sun.x / flat, sz = sun.z / flat, rise = sun.y / flat;
    const people = new Float32Array(W * H);
    const spot = (x, z) => [(x / S + 1.5) * K, (z / S + 1.5) * K];
    for (const t of things) {
        const [px, py] = spot(t.x, t.z), reach = Math.ceil(t.r * 2.2 / m);
        for (let y = Math.max(0, py - reach | 0); y <= Math.min(H - 1, py + reach); y++) for (let x = Math.max(0, px - reach | 0); x <= Math.min(W - 1, px + reach); x++) {
            const d = Math.hypot(x + 0.5 - px, y + 0.5 - py) * m, i = (y * W + x);
            if (d < t.r * 0.8 && t.h) people[i] = t.h;
            out[i * 4 + 2] = Math.max(out[i * 4 + 2], 255 * Math.exp(-((d / t.r) ** 2)));
        }
    }
    const steps = Math.ceil(5 / rise / m);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let top = 0;
        for (let n = 0; n <= steps; n++) {
            const u = x + sx * n | 0, w = y + sz * n | 0;
            if (u < 0 || w < 0 || u >= W || w >= H) break;
            const j = w * W + u, fall = n * m * rise;
            if (tall[j] - fall > top) top = tall[j] - fall;
            if (n * m > 0.9 && people[j] - fall > top) top = people[j] - fall;
        }
        out[(y * W + x) * 4] = clamp(top / 8 * 255, 0, 255);
    }
    // Openness: blur the floor plan, so edges and corners read darker
    let a = open, b = new Float32Array(W * H);
    for (let pass = 0; pass < 2; pass++) {
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let q = 0; for (let k = -3; k <= 3; k++) q += a[clamp(y + dy * k, 0, H - 1) * W + clamp(x + dx * k, 0, W - 1)]; b[y * W + x] = q / 7; }
            [a, b] = [b, a === open ? new Float32Array(W * H) : a];
        }
    }
    for (let i = 0; i < W * H; i++) { out[i * 4 + 1] = a[i] * 255; out[i * 4 + 3] = 255; }
    const glow = new Float32Array(W * H * 4), c = new T.Color();
    for (const l of lamps) {
        const [px, py] = spot(l.x, l.z), reach = 5.4 / m;
        c.set(l.color);
        for (let y = Math.max(0, py - reach | 0); y <= Math.min(H - 1, py + reach); y++) for (let x = Math.max(0, px - reach | 0); x <= Math.min(W - 1, px + reach); x++) {
            const d = Math.hypot(x + 0.5 - px, y + 0.5 - py) * m;
            if (d > 5.4) continue;
            let clear = 1; // walls block lamps
            for (let n = 1; n < 12 && clear; n++) { const u = px + (x - px) * n / 13 | 0, w = py + (y - py) * n / 13 | 0; if (!open[w * W + u]) clear = 0; }
            if (!clear) continue;
            const v = l.power / (1 + (d / 1.1) ** 2) * (1 - (d / 5.4) ** 2), i = (y * W + x) * 4;
            if (l.wired) glow[i + 3] += v; else { glow[i] += v * c.r; glow[i + 1] += v * c.g; glow[i + 2] += v * c.b; }
        }
    }
    for (let i = 0; i < glow.length; i++) lamp[i] = clamp(glow[i] * 255, 0, 255);
    for (const [name, data] of [['hcBake', out], ['hcLamp', lamp]]) {
        const t = new T.DataTexture(data, W, H);
        t.magFilter = t.minFilter = T.LinearFilter;
        t.needsUpdate = true;
        LIGHT[name].value = t;
    }
    LIGHT.hcMap.value.set(1.5 * S, 1.5 * S, 1 / ((cols + 2) * S), 1 / ((rows + 2) * S));
    LIGHT.hcSunDir.value.copy(sun).normalize();
}

// ===== Leaves, grass and flowers =====
function blades(list) { // each: x, z, height, width, lean x, lean z, turn
    const pos = [], uv = [], nor = [], index = [];
    for (const [x, z, h, w, lx, lz, turn] of list) {
        const cx = Math.cos(turn) * w / 2, cz = Math.sin(turn) * w / 2, n = pos.length / 3;
        for (const [k, wide] of [[0, 0.55], [0.5, 1], [1, 0]]) for (const side of wide ? [-1, 1] : [0]) {
            pos.push(x + cx * wide * side + lx * k * k, h * k, z + cz * wide * side + lz * k * k);
            uv.push(side * 0.5 + 0.5, k);
            const nx = -Math.sin(turn) + Math.cos(turn) * side * 0.5, nz = Math.cos(turn) + Math.sin(turn) * side * 0.5;
            nor.push(nx * 0.6, 0.8, nz * 0.6);
        }
        index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    return g;
}
const spread = (n, make) => Array.from({ length: n }, (_, i) => make(i, i * 2.4));
export const PLANT = {
    // A spray of leaves, pointing along +y
    leaf: blades([[0, 0, 1, 0.42, 0, 0.25, 0.2], [0.08, 0, 0.8, 0.36, 0.5, 0.1, 1.2], [-0.08, 0, 0.8, 0.36, -0.5, 0.1, -0.9], [0, 0.05, 0.6, 0.34, 0.1, 0.5, 2.2]]),
    // Cypress needles hang and feather
    needle: blades(spread(6, (i, a) => [0, 0, 0.7 + (i % 3) * 0.2, 0.14, Math.cos(a) * 0.55, Math.sin(a) * 0.55, a])),
    grass: blades(spread(7, (i, a) => [Math.cos(a) * 0.12 * (i % 3), Math.sin(a) * 0.12 * (i % 3), 0.6 + (i * 3 % 5) * 0.1, 0.05, Math.cos(a) * 0.28, Math.sin(a) * 0.28, a]))
};
export const PETALS = (() => { // a spike of small blossoms, white at the tip like a real bluebonnet
    const pos = [], nor = [], uv = [], color = [], index = [], petal = new T.IcosahedronGeometry(1, 0);
    const p = petal.attributes.position;
    for (let i = 0; i < 17; i++) {
        const k = i / 16, a = i * 2.4, r = 0.12 * (1 - k * 0.75), n = pos.length / 3, s = 0.075 * (1 - k * 0.45);
        for (let j = 0; j < p.count; j++) {
            const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
            pos.push(Math.cos(a) * r + x * s, 0.36 + k * 0.62 + y * s * 0.8, Math.sin(a) * r + z * s);
            nor.push(Math.cos(a) * 0.7 + x * 0.4, 0.7 + y * 0.4, Math.sin(a) * 0.7 + z * 0.4);
            uv.push(0.5, 0.4 + k * 0.6);
            const w = k > 0.8 ? 6 : 0.75 + (i % 3) * 0.2; // the tint is multiplied, so past 1 it washes out to white
            color.push(k > 0.8 ? w * 1.4 : w, k > 0.8 ? w : w, k > 0.8 ? 1.6 : 1);
            index.push(n + j);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    return g;
})();

// list: [position, rotation (quaternion), scale, color]
export function plant(shape, list, { bend = false, shadow = false } = {}) {
    const blossom = shape === 'petals';
    const mesh = new T.InstancedMesh(blossom ? PETALS : PLANT[shape], surface(new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: blossom }), { bend, leaf: true }), list.length);
    const m = new T.Matrix4(), s = new T.Vector3(), c = new T.Color();
    list.forEach(([p, q, k, color], i) => { mesh.setMatrixAt(i, m.compose(p, q, s.setScalar(k))); mesh.setColorAt(i, c.set(color)); });
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    return mesh;
}
// Turns +y to face a direction, with a random spin
const UP = new T.Vector3(0, 1, 0), spinner = new T.Quaternion();
export const aim = (dir, spin) => new T.Quaternion().setFromUnitVectors(UP, dir).multiply(spinner.setFromAxisAngle(UP, spin));

// ===== Dust, embers and fireflies =====
export function makeMotes(count) {
    const seed = new Float32Array(count * 3), more = new Float32Array(count);
    for (let i = 0; i < count; i++) { seed.set([Math.random(), Math.random(), Math.random()], i * 3); more[i] = Math.random(); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(seed, 3));
    g.setAttribute('more', new T.BufferAttribute(more, 1));
    const own = { color: { value: new T.Color('#ffe2a8') }, drop: { value: 0 }, live: { value: 0 }, size: { value: 1 }, amount: { value: 1 }, tall: { value: 900 }, baked: { value: 1 } };
    const points = new T.Points(g, new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...LIGHT, ...own },
        vertexShader: DECLARE + MAZE_LIGHT + `
            attribute float more; varying float a;
            uniform float drop; uniform float live; uniform float size; uniform float amount; uniform float tall; uniform float baked; uniform vec3 hcCam;
            void main() {
                vec3 room = vec3(15.0, 4.6, 15.0);
                vec3 p = position * room + vec3(uTime * 0.12 * (more - 0.3), uTime * drop * (0.5 + more), uTime * 0.09 * (0.6 - more));
                p.xz += 0.5 * vec2(sin(uTime * 0.5 + more * 40.0), cos(uTime * 0.43 + more * 70.0));
                p.y += 0.25 * sin(uTime * 0.7 + more * 90.0);
                p = vec3(mod(p.x - hcCam.x, room.x) + hcCam.x - 7.5, mod(p.y, room.y) + 0.1, mod(p.z - hcCam.z, room.z) + hcCam.z - 7.5);
                if (baked < 0.5) p.y += hcCam.y - 3.0;
                float sun = baked > 0.5 ? hcSunAt(p, hcBakeAt(p).r, 0.3) : 0.8;
                float shine = baked > 0.5 ? dot(hcLampAt(p), vec3(0.4)) : 0.0;
                float blink = pow(max(sin(uTime * (0.7 + more) + more * 60.0), 0.0), 3.0);
                vec4 v = viewMatrix * vec4(p, 1.0);
                a = mix(0.1 + 0.9 * sun + shine, blink * 1.7, live) * amount * smoothstep(7.4, 5.0, length(p.xz - hcCam.xz)) * smoothstep(0.35, 1.1, -v.z);
                gl_Position = projectionMatrix * v;
                gl_PointSize = clamp(size * (0.5 + more) * tall * 0.016 / max(-v.z, 0.3), 1.0, 26.0);
            }`,
        fragmentShader: `varying float a; uniform vec3 color;
            void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(color * a, 1.0) * (exp(-d * d * 4.5) - 0.011) * step(d, 1.0);
            #include <colorspace_fragment>
            }`
    }));
    points.frustumCulled = false;
    return Object.assign(points, { own });
}

// Ragged cloud: the texture bent by itself, at several sizes
export const CLOUD = `
    float cloudAt(vec2 p) {
        vec2 q = p + (vec2(texture2D(hcDetail, p * 0.07 + 0.31).b, texture2D(hcDetail, p.yx * 0.07 + 0.67).b) - 0.5) * 1.6;
        q += (vec2(texture2D(hcDetail, q * 0.31).b, texture2D(hcDetail, q.yx * 0.31 + 0.5).b) - 0.5) * 0.45;
        return texture2D(hcDetail, q * 0.045 + uTime * 0.0011).b * 0.62 + texture2D(hcDetail, q * 0.16 - uTime * 0.0016).b * 0.26 + texture2D(hcDetail, q * 0.6).b * 0.12;
    }`;

// ===== The sky over the maze: haze, drifting cloud, and stars when it is dark =====
export function makeDome() {
    return new T.Mesh(new T.SphereGeometry(120, 24, 16), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, fog: false, uniforms: { ...LIGHT, cloud: { value: 0.5 }, stars: { value: 0 } },
        vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: DECLARE + CLOUD + `varying vec3 d; uniform float cloud; uniform float stars;
            void main() {
                vec3 v = normalize(d);
                vec3 c = mix(hcLow, hcHigh, smoothstep(0.02, 0.5, v.y));
                vec2 p = v.xz / (v.y + 0.18);
                float n = cloudAt(p);
                float puff = smoothstep(0.42, 0.75, n) * smoothstep(0.02, 0.35, v.y);
                float s = max(dot(v, hcSunDir), 0.0);
                c = mix(c, mix(hcLow * 0.75 + hcHigh * 0.25, hcSunColor * 0.3 + hcLow * 0.45, 0.25 + 0.75 * n), puff * cloud);
                c += hcSunColor * (pow(s, 12.0) * 0.07 + pow(s, 120.0) * 0.5);
                vec2 g = p * 26.0, i = floor(g); vec2 o = g - i - 0.5;
                float h = fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5);
                c += vec3(0.8, 0.88, 1.0) * stars * step(0.93, h) * smoothstep(0.16, 0.0, length(o + (fract(h * 91.0) - 0.5) * 0.6)) * (0.6 + 0.4 * sin(uTime * 2.0 + h * 900.0)) * smoothstep(0.1, 0.4, v.y);
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`
    }));
}

// ===== Finishing: light shafts, glow and film color =====
// level 2 = computers, 1 = phones, 0 = plain drawing for anything that struggles
export function makeFinish(renderer, level) {
    if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) level = 0;
    const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new T.BufferGeometry();
    tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const quad = new T.Mesh(tri), stage = new T.Scene();
    quad.frustumCulled = false;
    stage.add(quad);
    const VERT = 'varying vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const pass = (uniforms, fragmentShader) => new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: 'varying vec2 at;\n' + fragmentShader, depthTest: false, depthWrite: false });
    const target = (depth = false) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: depth, samples: depth ? 4 : 0, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    const full = target(true), rays = target(), soft = target(), down = [], up = [];
    full.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    for (let i = 0; i < 5; i++) { down.push(target()); up.push(target()); }

    const back = { value: new T.Matrix4() }, shaft = { value: 0 }, haze = { value: 1 }, tick = { value: 0 }, spot = { value: new T.Vector3() };
    const NOISE = 'float ign(vec2 p) { return fract(52.98 * fract(dot(p, vec2(0.0671, 0.00584)))); }\n';
    const mazeRays = pass({ ...LIGHT, deep: { value: full.depthTexture }, back, shaft, haze }, DECLARE + MAZE_LIGHT + NOISE + `
        uniform sampler2D deep; uniform mat4 back; uniform vec3 hcCam; uniform float shaft; uniform float haze;
        void main() {
            vec4 e = back * vec4(at * 2.0 - 1.0, texture2D(deep, at).r * 2.0 - 1.0, 1.0);
            vec3 ray = e.xyz / e.w - hcCam;
            float far = length(ray); ray /= far;
            far = min(far, ray.y > 0.0 ? min(26.0, (5.4 - hcCam.y) / max(ray.y, 0.001)) : 26.0);
            float toward = max(dot(ray, hcSunDir), 0.0), j = ign(gl_FragCoord.xy);
            vec3 sum = vec3(0.0);
            const int N = ${level > 1 ? 26 : 14};
            for (int i = 0; i < N; i++) {
                float a = (float(i) + j) / float(N), t = far * a * a, w = 2.0 * a * far / float(N);
                vec3 p = hcCam + ray * t;
                float thick = (0.65 + 0.7 * texture2D(hcDetail, p.xz * 0.06 + p.y * 0.05 + uTime * 0.006).a) * smoothstep(5.4, 3.2, p.y);
                vec3 lit = hcSunColor * shaft * hcSunAt(p, hcBakeAt(p).r, 0.3) * (0.35 + 2.2 * toward * toward * toward) + hcLampAt(p) * 0.9;
                sum += lit * thick * w * exp(-t * 0.06);
            }
            gl_FragColor = vec4(sum * 0.017 * haze, 1.0);
        }`);
    // Outdoors, light streams from the sun past whatever stands in front of it
    const skyRays = pass({ deep: { value: full.depthTexture }, spot, shaft, tint: LIGHT.hcSunColor }, NOISE + `
        uniform sampler2D deep; uniform vec3 spot; uniform float shaft; uniform vec3 tint;
        void main() {
            vec2 go = (spot.xy - at) * 0.85 / 22.0, p = at + go * ign(gl_FragCoord.xy);
            float sum = 0.0;
            for (int i = 0; i < 22; i++) { sum += step(0.99999, texture2D(deep, clamp(p, 0.001, 0.999)).r) * (1.0 - float(i) / 30.0); p += go; }
            gl_FragColor = vec4(tint * sum / 22.0 * shaft * spot.z * exp(-length(spot.xy - at) * 1.5), 1.0);
        }`);
    const tex = { value: null }, px = { value: new T.Vector2() }, add = { value: null }, first = { value: 0 };
    const FOUR = 'uniform sampler2D tex; uniform vec2 px; vec4 four(float k) { return 0.25 * (texture2D(tex, at + px * vec2(-k, -k)) + texture2D(tex, at + px * vec2(k, -k)) + texture2D(tex, at + px * vec2(-k, k)) + texture2D(tex, at + px * vec2(k, k))); }\n';
    const blur = pass({ tex, px }, FOUR + 'void main() { gl_FragColor = 0.5 * (four(1.0) + four(2.2)); }');
    const shrink = pass({ tex, px, first }, FOUR + `uniform float first;
        void main() { vec4 c = four(1.0); c = c.r + c.g + c.b >= 0.0 ? min(c, vec4(8.0)) : vec4(0.0); float l = max(c.r, max(c.g, c.b)); gl_FragColor = first > 0.5 ? c * (0.03 + smoothstep(0.75, 1.5, l)) : c; }`);
    const grow = pass({ tex, px, add }, FOUR + 'uniform sampler2D add; void main() { gl_FragColor = four(0.75) + texture2D(add, at); }');
    const last = pass({ tex, rays: { value: soft.texture }, glow: { value: null }, tick, lift: { value: new T.Color(0, 0, 0) } }, NOISE + `
        uniform sampler2D tex; uniform sampler2D rays; uniform sampler2D glow; uniform float tick; uniform vec3 lift;
        void main() {
            vec3 c = texture2D(tex, at).rgb + texture2D(rays, at).rgb + texture2D(glow, at).rgb * 0.16;
            vec2 o = at - 0.5;
            c *= 1.06 - dot(o, o) * 0.75;
            c = mix(c, 0.55 + 0.45 * (1.0 - exp(-(c - 0.55) / 0.45)), step(0.55, c)); // bright parts roll off, like film
            c += 0.35 * max(max(c.r, max(c.g, c.b)) - 0.93, 0.0) * 14.0 * (1.0 - c) * c.g; // the hottest parts go toward white
            float l = dot(c, vec3(0.21, 0.72, 0.07));
            c = max(mix(vec3(l), c, 1.1) + lift * (1.0 - l) * 0.02, 0.0);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
            vec3 s = clamp(gl_FragColor.rgb, 0.0, 1.0);
            s = mix(s, s * s * (3.0 - 2.0 * s), 0.3);
            gl_FragColor.rgb = s + (ign(gl_FragCoord.xy + tick) - 0.5) / 90.0;
        }`);
    const run = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(stage, flat); };
    const view = new T.Vector3();

    return {
        get level() { return level; }, set level(v) { level = v; },
        target: full,
        size() {
            const s = renderer.getDrawingBufferSize(new T.Vector2()), w = Math.max(2, s.x), h = Math.max(2, s.y), r = level > 1 ? 2 : 3;
            full.setSize(w, h);
            rays.setSize(Math.ceil(w / r), Math.ceil(h / r));
            soft.setSize(Math.ceil(w / r), Math.ceil(h / r));
            for (let i = 0; i < 5; i++) for (const t of [down[i], up[i]]) t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)));
        },
        // kind: 'maze', 'sky' or 'plain'. strength: how thick the light shafts are
        draw(scene, camera, kind, strength) {
            LIGHT.hcCam.value.copy(camera.position);
            if (!level) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
            renderer.setRenderTarget(full);
            renderer.render(scene, camera);
            shaft.value = strength;
            tick.value = (tick.value + 5.3) % 97;
            if (kind === 'maze') { back.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); run(mazeRays, rays); }
            else if (kind === 'sky') {
                view.copy(LIGHT.hcSunDir.value).transformDirection(camera.matrixWorldInverse);
                const front = smooth(0.05, 0.35, -view.z);
                view.copy(LIGHT.hcSunDir.value).multiplyScalar(300).add(camera.position).project(camera);
                spot.value.set(view.x * 0.5 + 0.5, view.y * 0.5 + 0.5, front);
                run(skyRays, rays);
            } else { renderer.setRenderTarget(rays); renderer.clear(); }
            const feed = t => { tex.value = t.texture; px.value.set(1 / t.width, 1 / t.height); };
            feed(rays); run(blur, soft);
            let from = full;
            for (let i = 0; i < 5; i++) { feed(from); first.value = i ? 0 : 1; run(shrink, down[i]); from = down[i]; }
            for (let i = 3; i >= 0; i--) { feed(from); add.value = down[i].texture; run(grow, up[i]); from = up[i]; }
            last.uniforms.glow.value = from.texture;
            tex.value = full.texture;
            run(last, null);
        }
    };
}
