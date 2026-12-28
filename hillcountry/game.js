// The Hill Country: a river, a fall, and a maze through the life of Lyndon Johnson.
// Started by door.js. The words live in story.js, and three.min.js is the 3D library.
import * as T from './three.min.js';
import { STORY } from './story.js';
import { makeCreature } from './creatures.js';
import { startBattle, buttonFor } from './battles.js';
import { LIGHT, CLOUD, surface, bakeMaze, plant, aim, makeMotes, makeDome, makeFinish } from './look.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Random numbers that come out the same every visit, so the maze never changes
function seeded(a) {
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ===== Building blocks =====
// A round thing with dents, and a slab of limestone. Matching points move together, so there are no cracks
function reshape(g, move) {
    const p = g.attributes.position, v = new T.Vector3(), sum = new Map();
    for (let i = 0; i < p.count; i++) { move(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
    const n = g.attributes.normal, key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(3)).join();
    for (let i = 0; i < p.count; i++) { const k = key(i); if (!sum.has(k)) sum.set(k, new T.Vector3()); sum.get(k).add(v.fromBufferAttribute(n, i)); }
    for (let i = 0; i < p.count; i++) { v.copy(sum.get(key(i))).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    return g;
}
const ripple = (v, f) => Math.sin(v.x * f + 1) * Math.sin(v.y * f * 1.1 + 2) * Math.sin(v.z * f * 0.9 + 0.5) + 0.5 * Math.sin((v.x + v.y - v.z) * f * 1.7);
function lumpy(level, much, f) { return reshape(new T.IcosahedronGeometry(0.5, level), v => v.multiplyScalar(1 + much * ripple(v, f * 2))); }
function rocky() {
    return reshape(new T.BoxGeometry(1, 1, 1, 6, 3, 6), v => {
        const round = Math.pow(v.x ** 6 + v.z ** 6 + v.y ** 6, 1 / 6) / Math.max(0.001, Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)));
        v.multiplyScalar(1 / round * (1 + 0.07 * ripple(v, 7)));
    });
}
const GEO = {
    box: new T.BoxGeometry(1, 1, 1),
    cyl: new T.CylinderGeometry(0.5, 0.5, 1, 18),
    tube: new T.CylinderGeometry(0.5, 0.5, 1, 20, 1, true),
    cone: new T.ConeGeometry(0.5, 1, 14),
    blob: lumpy(2, 0.16, 5),
    bush: lumpy(1, 0.2, 4),
    rock: rocky(),
    ball: new T.SphereGeometry(0.5, 22, 15),
    ring: new T.TorusGeometry(0.5, 0.06, 8, 36),
    quad: new T.PlaneGeometry(1, 1),
    roof: new T.CylinderGeometry(0.5774, 0.5774, 1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI)
};

// The maze sways. Every material used in it gets this bend, and the maze's light with it.
// look.js has the details.
const sway = (material, style = {}) => surface(material, { ...style, bend: true });
const WOOD = { detail: 1.3, bump: 0.2, gloss: 0.25 };             // most things in the maze
const FLESHY = { detail: 2.1, bump: 0.2, gloss: 0.4, flesh: 0.8 }; // most people in it
const FIELD = { detail: 0.7, bump: 0.6, gloss: 0 };                // the riverbank

// A Kit collects simple shapes and draws all the matching ones together, which phones like
class Kit {
    constructor(bend = false, glow = false, style = bend ? WOOD : FIELD) {
        this.style = style;
        this.parts = {};
        this.bend = bend;
        this.glow = glow;
        this.at = new T.Matrix4();
    }
    place(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) {
        this.at.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(s, s, s));
        return this;
    }
    add(shape, color, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
        const m = new T.Matrix4().compose(new T.Vector3(x, y, z),
            new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
        (this.parts[shape] ||= []).push([m.premultiply(this.at), new T.Color(color)]);
        return this;
    }
    build(parent) {
        const group = new T.Group();
        for (const [shape, list] of Object.entries(this.parts)) {
            const options = { side: shape === 'quad' || shape === 'tube' ? T.DoubleSide : T.FrontSide };
            const material = this.glow ? surface(new T.MeshBasicMaterial(options), { bend: this.bend })
                : surface(new T.MeshLambertMaterial({ ...options, flatShading: shape === 'roof' }), { ...this.style, bend: this.bend, bevel: shape === 'box' });
            const mesh = new T.InstancedMesh(GEO[shape], material, list.length);
            if (!this.bend && !this.glow) mesh.castShadow = mesh.receiveShadow = true;
            if (this.glow) list.forEach(q => q[1].multiplyScalar(1.12)); // just bright enough to bloom
            list.forEach(([m, c], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); });
            group.add(mesh);
        }
        if (parent) parent.add(group);
        return group;
    }
}

function paint(w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

// A round, soft dot of light
const SPARK = paint(64, 64, g => { const c = g.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 1], [0.18, 0.75], [0.45, 0.2], [1, 0]].forEach(([at, a]) => c.addColorStop(at, `rgba(255,255,255,${a})`)); g.fillStyle = c; g.fillRect(0, 0, 64, 64); });
// Light with no edges: bright through the middle of the shape, gone at its outline
const softBeam = strength => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 n; varying vec3 v; varying float y; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -p.xyz; y = uv.y; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 n; varying vec3 v; varying float y;
        void main() { float f = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(vec3(1.0, 0.78, 0.42) * ${strength.toFixed(2)}, 1.0) * f * f * f * smoothstep(1.0, 0.25, y) * smoothstep(0.0, 0.12, y) * smoothstep(60.0, 12.0, length(v));
        #include <colorspace_fragment>
        }`
});

// ===== Things that float =====
const HAT = (k, c = '#d8c7a0') => k.add('cyl', c, 0, 0, 0, 1.5, 0.06, 1.2).add('ball', c, 0, 0.2, 0, 0.8, 0.8, 0.7)
    .add('cyl', '#5b3b21', 0, 0.09, 0, 0.82, 0.12, 0.72);
const PHONE = k => k.add('box', '#1b1b1f', 0, 0, 0, 0.9, 0.35, 0.8).add('cyl', '#e9e2d0', 0, 0.2, 0.12, 0.5, 0.05, 0.5)
    .add('box', '#1b1b1f', 0, 0.42, -0.15, 1.2, 0.14, 0.2).add('ball', '#1b1b1f', -0.55, 0.36, -0.15, 0.32).add('ball', '#1b1b1f', 0.55, 0.36, -0.15, 0.32);
const CUP = k => k.add('cone', '#fff8ea', 0, 0, 0, 0.9, 0.8, 0.9, Math.PI).add('cyl', '#7a4a26', 0, 0.38, 0, 0.8, 0.05, 0.8)
    .add('ring', '#c8443a', 0, 0.4, 0, 0.88, 0.88, 0.88, Math.PI / 2).add('ring', '#fff8ea', 0.4, 0.1, 0, 0.4).add('cyl', '#fff8ea', 0, -0.4, 0, 1.1, 0.05, 1.1);
const BULB = (k, c = '#ffe9a8') => k.add('ball', c, 0, 0, 0, 0.7, 0.8, 0.7).add('cyl', '#b9b2a4', 0, 0.48, 0, 0.32, 0.3, 0.32);
const PEN = (k, c = '#1d3f73') => k.add('cyl', c, 0, 0.3, 0, 0.3, 3, 0.3).add('cyl', '#e0b13e', 0, 0.2, 0, 0.34, 0.16, 0.34)
    .add('cone', '#e0b13e', 0, -1.55, 0, 0.26, 0.75, 0.26, Math.PI).add('ball', c, 0, 1.8, 0, 0.3);
const BALLOT = k => k.add('box', '#fbf4df', 0, 0, 0, 1, 0.03, 1.4).add('box', '#b8322a', -0.25, 0.02, 0.2, 0.2, 0.02, 0.2).add('box', '#333', 0.15, 0.02, 0.2, 0.4, 0.02, 0.05);

const DISH = k => k.add('ball', '#e8e0d0', 0, 0, 0, 1.3, 0.6, 1).add('ball', '#c8443a', 0, 0.14, 0, 1.15, 0.4, 0.85).add('ball', '#c8443a', 0, 0.38, 0, 0.16).add('cyl', '#e8e0d0', -0.7, 0.05, 0, 0.3, 0.08, 0.3).add('cyl', '#e8e0d0', 0.7, 0.05, 0, 0.3, 0.08, 0.3);
const BOTTLE = k => k.add('cyl', '#7a4a1c', 0, 0, 0, 0.5, 1, 0.5).add('cone', '#7a4a1c', 0, 0.68, 0, 0.5, 0.45, 0.5).add('cyl', '#7a4a1c', 0, 0.85, 0, 0.18, 0.5, 0.18).add('cyl', '#efe4c8', 0, 0, 0, 0.52, 0.5, 0.52).add('cyl', '#2a1c0c', 0, 1.12, 0, 0.2, 0.1, 0.2);

function beagle() {
    const dog = new T.Group();
    const white = '#fbf6ea', brown = '#a3612c', black = '#2b211b';
    new Kit(true).add('ball', white, 0, 0.55, 0, 0.42, 0.42, 0.95).add('ball', black, 0, 0.64, -0.08, 0.4, 0.34, 0.7)
        .add('ball', '#8e2430', 0, 0.55, 0.12, 0.47, 0.47, 0.4).add('ball', '#e8c45a', 0.2, 0.42, 0.28, 0.13, 0.13, 0.05)
        .add('ball', brown, 0, 0.92, 0.5, 0.38, 0.36, 0.4).add('ball', white, 0, 0.85, 0.7, 0.2, 0.17, 0.32).add('ball', white, 0, 1.0, 0.6, 0.1, 0.22, 0.2)
        .add('ball', black, 0, 0.89, 0.86, 0.09).add('ball', black, -0.11, 0.98, 0.67, 0.06).add('ball', black, 0.11, 0.98, 0.67, 0.06)
        .add('ball', brown, -0.21, 0.84, 0.47, 0.1, 0.4, 0.24).add('ball', brown, 0.21, 0.84, 0.47, 0.1, 0.4, 0.24).build(dog);
    const legs = [[-0.13, 0.28], [0.13, 0.28], [-0.13, -0.3], [0.13, -0.3]].map(([x, z]) => {
        const leg = new Kit(true).add('cyl', white, 0, -0.22, 0, 0.13, 0.46, 0.13).build(dog);
        leg.position.set(x, 0.46, z);
        return leg;
    });
    const tail = new Kit(true).add('cyl', black, 0, 0.16, 0, 0.09, 0.34, 0.09).add('cyl', white, 0, 0.4, 0, 0.08, 0.16, 0.08).build(dog);
    tail.position.set(0, 0.65, -0.44);
    dog.move = (t, speed) => {
        legs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 15 + (i === 1 || i === 2 ? Math.PI : 0)) * 0.7 * speed; });
        tail.rotation.set(-0.5, 0, Math.sin(t * 11) * 0.5);
    };
    return dog;
}

// ===== The river, before the lights =====
function buildVista(scene, big) {
    const rnd = seeded(1908);
    const riverX = z => 9 * Math.sin(z * 0.03 + 0.5) + 5 * Math.sin(z * 0.071 + 1) - 6;
    const bumps = (x, z) => Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.06) + 0.5 * Math.sin(x * 0.17 + z * 0.13);
    const height = (x, z) => {
        const d = Math.abs(x - riverX(z));
        const far = smooth(50, 190, Math.hypot(x, z - 10));
        return -1.3 + 1.7 * smooth(5.2, 6.4, d) + 0.7 * smooth(8, 9, d) + 1.8 * smooth(10, 34, d)
            + bumps(x, z) * 0.45 * smooth(10, 24, d)
            + far * smooth(14, 80, d) * (20 + 13 * Math.sin(x * 0.021 + 2) * Math.cos(z * 0.017) + 5 * bumps(x * 0.5, z * 0.5));
    };
    scene.fog = new T.Fog('#e8b98a', 45, 330);

    const sky = new T.Mesh(new T.SphereGeometry(420, 24, 16), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false,
        vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 d;
            uniform sampler2D hcDetail; uniform float uTime;
            ${CLOUD}
            void main() {
                vec3 v = normalize(d), sunAt = normalize(vec3(-0.32, 0.17, -1.0));
                vec3 c = mix(vec3(1.0, 0.74, 0.44), vec3(0.86, 0.66, 0.58), smoothstep(0.0, 0.2, v.y));
                c = mix(c, vec3(0.17, 0.33, 0.52), smoothstep(0.08, 0.55, v.y));
                float s = max(dot(v, sunAt), 0.0);
                c += vec3(1.0, 0.62, 0.28) * (pow(s, 8.0) * 0.25 + pow(s, 60.0) * 0.5 + smoothstep(0.9985, 0.9991, s) * 3.0);
                vec2 p = v.xz / (max(v.y, 0.0) + 0.12);
                float n = cloudAt(p * vec2(0.7, 1.2));
                float puff = smoothstep(0.42, 0.72, n) * smoothstep(0.03, 0.25, v.y), edge = smoothstep(0.42, 0.55, n) * smoothstep(0.75, 0.55, n);
                c = mix(c, mix(vec3(0.62, 0.50, 0.55), vec3(1.0, 0.78, 0.56), 0.4 + 0.6 * edge) + vec3(1.0, 0.6, 0.3) * pow(s, 4.0) * edge * 0.7, puff * 0.75);
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`, uniforms: LIGHT
    }));
    scene.add(sky);
    scene.add(new T.HemisphereLight('#cfdcec', '#8a7440', 1.35));
    const sun = new T.DirectionalLight('#ffc078', 5.2);
    sun.position.set(-32, 26, -60).multiplyScalar(1.6).add(new T.Vector3(14, 0, -26));
    sun.target.position.set(14, 0, -26);
    scene.add(sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(big ? 4096 : 2048, big ? 4096 : 2048);
    Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 48, bottom: -48, near: 20, far: 230 });
    sun.shadow.normalBias = 0.12;
    sun.shadow.bias = -0.0008;
    scene.add(sun);
    const fill = new T.DirectionalLight('#b8d0ea', 0.5);
    fill.position.set(20, 20, 40);
    scene.add(fill);

    const land = new T.PlaneGeometry(460, 420, 150, 180).rotateX(-Math.PI / 2).translate(0, 0, -160);
    const pos = land.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const stone = new T.Color('#dccfae'), grass = new T.Color('#8c9a48'), gold = new T.Color('#c9ab58'), hill = new T.Color('#67794a'), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
        // Pull the grid in toward the river so the banks get the detail
        const z = pos.getZ(i), u = pos.getX(i) / 230;
        const x = riverX(z) + 230 * Math.sign(u) * Math.pow(Math.abs(u), 1.9);
        pos.setXYZ(i, x, height(x, z), z);
        const d = Math.abs(x - riverX(z));
        c.copy(grass).lerp(gold, clamp(0.45 + 0.4 * bumps(x * 1.7, z * 1.5), 0, 1)).lerp(hill, smooth(50, 130, d))
            .lerp(stone, 1 - smooth(8.5, 11, d + bumps(x, z * 3) * 1.2));
        c.offsetHSL(0, 0, (rnd() - 0.5) * 0.05).multiplyScalar(0.55 + 0.45 * smooth(5.9, 7.2, d)); // wet at the edge
        colors.set([c.r, c.g, c.b], i * 3);
    }
    land.setAttribute('color', new T.BufferAttribute(colors, 3));
    land.computeVertexNormals();
    const ground = new T.Mesh(land, surface(new T.MeshLambertMaterial({ vertexColors: true }), { detail: 0.42, bump: 0.42 }));
    ground.receiveShadow = true;
    scene.add(ground);

    const water = new T.Mesh(new T.PlaneGeometry(120, 420).rotateX(-Math.PI / 2).translate(0, 0, -160), new T.ShaderMaterial({
        uniforms: { ...LIGHT, t: { value: 0 } },
        vertexShader: 'varying vec3 w; void main() { w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 w; uniform float t; uniform sampler2D hcDetail;
            void main() {
                float far = length(w - cameraPosition);
                float k = 1.0 / (1.0 + far * 0.03);
                vec2 p = w.xz;
                vec3 n = normalize(vec3(
                    k * (0.10 * sin(p.x * 1.7 + p.y * 0.9 + t * 1.1) + 0.07 * sin(p.y * 3.1 - p.x * 1.3 + t * 1.7)), 1.0,
                    k * (0.12 * sin(p.y * 1.3 + t * 1.4) + 0.08 * sin(p.x * 2.9 + p.y * 2.3 - t * 1.2))));
                vec2 rip = texture2D(hcDetail, p * 0.11 + vec2(t * 0.012, t * 0.05)).rg + texture2D(hcDetail, p.yx * 0.27 + vec2(t * 0.06, -t * 0.02)).rg - 1.0;
                n = normalize(n + vec3(rip.x, 0.0, rip.y) * 0.3 * k);
                vec3 v = normalize(cameraPosition - w);
                vec3 r = reflect(-v, n);
                float f = 0.05 + 0.95 * pow(1.0 - max(dot(n, v), 0.0), 3.0);
                float shore = abs(p.x - (9.0 * sin(p.y * 0.03 + 0.5) + 5.0 * sin(p.y * 0.071 + 1.0) - 6.0)) + (rip.x + rip.y) * 0.25;
                vec3 deep = mix(vec3(0.045, 0.075, 0.035), vec3(0.15, 0.17, 0.075), 0.5 + 0.5 * sin(p.x * 0.6 + sin(p.y * 0.4)));
                deep = mix(deep, vec3(0.40, 0.30, 0.16), smoothstep(4.6, 6.0, shore)); // sand showing through
                f *= 1.0 - 0.6 * smoothstep(5.2, 6.1, shore);
                vec3 sky = mix(vec3(1.0, 0.70, 0.42), vec3(0.42, 0.44, 0.40), smoothstep(0.05, 0.5, r.y));
                // The far bank and its trees, upside down in the river
                float bank = 0.05 + 0.10 * texture2D(hcDetail, vec2(atan(r.x, -r.z) * 0.9, 0.3)).a;
                sky = mix(vec3(0.13, 0.15, 0.07), sky, smoothstep(bank - 0.02, bank + 0.05, r.y));
                vec3 c = mix(deep, sky, f);
                float s = max(dot(r, normalize(vec3(-0.32, 0.17, -1.0))), 0.0);
                c += vec3(1.0, 0.8, 0.5) * (pow(s, 260.0) * 4.0 + pow(s, 20.0) * 0.22);
                c += vec3(0.5, 0.42, 0.3) * smoothstep(0.14, 0.0, abs(shore - 5.93 - 0.08 * sin(t * 0.8 + p.y)));
                c = mix(c, vec3(0.80, 0.49, 0.26), smoothstep(60.0, 300.0, far) * 0.8);
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`
    }));
    scene.add(water);

    const k = new Kit(), leaves = { leaf: [], needle: [], grass: [], petals: [] }, out = new T.Vector3();
    // Covers a rounded clump of a tree in leaves. count is per clump
    const foliage = (kind, colors, count, x, y, z, w, h, size) => {
        for (let i = 0; i < count; i++) {
            const v = rnd() * 1.75 - 0.75, a = rnd() * TAU, q = Math.sqrt(Math.max(0, 1 - v * v));
            out.set(Math.cos(a) * q, v, Math.sin(a) * q);
            const at = new T.Vector3(x + out.x * w * 0.46, y + out.y * h * 0.46, z + out.z * w * 0.46);
            out.x += (rnd() - 0.5) * 0.9; out.y += (rnd() - 0.5) * 0.9 + (kind === 'needle' ? -0.35 : 0.1); out.z += (rnd() - 0.5) * 0.9;
            leaves[kind].push([at, aim(out.normalize(), rnd() * TAU), size * (0.7 + rnd() * 0.6), colors[rnd() * colors.length | 0]]);
        }
    };
    const much = big ? 1 : 0.42;
    // Bald cypress by the water, live oaks on the flats, cedar on the hills
    for (let i = 0; i < 46; i++) {
        const z = 2 - i * 5.5 - rnd() * 3, side = i % 2 ? 1 : -1;
        const x = riverX(z) + side * (8.6 + rnd() * 2.5);
        if (Math.hypot(x - 9, z - 9) < 12 || (side > 0 && z > -32)) continue; // keep the view open
        const s = 0.8 + rnd() * 0.7, y = height(x, z);
        k.place(x, y - 0.2, z, rnd() * TAU, s);
        k.add('cone', '#8d7358', 0, 3.6, 0, 1.3, 8.4, 1.3);
        for (let n = 0; n < 6; n++) {
            const g = ['#6f8f45', '#7f9d4c', '#5e8040'][n % 3], w = 4.4 - n * 0.55;
            for (let j = 0; j < 2; j++) { // feathery, uneven layers
                const a = rnd() * TAU, r = w * 0.24;
                k.add('bush', '#3c4d26', Math.cos(a) * r, 3.6 + n * 1.2 + j * 0.5, Math.sin(a) * r, w * 0.62, 1.2, w * 0.55, 0.2 * (rnd() - 0.5), rnd() * 3, 0.2 * (rnd() - 0.5));
                const c = new T.Vector3(Math.cos(a) * r, 3.6 + n * 1.2 + j * 0.5, Math.sin(a) * r).applyMatrix4(k.at);
                foliage('needle', [g, '#8fae52', '#58783a'], 70 * much, c.x, c.y, c.z, w * 0.85 * s, 1.9 * s, 1.0 * s);
            }
        }
    }
    for (let i = 0; i < 75; i++) {
        const z = -8 - rnd() * 190, x = riverX(z) + (rnd() < 0.5 ? -1 : 1) * (17 + rnd() * 75);
        const along = (z - 11) / -55; // skip anything standing between you and the farmhouse
        if (Math.hypot(x - 27, z + 44) < 13 || (along < 1.05 && Math.abs(x - (9 + 18 * along)) < 9)) continue;
        const s = 0.8 + rnd() * 0.6, near = z > -75;
        k.place(x, height(x, z) - 0.2, z, rnd() * TAU, s);
        k.add('cyl', '#5a4632', 0, 1.2, 0, 0.7, 2.8, 0.7, 0, 0, 0.12).add('cyl', '#5a4632', 0.8, 2.4, 0, 0.35, 2.4, 0.35, 0, 0, -0.9);
        for (let n = 0; n < 7; n++) {
            const a = n / 7 * TAU;
            const y = 3.5 + rnd() * 0.9, c = new T.Vector3(Math.cos(a) * 2.1 * (n ? 1 : 0), y, Math.sin(a) * 2.1 * (n ? 1 : 0));
            k.add('bush', '#2c391b', c.x, c.y, c.z, 2.7, 1.6, 2.7);
            c.applyMatrix4(k.at);
            foliage('leaf', ['#56692f', '#6a7d3a', '#47592a', '#7d8a42'], (near ? 85 : 34) * much, c.x, c.y, c.z, 3.5 * s, 2.2 * s, (near ? 0.62 : 0.95) * s);
        }
    }
    k.place();
    for (let i = 0; i < 700; i++) {
        const z = -30 - rnd() * 280, x = riverX(z) + (rnd() < 0.5 ? -1 : 1) * (45 + rnd() * 170), s = 1.6 + rnd() * 2.2;
        k.add('bush', rnd() < 0.5 ? '#4b5e3a' : '#566843', x, height(x, z) + s * 0.4, z, s * 1.2, s * 1.5, s * 1.2);
    }
    // Limestone shelves
    for (let i = 0; i < 90; i++) {
        const z = 9 - rnd() * 95, x = riverX(z) + (rnd() < 0.5 ? -1 : 1) * (5.6 + rnd() * 2.6);
        k.add('rock', rnd() < 0.5 ? '#e4d8b8' : '#cfc09c', x, height(x, z) + 0.05, z, 1 + rnd() * 2.4, 0.25 + rnd() * 0.3, 0.8 + rnd() * 1.6, 0, rnd() * 0.6, 0);
    }
    // Bluebonnets in drifts, some paintbrush, and grass
    const tilt = () => aim(out.set((rnd() - 0.5) * 0.35, 1, (rnd() - 0.5) * 0.35).normalize(), rnd() * TAU);
    for (let i = 0; i < 15000 * much; i++) {
        const z = 10 - Math.pow(rnd(), 1.7) * 66, x = riverX(z) + (rnd() < 0.72 ? 1 : -1) * (9.8 + rnd() * 27);
        const drift = bumps(x * 2.2, z * 2.6), at = new T.Vector3(x, height(x, z) - 0.03, z);
        if (drift > 0.15 && i % (big ? 3 : 5) === 0) leaves.petals.push([at, tilt(), 0.5 + rnd() * 0.22, drift > 0.95 ? '#d8502e' : rnd() < 0.8 ? '#3a4fc0' : '#5a62d0']);
        else leaves.grass.push([at, tilt(), 0.55 + rnd() * 0.5, ['#a8a850', '#c8b060', '#8c9a48', '#d6c078'][rnd() * 4 | 0]]);
    }
    for (const [kind, list] of Object.entries(leaves)) scene.add(plant(kind, list, { shadow: true }));

    // The farmhouse: two rooms with an open hallway between them
    const hy = height(27, -44);
    k.place(27, hy, -44, -0.45, 1.15);
    const board = '#b9a88c', dark = '#6e5a44', tin = '#8f8a80';
    k.add('box', board, -3, 2, 0, 3.8, 3, 4.6).add('box', board, 3, 2, 0, 3.8, 3, 4.6).add('box', dark, 0, 0.4, 0.8, 10.4, 0.25, 7);
    k.add('roof', tin, 0, 4.25, 0, 6.2, 2.4, 10.6, 0, Math.PI / 2, 0).add('box', tin, 0, 3.3, 3.2, 10.6, 0.12, 2.6, 0.22);
    for (const x of [-4.9, -1.7, 1.7, 4.9]) k.add('box', '#d8ccb2', x, 1.85, 4.2, 0.18, 2.9, 0.18);
    for (const x of [-5.3, 5.3]) k.add('box', '#c9bb98', x, 2.8, 0, 0.9, 5.8, 1.2);
    for (const x of [-3, 3]) k.add('box', '#3a2f28', x, 2.1, 2.32, 0.9, 1.3, 0.06);
    // Rail fence
    k.place();
    for (let i = 0; i < 26; i++) {
        const x = 12 + i * 1.7, z = -34 + Math.sin(i * 0.4) * 1.2, y = height(x, z);
        k.add('box', '#8b7a5e', x, y + 0.5, z, 0.14, 1.2, 0.14).add('box', '#9a886a', x + 0.85, y + 0.8, z, 1.8, 0.09, 0.07).add('box', '#9a886a', x + 0.85, y + 0.45, z, 1.8, 0.09, 0.07);
    }
    // Windmill tower
    const wx = 40, wz = -52, wy = height(wx, wz);
    k.place(wx, wy, wz);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.add('box', '#7c6d58', a * 0.65, 4.5, b * 0.65, 0.14, 9.2, 0.14, -b * 0.12, 0, a * 0.12);
    for (const y of [2, 4.4, 6.6]) k.add('box', '#7c6d58', 0, y, 0, 2.2 - y * 0.2, 0.1, 2.2 - y * 0.2);
    // A boy with a fishing pole
    const bz = -13, bx = riverX(bz) + 7.4, by = height(bx, bz);
    k.place(bx, by + 0.1, bz, -1.3);
    k.add('box', '#5f7596', 0, 0.55, 0, 0.42, 0.6, 0.28).add('box', '#4a4a55', 0.12, 0.22, 0.3, 0.15, 0.15, 0.6).add('box', '#4a4a55', -0.12, 0.22, 0.3, 0.15, 0.15, 0.6)
        .add('ball', '#e2b48f', 0, 1.05, 0, 0.34).add('ball', '#e2b48f', -0.18, 1.04, 0, 0.08, 0.16, 0.1).add('ball', '#e2b48f', 0.18, 1.04, 0, 0.08, 0.16, 0.1)
        .add('cyl', '#e0c27a', 0, 1.2, 0, 0.75, 0.05, 0.75).add('cyl', '#e0c27a', 0, 1.3, 0, 0.36, 0.22, 0.36).add('cyl', '#6e5a44', 0, 1.35, 1.5, 0.04, 3, 0.04, 1.05);
    k.build(scene);

    const fan = new T.Group();
    const f = new Kit();
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; f.add('box', '#a49a88', Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0, 1.3, 0.3, 0.04, 0.4, 0, a); }
    f.build(fan);
    const motes = makeMotes(big ? 260 : 150);
    motes.material.uniforms.baked.value = 0;
    motes.own.color.value.set('#ffd08a');
    motes.own.amount.value = 0.7;
    scene.add(motes);
    fan.position.set(wx, wy + 9.4, wz + 0.4);
    scene.add(fan);

    const puffs = Array.from({ length: 9 }, () => {
        const puff = new T.Mesh(GEO.ball, new T.MeshBasicMaterial({ color: '#efe2d0', transparent: true, depthWrite: false }));
        scene.add(puff);
        return puff;
    });
    const chimney = new T.Vector3(5.3 * 1.15, 6.6, 0).applyAxisAngle(new T.Vector3(0, 1, 0), -0.45).add(new T.Vector3(27, hy, -44));

    const eye = new T.Vector3(9, Math.max(height(9, 11), 0) + 3.4, 11);
    return {
        eye,
        step(t) {
            water.material.uniforms.t.value = t;
            fan.rotation.z = t * 0.9;
            motes.own.tall.value = innerHeight * 1.5;
            puffs.forEach((puff, i) => {
                const a = (t * 0.09 + i / puffs.length) % 1;
                puff.position.set(chimney.x + a * 5, chimney.y + a * 7, chimney.z - a * 1.5);
                puff.scale.setScalar(0.5 + a * 2.6);
                puff.material.opacity = 0.5 * (1 - a) * smooth(0, 0.1, a);
            });
        }
    };
}

// ===== The rabbit hole =====
function buildFall(scene) {
    const rnd = seeded(87);
    scene.background = new T.Color('#0b0806');
    scene.fog = new T.Fog('#0b0806', 6, 46);
    scene.add(new T.HemisphereLight('#ffdcae', '#4a3a72', 1.1));
    const lamp = new T.PointLight('#ffbe70', 130, 40);
    scene.add(lamp);
    const wall = paint(1024, 1024, (g, w, h) => {
        const bands = ['#6b4a2c', '#cbb98e', '#7d5433', '#dccba1', '#5a3c28', '#b39a6b', '#83603d', '#e2d5b2'];
        bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 128, w, 128); });
        for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(40,22,10,${rnd() * 0.25})`; g.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 60, 2 + rnd() * 5); }
        for (let row = 0; row < 4; row++) { // shelves, because there are always shelves
            const y = row * 256 + 150;
            g.fillStyle = '#2f1c10';
            g.fillRect(0, y, w, 78);
            for (let x = 4; x < w - 26;) {
                const bw = 10 + rnd() * 18, bh = 38 + rnd() * 30;
                g.fillStyle = ['#8e2430', '#1d3f73', '#d9b65a', '#3f6b4a', '#efe4c8', '#6a4a7a'][rnd() * 6 | 0];
                g.fillRect(x, y + 74 - bh, bw, bh);
                x += bw + (rnd() < 0.12 ? 34 : 2);
            }
            g.fillStyle = '#a87c45';
            g.fillRect(0, y + 74, w, 8);
        }
    });
    wall.wrapS = wall.wrapT = T.RepeatWrapping;
    wall.repeat.set(3, 6);
    const tube = new T.Mesh(new T.CylinderGeometry(6, 6, 80, 24, 1, true), surface(new T.MeshLambertMaterial({ map: wall, bumpMap: wall, bumpScale: 3, side: T.BackSide }), { detail: 0.4, bump: 0.35 }));
    tube.position.y = -36;
    scene.add(tube);
    const makers = [HAT, PHONE, CUP, BULB, PEN, BALLOT];
    const things = Array.from({ length: 30 }, (_, i) => {
        const k = new Kit();
        makers[i % makers.length](k);
        const thing = k.build(scene), a = rnd() * TAU, r = 1.7 + rnd() * 2.8;
        thing.position.set(Math.cos(a) * r, -rnd() * 60, Math.sin(a) * r);
        thing.scale.setScalar(0.8 + rnd() * 0.7);
        thing.userData = { v: 3 + rnd() * 5, a: rnd() * 2 - 1, b: rnd() * 2 - 1 };
        return thing;
    });
    return {
        step(t, dt) {
            wall.offset.y -= dt * 0.55;
            for (const o of things) {
                o.position.y += o.userData.v * dt;
                o.rotation.x += o.userData.a * dt;
                o.rotation.z += o.userData.b * dt;
                if (o.position.y > 1) o.position.y -= 60;
            }
        }
    };
}

// ===== The maze =====
const S = 2.8;            // size of one maze square, in meters
const WIDTH = 73, PITCH = 12;
const STATIONS = STORY.titles.length;
const ORDER = [0, 11, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; // which look and centerpiece each chapter uses

// Colors of each chapter: floor tiles, haze, sky overhead, light, and how much the walls sway
const LOOK = [
    { floor: ['#e8dcb8', '#7f9a55'], haze: '#efc08a', top: '#6fa2bd', light: 2.3, bend: 0.5 },
    { floor: ['#c79a63', '#a87a48'], haze: '#a9c4ae', top: '#3c6b57', light: 2.3, bend: 0.8 },
    { floor: ['#2c3b66', '#17213f'], haze: '#121a38', top: '#050816', light: 1.5, bend: 0.7 },
    { floor: ['#f4ead0', '#b8322a'], haze: '#d8c49c', top: '#8b5a3a', light: 2.4, bend: 1.3 },
    { floor: ['#f1ede4', '#26222c'], haze: '#4a3560', top: '#1d1230', light: 2.1, bend: 1.9 },
    { floor: ['#4c535e', '#3b414b'], haze: '#161b24', top: '#06080c', light: 1.5, bend: 0.12 },
    { floor: ['#f7f0dc', '#345a94'], haze: '#a9cbe6', top: '#3d78b4', light: 2.5, bend: 0.8 },
    { floor: ['#f6f3e6', '#3fb3bd'], haze: '#a8e2e0', top: '#2f9bb0', light: 2.6, bend: 1.2 },
    { floor: ['#2b1214', '#170a0c'], haze: '#22080a', top: '#080203', light: 1.35, bend: 0.35 },
    { floor: ['#8c949c', '#5a626b'], haze: '#5d6872', top: '#23292f', light: 1.9, bend: 0.9 },
    { floor: ['#9db565', '#7f9a4c'], haze: '#f6cf9f', top: '#7fa9c0', light: 2.5, bend: 0.3 },
    { floor: ['#cdbb9c', '#5a3148'], haze: '#5e3a50', top: '#140a16', light: 2.0, bend: 1.2 }
];

// How each chapter is lit. sun: color and strength. fill: light from the sky. shaft: how thick the beams are.
// dapple: how broken up the sun is. motes: color, fall speed, blink, size, amount. lamp: color and strength on the walls.
// trim: skirting and cornice colors, with their heights
const MOOD = [
    { sun: ['#ffd29a', 4.2], fill: 1.3, shaft: 1, dapple: 0.75, cloud: 0.75, motes: ['#ffe0a0', 0.03, 0, 1, 1] },
    { sun: ['#ffe2a4', 3.8], fill: 1.15, shaft: 1.3, dapple: 0.35, cloud: 0.55, motes: ['#fff6dc', -0.05, 0, 0.9, 1.1], trim: [['#8a5a30', 0.26], ['#8a5a30', 0.16]] },
    { sun: ['#8fa8ff', 1.8], fill: 0.85, shaft: 1.7, dapple: 0.3, cloud: 0.25, stars: 1, motes: ['#b8ccff', 0.02, 0.4, 0.7, 0.8], lamp: ['wired', 1], trim: [['#33406e', 0.22], ['#33406e', 0.12]] },
    { sun: ['#ffbf7c', 4.2], fill: 1.25, shaft: 1.1, dapple: 0.3, cloud: 0.6, motes: ['#fff0cc', -0.3, 0, 1.5, 0.8], trim: [['#7a5232', 0.22], ['#7a5232', 0.12]] },
    { sun: ['#ffdcb0', 2.3], fill: 0.95, shaft: 1.3, dapple: 0.25, cloud: 0.45, stars: 0.4, motes: ['#ffd070', -0.04, 0.35, 0.9, 1.1], lamp: ['#ffb860', 0.75], trim: [['#e6dcc8', 0.3], ['#c9a24a', 0.2]] },
    { sun: ['#a8c4ff', 1.1], fill: 0.62, shaft: 1.2, dapple: 0, cloud: 0.2, motes: ['#c8dcff', 0, 0, 0.6, 0.5], lamp: ['#d4e6ff', 0.55], trim: [['#39414b', 0.24], ['#808a94', 0.14]] },
    { sun: ['#fff0d0', 4.2], fill: 1.35, shaft: 0.6, dapple: 0.4, cloud: 0.9, motes: ['#ffffff', -0.08, 0, 0.9, 0.7], trim: [['#26406e', 0.24], ['#b23a30', 0.14]] },
    { sun: ['#fff2c8', 4.4], fill: 1.4, shaft: 0.7, dapple: 0.4, cloud: 1, motes: ['#fff8d8', 0.05, 0, 0.9, 0.8], trim: [['#f4efe0', 0.24], ['#f4efe0', 0.12]] },
    { sun: ['#ff6a4a', 0.9], fill: 0.5, shaft: 1.8, dapple: 0.2, cloud: 0.5, motes: ['#ff7a3a', 0.45, 0.5, 0.8, 1.3], lamp: ['#ff8a48', 0.65], trim: [['#5a1c1c', 0.26], ['#8a5a26', 0.12]] },
    { sun: ['#d6e2f0', 2.2], fill: 1.0, shaft: 1.2, dapple: 0.45, cloud: 0.8, motes: ['#dfe6ee', -0.25, 0, 1.2, 1], lamp: ['#a8c8ff', 0.35], trim: [['#3c444c', 0.22], ['#3c444c', 0.12]] },
    { sun: ['#ffb870', 4.6], fill: 1.2, shaft: 1.25, dapple: 0.8, cloud: 0.8, motes: ['#ffe88a', 0.03, 0.55, 1.2, 1.3] },
    { sun: ['#ffb27a', 1.9], fill: 0.7, shaft: 1.5, dapple: 0.3, cloud: 0.4, stars: 0.25, motes: ['#ffcf90', 0.02, 0.2, 0.9, 1], lamp: ['#ff9c48', 0.75], trim: [['#5a3820', 0.3], ['#c9a24a', 0.14]] }
];
const SUN = new T.Vector3(12, 19, 8);

function wallPaint(n) {
    const rnd = seeded(500 + n);
    return paint(512, 512, (g, w, h) => {
        g.scale(2, 2); w = h = 256; // drawn in 256 units, twice as sharp
        const fill = (c, x = 0, y = 0, a = w, b = h) => { g.fillStyle = c; g.fillRect(x, y, a, b); };
        const leaves = (count, colors, size) => {
            for (let i = 0; i < count; i++) {
                g.fillStyle = colors[rnd() * colors.length | 0];
                g.beginPath();
                g.ellipse(rnd() * w, rnd() * h, size * (0.6 + rnd()), size * 0.55, rnd() * 3, 0, TAU);
                g.fill();
            }
        };
        if (n === 0) { // limestone with grass on top
            fill('#a8966e');
            for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) {
                fill(['#e2d5b1', '#d5c69d', '#eadfc0', '#cbbb92'][rnd() * 4 | 0], x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28);
            }
            g.save(); g.beginPath(); g.rect(0, 0, w, 46); g.clip(); leaves(260, ['#6d8a45', '#85a052', '#5a783a'], 11); g.restore();
        } else if (n === 1) { // chalkboard
            fill('#7a5230'); fill('#28493c', 10, 10, 236, 236);
            g.fillStyle = g.strokeStyle = 'rgba(240,244,232,0.85)';
            g.font = '30px Georgia, serif';
            ['A B C D E F', '7 × 8 = 56', 'I will speak', 'I will speak', 'I will speak', '9 × 9 = 81'].forEach((s, i) => g.fillText(s, 26, 52 + i * 37));
            for (let i = 0; i < 30; i++) fill('rgba(240,244,232,0.05)', rnd() * 220, rnd() * 220, 60, 14);
        } else if (n === 2) { // the dark before the wires
            fill('#1b2342');
            for (let x = 0; x < 8; x++) fill(x % 2 ? '#202a4e' : '#182040', x * 32, 0, 30, h);
            for (let i = 0; i < 46; i++) fill(rnd() < 0.3 ? '#ffe2a0' : '#9db0e0', rnd() * w, rnd() * h, 2 + rnd() * 2, 2 + rnd() * 2);
        } else if (n === 3) { // ballots
            fill('#c9b488');
            for (let i = 0; i < 26; i++) {
                g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() - 0.5);
                fill('#fffaea', -30, -40, 60, 80); g.strokeStyle = '#8a7a58'; g.strokeRect(-30, -40, 60, 80);
                for (let l = 0; l < 4; l++) { fill('#4a4334', -8, -26 + l * 16, 30, 3); g.strokeRect(-22, -30 + l * 16, 9, 9); }
                g.fillStyle = '#b8322a'; g.font = 'bold 16px Georgia'; g.fillText('×', -22, -21); g.restore();
            }
        } else if (n === 4) { // Senate damask
            fill('#2c2350');
            g.strokeStyle = '#c9a24a'; g.lineWidth = 3;
            for (let x = 0; x <= 2; x++) for (let y = 0; y <= 2; y++) {
                const cx = x * 128, cy = y * 128;
                for (const [a, b] of [[cx, cy], [cx + 64, cy + 64]]) { g.beginPath(); g.ellipse(a, b, 26, 46, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(a, b, 9, 20, 0, 0, TAU); g.stroke(); }
            }
            fill('#e9e2d2', 0, 206, w, 50); fill('#c9a24a', 0, 202, w, 5);
        } else if (n === 5) { // inside the airplane
            fill('#69737f'); fill('#59626d', 0, 170, w, 86);
            for (const x of [0, 128]) { fill('#4b535d', x, 0, 4, h); for (let y = 8; y < h; y += 18) { g.fillStyle = '#98a2ac'; g.beginPath(); g.arc(x + 12, y, 2.4, 0, TAU); g.fill(); } }
            for (const x of [68, 196]) { g.fillStyle = '#aab3bb'; g.beginPath(); g.ellipse(x, 88, 28, 38, 0, 0, TAU); g.fill(); g.fillStyle = '#10151d'; g.beginPath(); g.ellipse(x, 88, 21, 31, 0, 0, TAU); g.fill(); }
        } else if (n === 6) { // the bills
            fill('#f6edd4');
            g.fillStyle = '#26324a'; g.font = 'bold 21px Georgia, serif'; g.textAlign = 'center';
            ['CIVIL RIGHTS', 'VOTING RIGHTS', 'MEDICARE', 'MEDICAID', 'HEAD START', 'EDUCATION'].forEach((s, i) => { g.fillText(s, 128, 32 + i * 42); fill('#b9ad90', 40 + rnd() * 20, 40 + i * 42, 160, 2); fill('#b9ad90', 52, 46 + i * 42, 140, 2); g.fillStyle = '#26324a'; });
        } else if (n === 7) { // sky painted on a wall
            const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#4fb4cc'); sky.addColorStop(1, '#d6f3ea'); fill(sky);
            for (let i = 0; i < 7; i++) { const x = rnd() * w, y = 30 + rnd() * 170; for (let j = 0; j < 6; j++) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x + j * 13 - 30, y - Math.sin(j) * 6, 13 + rnd() * 7, 0, TAU); g.fill(); } }
        } else if (n === 8) { // doors
            fill('#1a0709'); fill('#4a1418', 58, 26, 140, 230); fill('#350d10', 72, 44, 50, 84); fill('#350d10', 134, 44, 50, 84); fill('#350d10', 72, 146, 50, 94); fill('#350d10', 134, 146, 50, 94);
            g.fillStyle = '#b98a3c'; g.beginPath(); g.arc(184, 138, 6, 0, TAU); g.fill();
        } else if (n === 9) { // no signal
            for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = 60 + rnd() * 150 | 0; fill(`rgb(${v},${v},${v + 8})`, x * 4, y * 4, 4, 4); }
            fill('rgba(20,24,30,0.5)', 0, 100, w, 26);
        } else if (n === 11) { // Johnson City: heavy curtains, and the town's opinions in cross-stitch
            for (let x = 0; x < w; x += 2) { const v = 0.5 + 0.5 * Math.sin(x / w * TAU * 6 + Math.sin(x / w * TAU * 2)); fill(`rgb(${50 + v * 66 | 0},${18 + v * 24 | 0},${44 + v * 40 | 0})`, x, 0, 2, h); }
            fill('#c9a24a', 0, 236, w, 5); for (let x = 0; x < w; x += 8) fill('#c9a24a', x, 241, 3, 12);
            fill('#7a5230', 62, 66, 132, 104); fill('#f3ead2', 72, 76, 112, 84);
            g.strokeStyle = '#b8322a'; g.setLineDash([4, 3]); g.strokeRect(78, 82, 100, 72); g.setLineDash([]);
            g.fillStyle = '#7a2230'; g.font = 'bold 19px Georgia, serif'; g.textAlign = 'center'; ['THOU', 'SHALT', 'NOT'].forEach((q, i) => g.fillText(q, 128, 104 + i * 21));
        } else { // hedge and bluebonnets
            fill('#4a6632'); leaves(700, ['#5a7a3a', '#6d8f45', '#46642f', '#7f9f50'], 9);
// real flowers grow on it, so none are painted
        }
    });
}

// Lays out rooms and the tangled stretches between them. Works out the way there, too.
function planMaze() {
    const open = new Map(), key = (c, r) => c + ',' + r;
    const carve = (c, r, look) => open.set(key(c, r), look);
    const rooms = [], cast = [], scenes = [];
    const row = i => Math.floor(i / 4);
    const flip = (i, c) => (row(i) % 2 ? WIDTH - 1 - c : c); // every other row runs backward

    for (let i = 0; i < STATIONS; i++) {
        const c0 = 18 * (i % 4), r0 = row(i) * PITCH + 1;
        for (let c = 1; c <= 5; c++) for (let r = 2; r <= 6; r++) carve(flip(i, c0 + c), r0 + r, ORDER[i]);
        rooms.push({ c: flip(i, c0 + 3), r: r0 + 4, dir: row(i) % 2 ? -1 : 1 });
    }
    for (let i = 0; i < STATIONS - 1; i++) {
        const c0 = 18 * (i % 4), r0 = row(i) * PITCH + 1, turn = i % 4 === 3;
        const people = STORY.cast.filter(p => p.leg === i);
        for (let attempt = 0; ; attempt++) {
            const rnd = seeded(1000 * (i + 1) + attempt);
            const nodes = new Map(), nk = (a, b) => a * 10 + b; // 6 wide, 5 deep
            const from = [0, 1 + (rnd() * 3 | 0)], to = turn ? [4, 4] : [5, 1 + (rnd() * 3 | 0)];
            const stack = [from];
            nodes.set(nk(...from), { at: from, up: null, kids: 0, deep: 0 });
            while (stack.length) {
                const at = stack[stack.length - 1], me = nodes.get(nk(...at));
                const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [at[0] + x, at[1] + y])
                    .filter(([a, b]) => a >= 0 && a < 6 && b >= 0 && b < 5 && !nodes.has(nk(a, b)));
                if (!next.length || nk(...at) === nk(...to)) { stack.pop(); continue; }
                const n = next[rnd() * next.length | 0];
                me.kids++;
                nodes.set(nk(...n), { at: n, up: me, kids: 0, deep: me.deep + 1 });
                stack.push(n);
            }
            const goal = nodes.get(nk(...to));
            const shows = STORY.scenes.filter(p => p.leg === i), route = [];
            for (let n = goal; n; n = n.up) route.unshift(n);
            const ends = [...nodes.values()].filter(n => !n.kids && n !== goal && n.up).sort((a, b) => a.deep - b.deep);
            if (goal.deep < 9 || goal.deep > 17 || ends.length < people.length) continue;
            const spot = n => [flip(i, c0 + 7 + n.at[0] * 2), r0 + n.at[1] * 2];
            const look = c => (Math.abs(c - flip(i, c0 + 7)) < 6 ? ORDER[i] : ORDER[i + 1]);
            for (const n of nodes.values()) {
                const [c, r] = spot(n);
                carve(c, r, look(c));
                if (n.up) { const [a, b] = spot(n.up); carve((a + c) / 2, (b + r) / 2, look(c)); }
            }
            carve(flip(i, c0 + 6), r0 + from[1] * 2, ORDER[i]);
            if (turn) for (let r = r0 + 9; r < r0 + PITCH + 2; r++) carve(flip(i, c0 + 15), r, ORDER[i + 1]);
            else carve(flip(i, c0 + 18), r0 + to[1] * 2, ORDER[i + 1]);
            // People wait in the dead ends, spread out along the way
            people.forEach((p, n) => {
                const end = ends[Math.round((n + 0.5) / people.length * ends.length - 0.5)];
                const [c, r] = spot(end), [a, b] = spot(end.up);
                cast.push({ ...p, c, r, deep: end.deep, fx: Math.sign(a - c), fz: Math.sign(b - r) });
            });
            // Scenes hang over the main route, where it runs straight if possible
            shows.forEach((p, n) => {
                const ideal = (n + 1) / (shows.length + 1) * (route.length - 1), straight = k => { const [a, b, d] = [route[k - 1], route[k], route[k + 1]].map(spot); return a[0] + d[0] === 2 * b[0] && a[1] + d[1] === 2 * b[1]; };
                const taken = scenes.filter(q => q.leg === i).map(q => q.deep);
                const k = route.map((_, j) => j).slice(1, -1).filter(j => !taken.some(t => Math.abs(t - j) < 2)).sort((x, y) => Math.abs(x - ideal) - (straight(x) ? 3 : 0) - Math.abs(y - ideal) + (straight(y) ? 3 : 0))[0];
                const [c, r] = spot(route[k]), [a, b] = spot(route[k - 1]);
                scenes.push({ ...p, c, r, deep: k, fx: Math.sign(a - c), fz: Math.sign(b - r) });
            });
            break;
        }
    }
    const blocked = new Set(rooms.map(m => key(m.c, m.r)));
    const free = (c, r) => open.has(key(c, r)) && !blocked.has(key(c, r));
    // How many steps every square is from a goal
    const stepsTo = (c, r) => {
        const steps = new Map([[key(c, r), 0]]), queue = [[c, r]];
        while (queue.length) {
            const [x, y] = queue.shift(), n = steps.get(key(x, y));
            for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
                if (free(a, b) && !steps.has(key(a, b))) { steps.set(key(a, b), n + 1); queue.push([a, b]); }
            }
        }
        return steps;
    };
    return { open, rooms, cast, scenes, free, stepsTo, key };
}

// A lit sign over the path, with a few things from the scene beside it
function sceneSign(p) {
    const it = new T.Group(), k = new Kit(true), rnd = seeded(p.id.length * 31 + p.leg);
    const board = paint(512, 256, (g, w, h) => {
        g.fillStyle = '#f6e8c4'; g.fillRect(0, 0, w, h);
        g.strokeStyle = p.color; g.lineWidth = 16; g.strokeRect(12, 12, w - 24, h - 24);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
        g.font = '76px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        g.fillText(p.emblem, w / 2, 76);
        g.fillStyle = p.color; g.font = 'bold 50px Georgia, serif'; g.fillText(p.name, w / 2, 152, w - 70);
        g.font = 'italic 30px Georgia, serif'; g.fillText(p.note, w / 2, 203, w - 70);
    });
    const front = sway(new T.MeshLambertMaterial({ map: board, emissive: '#ffffff', emissiveMap: board, emissiveIntensity: 0.28 })), side = sway(new T.MeshLambertMaterial({ color: p.color }), WOOD);
    const sign = new T.Mesh(GEO.box, [side, side, side, side, front, front]);
    sign.scale.set(2.3, 1.15, 0.1);
    sign.position.y = 3.05;
    it.add(sign);
    for (const x of [-1.24, 1.24]) k.add('cyl', p.color, x, 1.85, 0, 0.12, 3.7, 0.12).add('ball', '#f1cd86', x, 3.75, 0, 0.24);
    const decor = {
        cotton: (x, z) => { k.add('cone', '#6f7a3a', x, 0.3, z, 0.26, 0.6, 0.26); for (let i = 0; i < 4; i++) k.add('blob', '#fffaf0', x + (rnd() - 0.5) * 0.3, 0.4 + rnd() * 0.3, z + (rnd() - 0.5) * 0.3, 0.15); },
        road: (x, z) => k.add('blob', rnd() < 0.5 ? '#c9b48c' : '#a89472', x, 0.12, z, 0.2 + rnd() * 0.3),
        college: (x, z) => k.add('box', ['#2f4a6b', '#8e2430', '#c9a24a'][rnd() * 3 | 0], x, 0.08 + rnd() * 0.3, z, 0.4, 0.12, 0.3, 0, rnd() * 3),
        courting: (x, z) => k.add('cyl', '#5a7a3a', x, 0.25, z, 0.04, 0.5, 0.04).add('blob', ['#e8a0c0', '#fffaf0', '#c8443a'][rnd() * 3 | 0], x, 0.55, z, 0.22),
        little: (x, z) => k.add('box', '#6b4a2c', x, 0.3, z, 0.3, 0.06, 0.3).add('box', '#6b4a2c', x, 0.5, z - 0.13, 0.3, 0.4, 0.04).add('cyl', '#6b4a2c', x, 0.15, z, 0.1, 0.3, 0.1),
        early: (x, z) => k.add('box', '#7a5a34', x, 0.2, z, 0.4, 0.4, 0.4, 0, rnd()).add('box', '#120c06', x, 0.41, z, 0.2, 0.02, 0.05),
        phones: (x, z) => { k.place(x, 0.16, z, rnd() * 3, 0.42); PHONE(k); k.place(); },
        rolls: (x, z) => { k.place(x, 0.05 + rnd() * 0.25, z, rnd() * 3, 0.36); BALLOT(k); k.place(); },
        whip: (x, z) => { k.place(x, 0.95, z, rnd() * 3, 0.42, 0.1, 0.1); PEN(k, ['#1d3f73', '#8e2430', '#3f6b4a'][rnd() * 3 | 0]); k.place(); }
    }[p.id];
    for (let i = 0; i < 14; i++) decor((i % 2 ? 1 : -1) * (0.88 + rnd() * 0.34), (rnd() - 0.5) * 2.2);
    k.build(it);
    const bulbs = new T.InstancedMesh(GEO.ball, sway(new T.MeshBasicMaterial()), 22), on = new T.Color('#ffd880').multiplyScalar(2.2), off = new T.Color('#5a3a16');
    for (let i = 0; i < 22; i++) { const n = i % 11, up = i < 11; bulbs.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3((n - 5) * 0.23, up ? 3.68 : 2.42, 0), new T.Quaternion(), new T.Vector3(0.12, 0.12, 0.12))); bulbs.setColorAt(i, on); }
    it.add(bulbs);
    let beat = -1;
    it.animate = (t, done) => { const now = Math.floor(t * 3); if (now === beat) return; beat = now; for (let i = 0; i < 22; i++) bulbs.setColorAt(i, done || (i + now) % 3 ? on : off); bulbs.instanceColor.needsUpdate = true; };
    return it;
}

// One centerpiece per chapter. Each returns a function that moves it.
const ROOMS = [
    // 1908: a kerosene lamp the size of a tree, and the house it lit
    g => {
        const k = new Kit(true), rnd = seeded(8), field = [], grass = [];
        k.add('cyl', '#b98a3c', 0, 0.2, 0, 2.6, 0.4, 2.6).add('ball', '#c79a4a', 0, 1.2, 0, 2.3, 1.8, 2.3).add('cyl', '#8a642a', 0, 2.2, 0, 1.1, 0.5, 1.1).add('ring', '#b98a3c', 1.3, 1.5, 0, 1);
        for (let i = 0; i < 420; i++) { const a = rnd() * TAU, r = 3.8 + rnd() * 2.7, x = Math.cos(a) * r, z = Math.sin(a) * r; (i % 3 ? field : grass).push([new T.Vector3(x, 0, z), aim(new T.Vector3(rnd() * 0.3 - 0.15, 1, rnd() * 0.3 - 0.15).normalize(), rnd() * TAU), 0.42 + rnd() * 0.2, i % 3 ? '#4a5fd0' : '#8c9a48']); }
        k.build(g);
        g.add(plant('petals', field, { bend: true }), plant('grass', grass, { bend: true }));
        const glass = new T.Mesh(new T.LatheGeometry([[0.5, 0], [0.95, 0.8], [0.95, 1.4], [0.5, 2.6], [0.45, 4]].map(p => new T.Vector2(...p)), 20), sway(new T.MeshLambertMaterial({ color: '#ffe9b8', transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false })));
        glass.position.y = 2.4;
        g.add(glass);
        const flame = new Kit(true, true).add('ball', '#ffb03a', 0, 0, 0, 0.6, 1.4, 0.6).add('ball', '#fff2b8', 0, -0.15, 0, 0.32, 0.8, 0.32).build(g);
        flame.position.y = 3.5;
        const house = new T.Group();
        new Kit(true).add('box', '#b9a88c', -1.2, 0, 0, 1.6, 1.2, 1.8).add('box', '#b9a88c', 1.2, 0, 0, 1.6, 1.2, 1.8).add('box', '#6e5a44', 0, -0.65, 0.2, 4.3, 0.1, 2.6)
            .add('roof', '#8f8a80', 0, 1, 0, 2.4, 1, 4.4, 0, Math.PI / 2).add('box', '#c9bb98', -2.2, 0.4, 0, 0.35, 2.3, 0.5).add('box', '#c9bb98', 2.2, 0.4, 0, 0.35, 2.3, 0.5)
            .add('box', '#3a2f28', 1.2, 0.05, 0.92, 0.4, 0.5, 0.03).add('box', '#3a2f28', -1.2, 0.05, 0.92, 0.4, 0.5, 0.03).build(house);
        g.add(house);
        return t => { flame.scale.set(1 + Math.sin(t * 9) * 0.06, 1 + Math.sin(t * 7) * 0.1, 1); house.position.set(Math.sin(t * 0.3) * 4, 7.4 + Math.sin(t * 0.7) * 0.4, Math.cos(t * 0.3) * 4); house.rotation.set(0.15, t * 0.3, Math.sin(t * 0.5) * 0.15); };
    },
    // 1928: you walk under the desk
    g => {
        const k = new Kit(true), wood = '#b57a3f';
        k.add('box', wood, 0, 4.6, 0, 8.4, 0.35, 6).add('box', '#8f5c2c', 0, 4.1, 0, 7.8, 0.8, 5.4).add('cyl', '#55585c', 0, 2, 0, 1.1, 4.2, 1.1).add('cyl', '#55585c', 0, 0.15, 0, 2.6, 0.3, 2.6);
        k.place(2.4, 4.9, 1.2, 0.5, 1.2).add('box', '#8e2430', 0, 0.15, 0, 1.4, 0.3, 2).add('box', '#fff8e6', 0, 0.16, 0.03, 1.3, 0.22, 2);
        k.place(-2.6, 5.7, 0.6).add('ball', '#c8322a', 0, 0, 0, 1.9, 1.7, 1.9).add('cyl', '#5b3b21', 0.05, 1, 0, 0.1, 0.5, 0.1, 0, 0, 0.2).add('ball', '#6f9a45', 0.3, 1.1, 0, 0.6, 0.1, 0.3);
        k.place(0.4, 5, -1.6, 0.8, 1, 0, Math.PI / 2).add('cyl', '#e8b53a', 0, 0, 0, 0.35, 4, 0.35).add('cone', '#ecd2a0', 0, 2.3, 0, 0.35, 0.6, 0.35).add('cyl', '#d98a8a', 0, -2.1, 0, 0.36, 0.4, 0.36);
        k.build(g);
        const balls = ['#fbfbf4', '#d9722e', '#fbfbf4', '#e9e3cf', '#d9722e'].map((c, i) => { const m = new Kit(true).add('ball', c, 0, 0, 0, i % 2 ? 1.5 : 0.9).add('ring', '#8e2430', 0, 0, 0, i % 2 ? 1.52 : 0.92).build(g); return m; });
        return t => balls.forEach((b, i) => { const a = i / 5 * TAU + 0.6; b.position.set(Math.cos(a) * 5.2, 0.7 + Math.abs(Math.sin(t * 1.7 + i * 1.3)) * 2.4, Math.sin(a) * 5.2); b.rotation.set(t * 1.3, t, 0); });
    },
    // 1939: the lights come on as he says so
    (g, state) => {
        const k = new Kit(true), rnd = seeded(39), wires = [];
        k.add('cyl', '#6b4d33', 0, 4.5, 0, 0.55, 9, 0.55);
        for (const y of [8.4, 7.5, 6.6]) k.add('box', '#6b4d33', 0, y, 0.3, 4.6, 0.24, 0.2);
        k.add('cyl', '#8d959c', 0.75, 5.4, 0, 0.8, 1.3, 0.8);
        for (const y of [8.4, 7.5, 6.6]) for (const x of [-2.1, -1.1, 1.1, 2.1]) k.add('cyl', '#7fd0c4', x, y + 0.3, 0.3, 0.2, 0.36, 0.2);
        k.build(g);
        const off = new T.Color('#39404f'), on = new T.Color('#ffd27a').multiplyScalar(2.4); off.set('#151b30');
        const list = [];
        for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, r = 3.4 + (i % 3) * 1.25; list.push([Math.cos(a) * r, 3.4 + rnd() * 2.6, Math.sin(a) * r]); }
        const bulbs = new T.InstancedMesh(GEO.ball, sway(new T.MeshBasicMaterial()), list.length);
        list.forEach(([x, y, z], i) => {
            bulbs.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(0.6, 0.72, 0.6)));
            bulbs.setColorAt(i, off);
            const b = [[-2.1, 8.9, 0.3], [2.1, 8.9, 0.3], [-2.1, 7.1, 0.3], [2.1, 7.1, 0.3]][i % 4];
            wires.push(x, y + 0.35, z, (x + b[0]) / 2, (y + b[1]) / 2 - 0.5, (z + b[2]) / 2, (x + b[0]) / 2, (y + b[1]) / 2 - 0.5, (z + b[2]) / 2, ...b);
        });
        g.add(bulbs);
        const line = new T.BufferGeometry();
        line.setAttribute('position', new T.Float32BufferAttribute(wires, 3));
        g.add(new T.LineSegments(line, sway(new T.LineBasicMaterial({ color: '#0a0d18' }))));
        const c = new T.Color();
        return (t, dt) => {
            state.power = clamp((state.power || 0) + (state.lit ? dt / 3 : -dt), 0, 1);
            for (let i = 0; i < list.length; i++) {
                const v = clamp(state.power * list.length - i, 0, 1);
                bulbs.setColorAt(i, c.copy(off).lerp(on, v < 1 && v > 0 ? (Math.sin(t * 50) > 0 ? 1 : 0.2) : v));
            }
            bulbs.instanceColor.needsUpdate = true;
        };
    },
    // 1948: Box 13
    g => {
        const label = paint(256, 256, (c, w, h) => { c.fillStyle = '#7a5a34'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4d3518'; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#f8ecd0'; c.font = 'bold 150px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('13', w / 2, h / 2 + 8); });
        const box = new T.Mesh(GEO.box, sway(new T.MeshLambertMaterial({ map: label })));
        box.scale.set(2.6, 2.8, 2.6);
        box.position.y = 1.4;
        g.add(box);
        const lid = new Kit(true).add('box', '#4d3518', 0, 0, 0, 2.9, 0.2, 2.9).add('box', '#120c06', 0, 0.11, 0, 1.6, 0.03, 0.35).build(g);
        const votes = Array.from({ length: 34 }, () => { const m = BALLOT(new Kit(true)).build(g); m.scale.setScalar(0.55); return m; });
        return t => {
            lid.position.y = 3.1 + Math.max(0, Math.sin(t * 2.2)) * 0.5;
            lid.rotation.z = Math.max(0, Math.sin(t * 2.2)) * 0.18;
            votes.forEach((v, i) => { const a = (t * 0.075 + i / 34) % 1, r = 0.3 + Math.pow(1 - a, 0.8) * 5.6, b = a * 13 + i; v.position.set(Math.cos(b) * r, 3.3 + Math.sin((1 - a) * 2.6) * 4.2, Math.sin(b) * r); v.rotation.set(t + i, b, t * 1.3); });
        };
    },
    // 1955: the Treatment
    (g, state) => {
        const figure = (h, suit) => {
            const f = new T.Group(), k = new Kit(true);
            k.add('cyl', suit, -0.32, 1.1, 0, 0.5, 2.2, 0.5).add('cyl', suit, 0.32, 1.1, 0, 0.5, 2.2, 0.5).add('ball', '#14100e', -0.32, 0.1, 0.2, 0.5, 0.25, 0.9).add('ball', '#14100e', 0.32, 0.1, 0.2, 0.5, 0.25, 0.9)
                .add('box', suit, 0, 3, 0, 1.6, 2, 0.8).add('box', '#fbf6ea', 0, 3.3, 0.41, 0.4, 1.3, 0.04).add('box', '#8e2430', 0, 3.2, 0.44, 0.16, 1.4, 0.04)
                .add('cyl', suit, -0.75, 3.1, 0.75, 0.36, 1.9, 0.36, 1.25).add('ball', '#f3e9da', -0.75, 3.4, 1.7, 0.42).add('cyl', suit, 0.95, 2.9, 0.1, 0.36, 2, 0.36, 0.1)
                .add('ball', '#f3e9da', 0, 4.65, 0.1, 0.95, 1.2, 0.95).add('ball', '#f3e9da', -0.52, 4.6, 0, 0.16, 0.5, 0.36).add('ball', '#f3e9da', 0.52, 4.6, 0, 0.16, 0.5, 0.36).add('ball', '#f3e9da', 0, 4.55, 0.62, 0.22, 0.3, 0.4);
            k.place(0, 5.1, 0.05, 0, 1.1);
            HAT(k);
            k.build(f);
            f.scale.setScalar(h);
            g.add(f);
            return f;
        };
        const him = figure(1.35, '#2b2f3c');
        const more = [0, 1, 2, 3].map(i => { const f = figure(1, ['#3b3046', '#3a3a30', '#2e3a40', '#403030'][i]); const a = TAU * (i + 0.5) / 4; f.position.set(Math.cos(a) * 5.9, 0, Math.sin(a) * 5.9); return f; });
        return t => {
            for (const f of [him, ...more]) {
                const dx = state.px - f.position.x, dz = state.pz - f.position.z, d = Math.hypot(dx, dz);
                f.rotation.order = 'YXZ';
                f.rotation.y = Math.atan2(dx, dz);
                f.rotation.x = 0.06 + 0.42 * (1 - smooth(2.5, 9, d)) + Math.sin(t * 0.9 + f.position.x) * 0.02;
            }
        };
    },
    // 1963: an empty seat, a book, one light
    g => {
        const k = new Kit(true);
        for (let z = -6; z <= 6; z += 2.4) for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; k.add('box', '#7c8794', Math.cos(a) * 6.7, 3.2 + Math.sin(a) * 3.4, z, 2.7, 0.22, 0.22, 0, 0, a + Math.PI / 2); }
        k.add('box', '#3a4350', 0, 0.35, 0, 1.5, 0.5, 1.4).add('box', '#434d5b', 0, 1.2, -0.6, 1.5, 1.5, 0.3).add('box', '#333b47', -0.8, 0.8, 0, 0.2, 0.7, 1.3).add('box', '#333b47', 0.8, 0.8, 0, 0.2, 0.7, 1.3)
            .add('box', '#1d1512', 0, 0.68, 0.1, 0.7, 0.12, 0.9).add('box', '#efe6d0', 0, 0.72, 0.1, 0.62, 0.08, 0.84);
        k.build(g);
        const beam = new T.Mesh(new T.ConeGeometry(2, 6.6, 24, 1, true), softBeam(0.55));
        beam.position.y = 3.3;
        g.add(beam);
        const pool = new T.Mesh(new T.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: SPARK, color: '#c9b890', transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
        pool.position.y = 0.04;
        g.add(pool);
        return () => {};
    },
    // The Great Society: pens
    g => {
        const inks = ['#1d3f73', '#8e2430', '#20242c', '#3f6b4a', '#6a4a7a'];
        const k = new Kit(true);
        k.place(0, 5, 0, 0, 2.3, 0.1, 0.12); PEN(k);
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3; k.place(Math.cos(a) * 5.9, 3.5, Math.sin(a) * 5.9, a, 1.5, 0.1, 0.1); PEN(k, inks[i % 5]); }
        k.build(g);
        const sheets = ['Civil Rights Act', 'Voting Rights Act', 'Medicare', 'Medicaid', 'Head Start'].map((s, i) => {
            const page = paint(256, 320, (c, w, h) => { c.fillStyle = '#fff9e8'; c.fillRect(0, 0, w, h); c.fillStyle = '#26324a'; c.font = 'bold 29px Georgia, serif'; c.textAlign = 'center'; c.fillText(s, w / 2, 54, 230); c.fillStyle = '#b9ad90'; for (let y = 84; y < 240; y += 16) c.fillRect(30, y, 196 - (y * 7) % 50, 3); c.strokeStyle = '#1d3f73'; c.lineWidth = 4; c.beginPath(); c.moveTo(70, 280); for (let x = 0; x < 120; x += 6) c.lineTo(70 + x, 280 + Math.sin(x * 0.3 + i) * 12); c.stroke(); });
            const m = new T.Mesh(GEO.quad, sway(new T.MeshLambertMaterial({ map: page, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: page, emissiveIntensity: 0.3 })));
            m.scale.set(1.9, 2.4, 1);
            g.add(m);
            return m;
        });
        return t => sheets.forEach((m, i) => { const a = t * 0.16 + i / 5 * TAU; m.position.set(Math.cos(a) * 3.6, 3.4 + Math.sin(t * 0.9 + i * 2) * 0.4, Math.sin(a) * 3.6); m.rotation.set(0.1, -a + Math.PI / 2, Math.sin(t + i) * 0.08); });
    },
    // 1965: the brakes have failed
    g => {
        const pond = new T.Mesh(new T.CircleGeometry(4.6, 40).rotateX(-Math.PI / 2), surface(new T.MeshLambertMaterial({ color: '#2f93b0', emissive: '#0f4a5c', transparent: true, opacity: 0.9 }), { bend: true, detail: 0.3, bump: 0.25, gloss: 0.8 }));
        pond.position.y = 0.05;
        g.add(pond);
        const car = new T.Group(), blue = '#5cc3d4', k = new Kit(true);
        k.add('box', blue, 0, 0.75, 0, 1.7, 0.6, 4.2).add('box', blue, 0, 0.6, 2.3, 1.4, 0.4, 0.7, -0.4).add('box', '#fff8ea', 0, 0.95, 0, 1.74, 0.1, 4.1).add('box', '#c8443a', 0, 1.1, 0.35, 1.4, 0.35, 0.5).add('box', '#c8443a', 0, 1.1, -0.75, 1.4, 0.35, 0.5)
            .add('box', '#c8443a', 0, 1.4, 0.05, 1.4, 0.6, 0.14).add('box', '#dff4f6', 0, 1.45, 1.05, 1.5, 0.6, 0.06, -0.35).add('cone', blue, -0.8, 1.2, -1.9, 0.2, 0.7, 0.9, -0.5).add('cone', blue, 0.8, 1.2, -1.9, 0.2, 0.7, 0.9, -0.5)
            .add('ball', '#fff6cf', -0.6, 0.85, 2.15, 0.3).add('ball', '#fff6cf', 0.6, 0.85, 2.15, 0.3).add('ring', '#26221e', -0.38, 1.35, 0.8, 0.42, 0.42, 0.42, 0.5);
        for (const [x, z] of [[-0.85, 1.35], [0.85, 1.35], [-0.85, -1.35], [0.85, -1.35]]) k.add('cyl', '#1b1b1f', x, 0.45, z, 0.85, 0.3, 0.85, 0, 0, Math.PI / 2).add('cyl', '#e8e2d4', x * 1.02, 0.45, z, 0.45, 0.31, 0.45, 0, 0, Math.PI / 2);
        // The driver, in his hat, having a wonderful time. The passenger, not.
        k.add('box', '#c9b58a', -0.38, 1.6, 0.35, 0.6, 0.7, 0.4).add('ball', '#f3e9da', -0.38, 2.15, 0.38, 0.42, 0.5, 0.42);
        k.place(-0.38, 2.36, 0.38, 0, 0.48); HAT(k); k.place();
        k.add('box', '#4a4f57', 0.4, 1.6, 0.35, 0.55, 0.65, 0.4).add('ball', '#f3e9da', 0.4, 2.1, 0.38, 0.4, 0.48, 0.4).add('cyl', '#4a4f57', 0.72, 2.2, 0.4, 0.14, 0.9, 0.14, 0, 0, -0.35).add('cyl', '#4a4f57', 0.1, 2.2, 0.4, 0.14, 0.9, 0.14, 0, 0, 0.35).add('ball', '#20160f', 0.4, 2.04, 0.58, 0.12, 0.17, 0.05);
        k.build(car);
        const props = [-0.35, 0.35].map(x => { const p = new Kit(true).add('box', '#e0b13e', 0, 0, 0, 0.5, 0.09, 0.05).add('box', '#e0b13e', 0, 0, 0, 0.09, 0.5, 0.05).build(car); p.position.set(x, 0.35, -2.2); return p; });
        g.add(car);
        const drops = Array.from({ length: 22 }, () => { const d = new Kit(true).add('blob', '#dff6f8', 0, 0, 0, 0.24).build(g); return d; });
        return t => {
            const c = (t * 0.17) % 1, dive = smooth(0.12, 0.34, c), out = smooth(0.86, 1, c), a = c * TAU * 0.55;
            car.position.set(Math.sin(a) * 1.7, lerp(5.6, 0, dive) + out * 5.6 + (c > 0.34 && c < 0.86 ? Math.sin(t * 2.4) * 0.12 : 0) - 0.4, Math.cos(a) * 1.7);
            car.rotation.set(0.55 * Math.sin(clamp((c - 0.08) / 0.3, 0, 1) * Math.PI) - out * 0.5, a + Math.PI / 2, Math.sin(t * 1.9) * 0.05);
            props.forEach(p => { p.rotation.z = t * 14; });
            const s = clamp((c - 0.31) / 0.18, 0, 1);
            drops.forEach((d, i) => { const b = i / 22 * TAU, r = 1.4 + s * 3; d.visible = s > 0 && s < 1; d.position.set(car.position.x + Math.cos(b) * r, Math.sin(s * Math.PI) * (2 + i % 4) + 0.1, car.position.z + Math.sin(b) * r); });
        };
    },
    // Vietnam: every door opens onto the same room
    g => {
        const k = new Kit(true), rnd = seeded(68);
        const frame = (s, y, c) => k.add('box', c, -1.05 * s, y + 1.9 * s, 0, 0.25 * s, 3.8 * s, 0.3).add('box', c, 1.05 * s, y + 1.9 * s, 0, 0.25 * s, 3.8 * s, 0.3).add('box', c, 0, y + 3.85 * s, 0, 2.35 * s, 0.25 * s, 0.3);
        for (let i = 0; i < 7; i++) { const s = 1.05 * Math.pow(0.76, i); k.place(0, 0, 0.9 - i * 0.3); frame(s, 0, i % 2 ? '#5a181c' : '#7a2226'); }
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2; k.place(Math.cos(a) * 5.4, 4.2 + (i % 3) * 1.1, Math.sin(a) * 5.4, -a + Math.PI / 2, 1, 0, (i % 2 - 0.5) * 0.4); frame(1, 0, '#4a1418'); k.add('box', '#2c0c0e', -0.55, 1.9, 0.55, 0.12, 3.6, 1.1, 0, 0.35); }
        k.build(g);
        // Lights, rising. One for roughly every fifty Americans killed while he was president, and room for many more.
        const n = 640, p = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) p.set([(rnd() - 0.5) * 13.6, rnd() * 12, (rnd() - 0.5) * 13.6], i * 3);
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(p, 3));
        g.add(new T.Points(geo, sway(new T.PointsMaterial({ map: SPARK, color: new T.Color('#ffb060').multiplyScalar(1.8), size: 0.2, transparent: true, depthWrite: false, blending: T.AdditiveBlending }))));
        return (t, dt) => { for (let i = 0; i < n; i++) { p[i * 3 + 1] += dt * 0.22; if (p[i * 3 + 1] > 12) p[i * 3 + 1] = 0; } geo.attributes.position.needsUpdate = true; };
    },
    // 1968: the television
    (g, state) => {
        const set = new T.Group();
        new Kit().add('box', '#6f4a2b', 0, 3.1, 0, 5.4, 4, 2.2).add('box', '#8a6038', 0, 3.1, 1.06, 5, 3.6, 0.12).add('cyl', '#3a2a1c', -2, 0.55, 0.6, 0.25, 1.2, 0.25, 0, 0, 0.2).add('cyl', '#3a2a1c', 2, 0.55, 0.6, 0.25, 1.2, 0.25, 0, 0, -0.2)
            .add('cyl', '#3a2a1c', -2, 0.55, -0.6, 0.25, 1.2, 0.25, 0, 0, 0.2).add('cyl', '#3a2a1c', 2, 0.55, -0.6, 0.25, 1.2, 0.25, 0, 0, -0.2).add('cyl', '#e0b13e', 2.05, 4, 1.18, 0.5, 0.15, 0.5, Math.PI / 2).add('cyl', '#e0b13e', 2.05, 3.1, 1.18, 0.5, 0.15, 0.5, Math.PI / 2)
            .add('cyl', '#b9b2a4', -0.9, 6.2, 0, 0.07, 2.8, 0.07, 0, 0, 0.6).add('cyl', '#b9b2a4', 0.9, 6.2, 0, 0.07, 2.8, 0.07, 0, 0, -0.6).build(set);
        const cv = document.createElement('canvas');
        cv.width = 192; cv.height = 160;
        const c = cv.getContext('2d'), tex = new T.CanvasTexture(cv);
        const screen = new T.Mesh(GEO.quad, new T.MeshBasicMaterial({ map: tex }));
        screen.scale.set(3.7, 3.1, 1);
        screen.position.set(-0.45, 3.1, 1.14);
        set.add(screen);
        g.add(set);
        let next = 0;
        return t => {
            const d = Math.hypot(state.px - g.position.x, state.pz - g.position.z);
            set.scale.setScalar(lerp(0.16, 1.15, smooth(2.6, 8.5, d)));
            set.rotation.y = Math.atan2(state.px - g.position.x, state.pz - g.position.z);
            if (t < next) return;
            next = t + 0.09;
            c.fillStyle = '#76828c'; c.fillRect(0, 0, 192, 160);
            c.fillStyle = '#4d5861'; c.fillRect(0, 0, 60, 160);
            c.fillStyle = '#1d2228'; c.beginPath(); c.ellipse(100, 150, 58, 48, 0, 0, TAU); c.fill();
            c.fillStyle = '#c9d0d4'; c.beginPath(); c.ellipse(100, 76, 25, 33, 0, 0, TAU); c.fill();
            c.beginPath(); c.ellipse(73, 78, 6, 12, 0, 0, TAU); c.ellipse(127, 78, 6, 12, 0, 0, TAU); c.fill();
            c.fillStyle = '#eef2f3'; c.fillRect(92, 108, 16, 40);
            for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.28)`; c.fillRect(Math.random() * 192, Math.random() * 160, 5, 2); }
            c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(0, (t * 60) % 160, 192, 18);
            tex.needsUpdate = true;
        };
    },
    // 1973: the oak, the river, the lamp, the door
    (g, state, dir) => {
        const k = new Kit(true), rnd = seeded(73), field = [], leaves = [], out = new T.Vector3();
        k.add('cyl', '#5a4632', 0, 2, 0, 1.4, 4.4, 1.4, 0, 0, 0.06);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.add('cyl', '#5a4632', Math.cos(a) * 1.7, 4.3, Math.sin(a) * 1.7, 0.4, 3.8, 0.4, Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05); }
        for (let i = 0; i < 24; i++) { const a = rnd() * TAU, r = rnd() * 4.6; k.add('blob', ['#5a7038', '#66803f', '#4d6330'][i % 3], Math.cos(a) * r, 5.5 + rnd() * 1.6, Math.sin(a) * r, 2.7, 1.5, 2.7); }
        for (let i = 0; i < 1500; i++) { // its leaves, in a wide low crown
            const a = rnd() * TAU, v = rnd() * 2 - 1, q = Math.sqrt(1 - v * v), w = 0.75 + rnd() * 0.3;
            out.set(Math.cos(a) * q, v, Math.sin(a) * q);
            const at = new T.Vector3(out.x * 5.9 * w, 6.2 + v * 1.9 * w, out.z * 5.9 * w);
            out.x += rnd() - 0.5; out.y += rnd() - 0.7; out.z += rnd() - 0.5;
            leaves.push([at, aim(out.normalize(), rnd() * TAU), 0.55 + rnd() * 0.5, ['#5a7038', '#66803f', '#7d9449', '#4d6330'][i % 4]]);
        }
        for (let i = 0; i < 230; i++) { const a = rnd() * TAU, r = 3 + rnd() * 3.6, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z) < 1.5 && x * dir > 0) continue; field.push([new T.Vector3(x, 0, z), aim(new T.Vector3(rnd() * 0.3 - 0.15, 1, rnd() * 0.3 - 0.15).normalize(), rnd() * TAU), 0.42 + rnd() * 0.2, '#4a5fd0']); }
        g.add(plant('petals', field, { bend: true }), plant('leaf', leaves, { bend: true }));
        // The exit, at the far wall
        k.place(dir * 6.6, 0, 0, dir * Math.PI / 2);
        k.add('box', '#8a6a43', -1.15, 1.7, 0, 0.35, 3.4, 0.5).add('box', '#8a6a43', 1.15, 1.7, 0, 0.35, 3.4, 0.5).add('box', '#8a6a43', 0, 3.5, 0, 2.7, 0.35, 0.5);
        k.place(dir * 4.7, 0, -2.6).add('cyl', '#2b2f3c', 0, 1.3, 0, 0.12, 2.6, 0.12).add('cyl', '#2b2f3c', 0, 0.06, 0, 0.8, 0.12, 0.8).add('cone', '#efe2c0', 0, 2.7, 0, 1.2, 0.8, 1.2);
        k.build(g);
        const light = new T.Mesh(GEO.quad, new T.MeshBasicMaterial({ color: new T.Color('#fff4d0').multiplyScalar(2.5), side: T.DoubleSide, fog: false }));
        light.scale.set(2, 3.3, 1);
        light.position.set(dir * 6.6, 1.7, 0);
        light.rotation.y = Math.PI / 2;
        g.add(light);
        const bulb = new Kit(true, true).add('ball', '#fff3c0', 0, 0, 0, 0.5).build(g);
        bulb.position.set(dir * 4.7, 2.4, -2.6);
        return t => { light.material.color.setHSL(0.13, 1, 0.9 + Math.sin(t * 2) * 0.05).multiplyScalar(2); };
    },
    // 1913: the whole town leans in to look
    (g, state) => {
        const church = new T.Group();
        const k = new Kit(true), white = '#e9e2d2';
        k.add('box', white, 0, 1.6, 0, 2.5, 3.2, 2.5).add('roof', '#4a3a40', 0, 3.75, 0, 2.95, 1.35, 2.7).add('box', white, 0, 4.8, 0.3, 1.05, 2.3, 1.05).add('cone', '#4a3a40', 0, 7.2, 0.3, 1.5, 2.7, 1.5)
            .add('box', '#c9a24a', 0, 8.95, 0.3, 0.1, 0.95, 0.1).add('box', '#c9a24a', 0, 9.1, 0.3, 0.55, 0.1, 0.1).add('box', '#0c070c', 0, 0.95, 1.26, 0.95, 1.9, 0.06).add('box', '#0c070c', 0, 4.9, 0.84, 0.5, 0.9, 0.06);
        for (const x of [-0.85, 0.85]) k.add('box', '#0c070c', x, 1.9, 1.26, 0.4, 1, 0.05);
        k.build(church);
        g.add(church);
        // Eyes in every window
        const eyes = [[-0.85, 2, 1.32], [0.85, 2, 1.32], [0, 1.45, 1.34], [0, 0.85, 1.34], [0, 5, 0.92]].map(([x, y, z], i) => { const e = new Kit(true, true); for (const s of [-0.1, 0.1]) e.add('ball', '#ffe9a8', x + s, 0, z, 0.13, 0.15, 0.06).add('ball', '#1a1012', x + s, 0, z + 0.03, 0.06, 0.08, 0.04); const m = e.build(church); m.position.y = y; return { m, i }; });
        // One very large finger
        const hand = new T.Group();
        new Kit(true).add('ball', '#cdb7a6', 0, 0, 0, 1.3, 1.1, 0.9).add('cyl', '#cdb7a6', -0.3, 1, 0, 0.36, 1.5, 0.36).add('ball', '#cdb7a6', -0.3, 1.75, 0, 0.36).add('ball', '#bfa694', 0.05, 0.38, 0.25, 0.4, 0.5, 0.45).add('ball', '#bfa694', 0.35, 0.3, 0.25, 0.4, 0.5, 0.45).add('ball', '#bfa694', -0.1, 0.05, 0.45, 0.8, 0.32, 0.32)
            .add('cyl', '#1f1b26', 0, -1.1, 0, 1.15, 1.3, 1).add('cyl', '#efe8d8', 0, -0.5, 0, 1.2, 0.25, 1.05).build(hand);
        g.add(hand);
        // The congregation, on the fence
        const crows = [];
        const fence = new Kit(true);
        for (let i = 0; i < 16; i++) {
            const a = (i + 0.5) / 16 * TAU, x = Math.cos(a) * 6.2, z = Math.sin(a) * 6.2;
            if (Math.abs(z) < 3.4) continue; // leave the ways in and out clear
            fence.add('box', white, x, 0.7, z, 0.16, 1.4, 0.16).add('box', white, x, 0.9, z, 0.09, 0.12, 2.4, 0, -a, 0);
            const crow = new T.Group();
            const c = new Kit(true).add('ball', '#17141c', 0, 0.35, 0, 0.5, 0.72, 0.6).add('ball', '#1f1b26', 0, 0.82, 0.08, 0.4).add('cone', '#4a4036', 0, 0.8, 0.4, 0.12, 0.36, 0.1, Math.PI / 2).add('cone', '#17141c', 0, 0.12, -0.32, 0.3, 0.7, 0.12, 2.3);
            for (const s of [-0.12, 0.12]) c.add('ball', '#ffe9a8', s, 0.88, 0.22, 0.1).add('ball', '#8e2430', s, 0.88, 0.26, 0.05);
            if (i % 2) c.add('ball', '#c9bfae', 0, 0.9, -0.02, 0.5, 0.46, 0.4); else c.add('cyl', '#0c0a10', 0, 1.02, 0.05, 0.5, 0.04, 0.5).add('cyl', '#0c0a10', 0, 1.16, 0.05, 0.3, 0.26, 0.3);
            c.build(crow);
            crow.position.set(x, 1.4, z);
            g.add(crow);
            crows.push(crow);
        }
        fence.build(g);
        return t => {
            const dx = state.px - g.position.x, dz = state.pz - g.position.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
            church.rotation.order = 'YXZ';
            church.rotation.set(0.05 + 0.26 * (1 - smooth(3, 9, d)), a, Math.sin(t * 0.6) * 0.03);
            hand.position.set(Math.sin(a + 0.75) * 2.7, 4.7 + Math.sin(t * 0.8) * 0.2, Math.cos(a + 0.75) * 2.7);
            hand.rotation.set(0.25, a, Math.sin(t * 5.2) * 0.32 * (Math.sin(t * 0.9) > -0.2 ? 1 : 0.1));
            for (const { m, i } of eyes) m.scale.y = Math.sin(t * 0.8 + i * 2.1) > 0.93 ? 0.08 : 1;
            for (const c of crows) c.rotation.y = Math.atan2(state.px - g.position.x - c.position.x, state.pz - g.position.z - c.position.z) + (t % 6 > 5 ? Math.sin(t * 12) * 0.35 : 0);
        };
    }
];

function buildMaze(scene, base, big) {
    const plan = planMaze(), rnd = seeded(36);
    let wires = null; // the bulbs that wait for the lights to come on
    const world = (c, r) => [c * S, r * S];
    scene.background = new T.Color();
    scene.fog = new T.Fog('#efc08a', 5, 44);
    const hemi = new T.HemisphereLight('#eef0ff', '#8f7a68', 2);
    const sun = new T.DirectionalLight('#fff0d8', 1.5);
    sun.position.copy(SUN);
    scene.add(hemi, sun);
    const motes = makeMotes(big ? 420 : 240);
    scene.add(motes);

    const dome = makeDome();
    dome.renderOrder = -1;
    scene.add(dome);

    // Walls, grouped by chapter
    const walls = LOOK.map(() => []);
    const seen = new Set();
    for (const [k, look] of plan.open) {
        const [c, r] = k.split(',').map(Number);
        for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
            const w = plan.key(c + dc, r + dr);
            if (plan.open.has(w) || seen.has(w)) continue;
            seen.add(w);
            walls[look].push([c + dc, r + dr]);
        }
    }
    const m = new T.Matrix4(), q = new T.Quaternion(), heights = new Map(), parts = []; // parts: chapter scenery, hidden when far away
    const keep = (mesh, look) => { scene.add(mesh); mesh.computeBoundingSphere(); parts.push({ mesh, look, at: mesh.boundingSphere.center, r: mesh.boundingSphere.radius }); };
    walls.forEach((list, look) => {
        const skin = wallPaint(look);
        const mesh = new T.InstancedMesh(GEO.box, surface(new T.MeshLambertMaterial({ map: skin, bumpMap: skin, bumpScale: [5, 2, 1.5, 2.5, 3, 4, 1.5, 0, 4, 0.6, 4, 4][look] }),
            { bend: true, detail: 0.55, bump: [0.5, 0.1, 0.25, 0.2, 0.12, 0.12, 0.12, 0.2, 0.25, 0.2, 0.5, 0.1][look], gloss: [0, 0.12, 0.1, 0, 0.3, 0.45, 0, 0, 0.45, 0.25, 0, 0.1][look] }), list.length);
        list.forEach(([c, r], i) => {
            const [x, z] = world(c, r), h = look === 5 ? 4.4 : 3.7 + rnd() * 1.1;
            heights.set(plan.key(c, r), h);
            mesh.setMatrixAt(i, m.compose(new T.Vector3(x, h / 2, z), q, new T.Vector3(S, h, S)));
        });
        keep(mesh, look);
        const trim = MOOD[look].trim;
        if (!trim) return;
        for (const top of [0, 1]) {
            const [color, tall] = trim[top], edge = new T.InstancedMesh(GEO.box, surface(new T.MeshLambertMaterial({ color }), { bend: true, detail: 0.8, bump: 0.3, gloss: 0.3, bevel: true }), list.length);
            list.forEach(([c, r], i) => { const [x, z] = world(c, r), h = heights.get(plan.key(c, r)); edge.setMatrixAt(i, m.compose(new T.Vector3(x, top ? h - tall / 2 + 0.03 : tall / 2, z), q, new T.Vector3(S + (top ? 0.2 : 0.12), tall, S + (top ? 0.2 : 0.12)))); });
            keep(edge, look);
        }
    });
    // Checkerboard floor, one piece per chapter so distant ones can be skipped
    LOOK.forEach(({ floor }, look) => {
        const cells = [...plan.open].filter(([, l]) => l === look).map(([k]) => k.split(',').map(Number)), grassy = look === 0 || look === 10;
        const tiles = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), surface(new T.MeshLambertMaterial(),
            { bend: true, detail: grassy ? 0.45 : 0.6, bump: grassy ? 0.7 : 0.22, gloss: grassy ? 0 : [0, 0.3, 0.45, 0.4, 0.75, 0.5, 0.35, 0.6, 0.65, 0.45, 0, 0.45][look], bevel: false }), cells.length * 4);
        let n = 0;
        for (const [c, r] of cells) {
            const [x, z] = world(c, r);
            for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
                tiles.setMatrixAt(n, m.compose(new T.Vector3(x + (a - 0.5) * S / 2, 0, z + (b - 0.5) * S / 2), q, new T.Vector3(S / 2 - 0.018, 1, S / 2 - 0.018)));
                tiles.setColorAt(n++, new T.Color(floor[(a + b) % 2]));
            }
        }
        keep(tiles, look);
    });
    const grout = new T.Mesh(new T.PlaneGeometry(WIDTH * S * 1.2, 60 * S).rotateX(-Math.PI / 2), surface(new T.MeshLambertMaterial({ color: '#3a3028' }), { bend: true }));
    grout.position.set(WIDTH * S / 2, -0.012, 20 * S);
    scene.add(grout);

    // Every open side of every wall, for leaves, grass and lamps
    const sides = [];
    for (const [k, look] of plan.open) {
        const [c, r] = k.split(',').map(Number);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (heights.has(plan.key(c + dx, r + dz))) sides.push({ c, r, dx, dz, look, h: heights.get(plan.key(c + dx, r + dz)) });
    }
    const green = {}, much = big ? 1 : 0.5, out = new T.Vector3();
    const grow = (kind, look, x, y, z, size, color, dx, dy, dz) => ((green[look] ||= {})[kind] ||= []).push([new T.Vector3(x, y, z), aim(out.set(dx + (rnd() - 0.5) * 0.7, dy, dz + (rnd() - 0.5) * 0.7).normalize(), rnd() * TAU), size * (0.7 + rnd() * 0.6), color]);
    const any = list => list[rnd() * list.length | 0];
    for (const { c, r, dx, dz, look, h } of sides) {
        if (look !== 0 && look !== 10) continue;
        const [x, z] = world(c, r), hedge = look === 10;
        const on = (u, off) => [x + dx * (S / 2 - off) + dz * u, z + dz * (S / 2 - off) + dx * u];
        for (let i = 0; i < (hedge ? 100 : 26) * much; i++) { // leaves: all over the hedge, or spilling over the stone
            const [a, b] = on((rnd() - 0.5) * S, -0.02), y = hedge ? 0.15 + rnd() * h : h + 0.12 - rnd() ** 2.2 * 1.7;
            grow('leaf', look, a, Math.min(y, h + 0.05), b, hedge ? 0.36 : 0.3, any(hedge ? ['#5a7a3a', '#7f9f50', '#46642f', '#8fae58'] : ['#6d8a45', '#85a052', '#5a783a']), -dx, hedge ? 0.5 : 0.1, -dz);
        }
        for (let i = 0; i < (hedge ? 9 : 5) * much; i++) { const [a, b] = on((rnd() - 0.5) * S, 0.02); if (hedge) grow('petals', look, a, 0.7 + rnd() * (h - 1), b, 0.42, any(['#4a5fd0', '#5a50c0']), -dx * 0.8, 0.9, -dz * 0.8); }
        for (let i = 0; i < 17 * much; i++) { const [a, b] = on((rnd() - 0.5) * S, rnd() ** 2 * 0.5); grow(i % 5 ? 'grass' : 'petals', look, a, 0, b, i % 5 ? 0.4 : 0.36, i % 5 ? any(['#8c9a48', '#a8a850', '#74903e']) : '#4a5fd0', -dx * 0.25, 1, -dz * 0.25); }
    }
    for (const [look, kinds] of Object.entries(green)) for (const [kind, list] of Object.entries(kinds)) keep(plant(kind, list, { bend: true }), +look);

    // Lamps on the walls, wherever a chapter has them
    const lamps = [], busy = new Set([...plan.cast, ...plan.scenes].map(p => plan.key(p.c, p.r)));
    for (const side of sides) {
        const kind = MOOD[side.look].lamp, [x, z] = world(side.c, side.r);
        if (!kind || busy.has(plan.key(side.c, side.r)) || lamps.some(l => Math.hypot(l.x - x, l.z - z) < 3.1 * S)) continue;
        lamps.push({ ...side, x: x + side.dx * (S / 2 - 0.3), z: z + side.dz * (S / 2 - 0.3), wired: kind[0] === 'wired', color: kind[0] === 'wired' ? '#000' : kind[0], power: kind[1] });
    }
    LOOK.forEach((_, look) => {
        const mine = lamps.filter(l => l.look === look);
        if (!mine.length) return;
        const metal = new Kit(true), glass = new Kit(true, true), wired = mine[0].wired;
        for (const l of mine) {
            const turn = Math.atan2(-l.dx, -l.dz);
            metal.place(l.x, 2.3, l.z, turn).add('box', '#6a4c22', 0, -0.12, -0.26, 0.16, 0.42, 0.05).add('cyl', '#8a682e', 0, -0.2, -0.13, 0.04, 0.28, 0.04, Math.PI / 2).add('cyl', '#8a682e', 0, -0.16, 0, 0.2, 0.05, 0.2).add('ring', '#8a682e', 0, 0.2, 0, 0.17, 0.17, 0.17, Math.PI / 2);
            glass.place(l.x, 2.3, l.z).add('ball', wired ? '#ffd27a' : l.color, 0, 0.03, 0, 0.19, 0.3, 0.19);
        }
        scene.add(metal.build());
        const bulbs = glass.build();
        for (const b of bulbs.children) for (let i = 0; !wired && i < b.count; i++) b.setColorAt(i, new T.Color(mine[0].color).lerp(new T.Color('#ffffff'), 0.25).multiplyScalar(3));
        scene.add(bulbs);
        if (wired) wires = bulbs.children[0].material;
    });

    // Things adrift overhead, chosen to suit the chapter
    const drift = [];
    const suits = [[HAT, CUP], [CUP, PEN], [BULB, HAT], [BALLOT, CUP], [PHONE, HAT], [], [PEN, BALLOT], [HAT, CUP], [], [PHONE, BULB], [HAT, BULB], [DISH, BOTTLE]];
    const cells = [...plan.open].filter(([, look]) => suits[look].length);
    for (let i = 0; i < 70; i++) {
        const [k, look] = cells[rnd() * cells.length | 0], [c, r] = k.split(',').map(Number), [x, z] = world(c, r);
        const kit = new Kit(true);
        suits[look][i % 2](kit);
        const thing = kit.build(scene);
        thing.position.set(x, 5 + rnd() * 3.5, z);
        thing.scale.setScalar(0.7 + rnd() * 0.9);
        drift.push({ thing, y: thing.position.y, a: rnd() * 9 });
    }

    const state = { px: 0, pz: 0, power: 0, lit: false };
    const rooms = plan.rooms.map((room, i) => {
        const group = new T.Group(), [x, z] = world(room.c, room.r);
        group.position.set(x, 0, z);
        scene.add(group);
        return { ...room, x, z, group, move: ROOMS[ORDER[i]](group, state, room.dir), met: false, id: 's' + ORDER[i], title: STORY.titles[i], look: ORDER[i] };
    });
    // A soft shaft of light over anyone you have not met
    const beamLight = softBeam(0.42);
    const cast = plan.cast.map(p => {
        const [x, z] = world(p.c, p.r), person = makeCreature(p, { Kit, GEO, sway, paint, beagle, HAT, base, FLESHY });
        person.position.set(x - p.fx * 0.75, 0, z - p.fz * 0.75);
        person.home = { x: person.position.x };
        person.rotation.y = Math.atan2(p.fx, p.fz);
        scene.add(person);
        const beam = new T.Mesh(new T.CylinderGeometry(0.45, 0.95, 15, 24, 1, true), beamLight);
        beam.position.set(person.position.x, 7.5, person.position.z);
        scene.add(beam);
        return { ...p, x: person.position.x, z: person.position.z, person, beam, met: false, won: false, bow: 0 };
    });
    const scenes = plan.scenes.map(p => {
        const [x, z] = world(p.c, p.r), sign = sceneSign(p);
        sign.position.set(x, 0, z);
        sign.rotation.y = Math.atan2(p.fx, p.fz);
        scene.add(sign);
        return { ...p, x, z, sign, scene: true, met: false, won: false };
    });
    const dog = beagle();
    scene.add(dog);
    const under = new T.Mesh(new T.CircleGeometry(0.62, 20).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
        vertexShader: 'varying vec2 q; void main() { q = position.xz / 0.62; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 q; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.6 * exp(-dot(q, q) * 4.0) * (1.0 - dot(q, q))); }' }));
    under.scale.set(0.8, 1, 1.25);
    under.position.y = 0.02;
    dog.add(under);

    const all = [...heights.keys()].map(k => k.split(',').map(Number));
    bakeMaze({
        S, cols: Math.max(...all.map(a => a[0])) + 1, rows: Math.max(...all.map(a => a[1])) + 1, sun: SUN,
        // Anyone waiting in a dark chapter gets a light of their own, just in front of them
        lamps: [...lamps, ...cast.map(p => ({ p, look: plan.open.get(plan.key(p.c, p.r)) })).filter(q => MOOD[q.look].lamp).map(({ p }) => ({ x: p.x + p.fx * 0.9, z: p.z + p.fz * 0.9, color: '#ffe0b8', power: 0.42 }))],
        isOpen: (c, r) => plan.open.has(plan.key(c, r)), wallHeight: (c, r) => heights.get(plan.key(c, r)) ?? 4,
        things: [...cast.map(p => ({ x: p.x, z: p.z, r: 0.75, h: 2.2 })), ...rooms.map(p => ({ x: p.x, z: p.z, r: 1.5 })),
            ...scenes.flatMap(p => [-1.24, 1.24].map(a => ({ x: p.x + p.fz * a, z: p.z + p.fx * a, r: 0.3 })))]
    });
    // A tall figure who stands at the far end of a passage, and then doesn't
    const shade = new T.Group();
    const sk = new Kit(true), dim = '#0d1512';
    sk.add('cyl', dim, -0.17, 0.55, 0, 0.26, 1.1, 0.26).add('cyl', dim, 0.17, 0.55, 0, 0.26, 1.1, 0.26).add('box', dim, 0, 1.6, 0, 0.8, 1.1, 0.4).add('cyl', dim, -0.47, 1.5, 0, 0.18, 1.1, 0.18).add('cyl', dim, 0.47, 1.5, 0, 0.18, 1.1, 0.18)
        .add('ball', dim, 0, 2.4, 0, 0.46, 0.6, 0.46).add('ball', dim, -0.25, 2.38, 0, 0.08, 0.26, 0.18).add('ball', dim, 0.25, 2.38, 0, 0.08, 0.26, 0.18);
    sk.place(0, 2.62, 0, 0, 0.55); HAT(sk, dim);
    sk.build(shade);
    new Kit(true, true).add('ball', '#c8ffe4', -0.09, 2.44, 0.2, 0.06).add('ball', '#c8ffe4', 0.09, 2.44, 0.2, 0.06).build(shade);
    shade.visible = false;
    scene.add(shade);
    // Shows where a tap is taking you
    const marker = new T.Mesh(new T.RingGeometry(0.42, 0.62, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#fff3b8', transparent: true, opacity: 0.9, fog: false }));
    marker.position.y = 0.06;
    marker.visible = false;
    scene.add(marker);

    // The order the beagle visits everyone in
    const tour = [];
    rooms.forEach((room, i) => { tour.push(room); tour.push(...[...cast, ...scenes].filter(p => p.leg === i).sort((a, b) => a.deep - b.deep)); });
    for (const stop of tour) stop.steps = plan.stepsTo(stop.person || stop.scene ? stop.c : stop.c - stop.dir, stop.r);

    return { plan, world, rooms, cast, scenes, tour, dog, shade, marker, drift, dome, hemi, sun, motes, parts, wires, under, state, cellOf: (x, z) => [Math.round(x / S), Math.round(z / S)] };
}

// ===== Sound: a river, then a music box that is slightly wrong =====
function buildSound(ctx, base) {
    if (!ctx) return { step() {}, river() {}, mute() {}, chime() {}, whisper() {}, tick() {} };
    const out = ctx.createGain();
    out.connect(ctx.destination);
    const noise = ctx.createBufferSource(), buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), data = buffer.getChannelData(0);
    let b = 0;
    for (let i = 0; i < data.length; i++) { b = b * 0.96 + (Math.random() * 2 - 1) * 0.12; data[i] = b; }
    noise.buffer = buffer;
    noise.loop = true;
    const river = ctx.createGain(), tone = ctx.createBiquadFilter();
    tone.type = 'bandpass'; tone.frequency.value = 750; tone.Q.value = 0.4;
    river.gain.value = 0;
    noise.connect(tone).connect(river).connect(out);
    noise.start();
    const echo = ctx.createDelay(1), feed = ctx.createGain(), box = ctx.createGain();
    echo.delayTime.value = 0.42; feed.gain.value = 0.38; box.gain.value = 0.5;
    box.connect(out); box.connect(echo); echo.connect(feed).connect(echo); feed.connect(out);
    const note = (hz, at, vol, len, type = 'triangle') => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = hz; o.detune.value = Math.random() * 24 - 12;
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
        o.connect(g).connect(box); o.start(at); o.stop(at + len + 0.05);
    };
    const scale = [0, 3, 5, 7, 10, 12, 15, 17], roots = [0, -4, -2, 3];
    let next = 0, beat = 0, at = 3;
    // The neighbors, whispering backward
    const hush = ctx.createGain();
    hush.gain.value = 0;
    hush.connect(out);
    fetch(base + 'voice/whispers.mp3').then(r => r.arrayBuffer()).then(d => new Promise((yes, no) => ctx.decodeAudioData(d, yes, no))).then(d => {
        const s = ctx.createBufferSource();
        s.buffer = d; s.loop = true; s.connect(hush); s.start();
    }).catch(() => {});
    return {
        whisper: on => hush.gain.setTargetAtTime(on ? 0.16 : 0, ctx.currentTime, 1.2),
        river: v => river.gain.setTargetAtTime(v, ctx.currentTime, 0.8),
        mute: m => out.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05),
        tick: good => note(good ? 880 : 150, ctx.currentTime, good ? 0.07 : 0.14, good ? 0.18 : 0.35, good ? 'triangle' : 'sawtooth'),
        chime: () => [0, 7, 12, 19].forEach((n, i) => note(523 * Math.pow(2, n / 12), ctx.currentTime + i * 0.09, 0.12, 1.2, 'sine')),
        step(on, sad) {
            if (!on || ctx.state !== 'running') return;
            if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
            while (next < ctx.currentTime + 0.25) {
                const root = 220 * Math.pow(2, roots[Math.floor(beat / 12) % 4] / 12);
                if (sad) { if (beat % 9 === 0) note(root / 2, next, 0.09, 4.5, 'sine'); }
                else {
                    if (beat % 3 === 0) note(root / 2, next, 0.1, 1.3);
                    if (beat % 3 || Math.random() < 0.6) { at = clamp(at + (Math.random() * 5 | 0) - 2, 0, 7); note(root * 2 * Math.pow(2, scale[at] / 12), next, 0.055, 0.9); }
                }
                beat++;
                next += 0.46;
            }
        }
    };
}

// ===== Words and buttons on screen =====
const HUD_CSS = `
#hillCountry { font-family: Georgia, 'Times New Roman', serif; color: #fff8e6; user-select: none; -webkit-user-select: none; touch-action: none; }
#hillCountry canvas { display: block; width: 100%; height: 100%; touch-action: none; }
#hillCountry button { min-height: 44px; padding: 8px 16px; font: inherit; font-size: 1rem; color: #fff8e6; background: rgba(20, 14, 10, 0.72); border: 1px solid rgba(255, 236, 190, 0.6); border-radius: 4px; cursor: pointer; touch-action: manipulation; }
#hillCountry button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
#hillCountry button[aria-pressed="true"] { color: #17120c; background: #f1cd86; }
#hillCountry [hidden] { display: none !important; }
.hc-top { position: absolute; top: max(10px, env(safe-area-inset-top)); right: 10px; display: flex; gap: 8px; }
.hc-met { position: absolute; top: max(20px, env(safe-area-inset-top)); left: 14px; font-size: 0.95rem; text-shadow: 0 1px 4px #000; }
.hc-title { position: absolute; top: 15%; left: 16px; right: 16px; text-align: center; pointer-events: none; opacity: 0; transition: opacity 0.9s; text-shadow: 0 2px 14px rgba(0, 0, 0, 0.85); }
.hc-title.on { opacity: 1; }
.hc-title.who { top: 68px; }
.hc-title.who b { font-size: clamp(1.4rem, 5.6vw, 2.3rem); }
.hc-title.who span { font-size: 1rem; }
.hc-title b { display: block; font-size: clamp(2.2rem, 10vw, 4.4rem); line-height: 1.05; }
.hc-title span { font-size: clamp(1.15rem, 4.6vw, 1.8rem); font-style: italic; }
.hc-foot { position: absolute; left: 12px; right: 12px; bottom: max(14px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; align-items: center; gap: 10px; pointer-events: none; }
.hc-foot button { pointer-events: auto; }
.hc-words { max-width: 620px; padding: 10px 16px; text-align: center; font-size: clamp(1rem, 4vw, 1.2rem); line-height: 1.4; background: rgba(14, 10, 8, 0.78); border-radius: 4px; }
.hc-words:empty { display: none; }
.hc-stick { position: absolute; left: 24px; bottom: calc(128px + env(safe-area-inset-bottom)); width: 136px; height: 136px; border: 2px solid rgba(255, 248, 230, 0.75); border-radius: 50%; background: rgba(20, 14, 10, 0.16); touch-action: none; }
.hc-stick::before { content: ''; position: absolute; inset: -22px; border-radius: 50%; } /* forgiving touch area */
.hc-stick i { position: absolute; left: 39px; top: 39px; width: 54px; height: 54px; border-radius: 50%; background: rgba(255, 248, 230, 0.5); pointer-events: none; }
.hc-stick.held i { background: rgba(255, 248, 230, 0.9); }
.hc-stick b { position: absolute; width: 0; height: 0; border: 8px solid transparent; pointer-events: none; }
.hc-stick b:nth-of-type(1) { left: 58px; top: 4px; border-bottom-color: #fff8e6; }
.hc-stick b:nth-of-type(2) { left: 58px; bottom: 4px; border-top-color: #fff8e6; }
.hc-stick b:nth-of-type(3) { left: 4px; top: 58px; border-right-color: #fff8e6; }
.hc-stick b:nth-of-type(4) { right: 4px; top: 58px; border-left-color: #fff8e6; }
.hc-tip { position: absolute; left: 50%; bottom: 300px; transform: translateX(-50%); width: max-content; max-width: min(320px, 88vw); padding: 10px 16px; text-align: center; font-size: 1.05rem; line-height: 1.4; color: #17120c; background: #f1cd86; border-radius: 4px; pointer-events: none; }
.hc-face { position: absolute; right: 20px; bottom: 240px; min-height: 56px; min-width: 128px; font-weight: bold; }
#hillCountry .hc-face { color: #17120c; background: #f1cd86; border-color: #f1cd86; }
.hc-battle .hc-top, .hc-battle .hc-foot, .hc-battle .hc-stick, .hc-battle .hc-met, .hc-battle .hc-title, .hc-battle .hc-tip, .hc-battle .hc-face { display: none !important; }
@media (max-height: 500px) { .hc-face { bottom: 90px; } }
.hc-touch .hc-follow { position: absolute; right: 8px; bottom: 156px; min-height: 56px; max-width: 128px; }
@media (max-height: 500px) {
    .hc-touch .hc-stick { bottom: 18px; }
    .hc-touch .hc-follow { bottom: 24px; }
    .hc-touch .hc-words { max-width: 44vw; }
    .hc-tip { bottom: 120px; }
}
.hc-fade { position: absolute; inset: 0; background: #fff6e2; opacity: 0; pointer-events: none; }
.hc-end { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 18px; padding: 24px; text-align: center; color: #3a2a18; }
.hc-end p { max-width: 420px; font-size: 1.3rem; line-height: 1.5; }
`;

export function start({ root, voice, audio, base, raf, wake }) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: HUD_CSS }));
    const touch = matchMedia('(pointer: coarse)').matches;
    const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    let sharp = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2);
    renderer.setPixelRatio(sharp);
    const big = !touch && Math.min(screen.width, screen.height) > 600; // computers get more leaves and finer light
    const finish = makeFinish(renderer, big ? 2 : 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // nothing that casts one moves, so once is enough
    renderer.shadowMap.needsUpdate = true;
    root.append(renderer.domElement);
    root.insertAdjacentHTML('beforeend', `
        <div class="hc-fade"></div>
        <div class="hc-met" hidden></div>
        <div class="hc-title"><b></b><span></span></div>
        <div class="hc-top"><button type="button" class="hc-mute" aria-pressed="false">Mute</button><button type="button" class="hc-leave">Wake up</button></div>
        <div class="hc-foot"><button type="button" class="hc-go" hidden>Step forward</button>
            <button type="button" class="hc-follow" aria-pressed="false" hidden>Follow the beagle</button>
            <div class="hc-words" aria-live="polite"></div></div>
        <div class="hc-tip" hidden></div>
        <button type="button" class="hc-face" hidden></button>
        <div class="hc-stick" hidden aria-hidden="true"><b></b><b></b><b></b><b></b><i></i></div>`);
    const $ = s => root.querySelector(s);
    const camera = new T.PerspectiveCamera(68, 1, 0.08, 600);
    camera.rotation.order = 'YXZ';
    const sound = buildSound(audio, base);

    const vistaScene = new T.Scene();
    const vista = buildVista(vistaScene, big);
    let fallScene, fall, mazeScene, maze;

    const size = () => {
        const w = innerWidth, h = innerHeight;
        renderer.setSize(w, h, false);
        finish.size();
        camera.aspect = w / h;
        camera.fov = w < h ? 78 : 66; // tall screens need a wider view
        camera.updateProjectionMatrix();
    };
    size();
    addEventListener('resize', size);

    // --- The narrator ---
    let line = null, titleTimer = 0;
    function say(id, big, small) {
        const parts = STORY.lines[id].match(/[^.!?]+[.!?]+/g).map(s => s.trim());
        const total = parts.join('').length;
        let sum = 0;
        line = { parts: parts.map(s => ({ s, end: (sum += s.length) / total })), t: 0, guess: total / 13.5, live: false };
        voice.muted = muted;
        voice.src = base + 'voice/' + id + '.mp3';
        const mine = line;
        voice.play().then(() => { mine.live = true; }).catch(() => {}); // captions carry on without him
        if (big) {
            $('.hc-title b').textContent = big;
            $('.hc-title span').textContent = small;
            $('.hc-title').classList.toggle('who', !/^s\d/.test(id));
            $('.hc-title').classList.add('on');
            titleTimer = 5;
        }
    }
    function narrate(dt) {
        if (titleTimer > 0 && (titleTimer -= dt) <= 0) $('.hc-title').classList.remove('on');
        if (!line) return;
        const live = line.live && voice.duration > 0;
        line.t = live ? voice.currentTime : line.t + dt;
        const part = line.t / (live ? voice.duration : line.guess);
        const now = line.parts.find(p => part <= p.end + 0.004);
        if ((live && voice.ended) || !now) { line = null; $('.hc-words').textContent = ''; return; }
        if ($('.hc-words').textContent !== now.s) $('.hc-words').textContent = now.s;
    }

    // --- Controls ---
    let muted = false, follow = false;
    const keys = new Set(), stick = { id: null, dx: 0, dy: 0 }, look = { id: null, x: 0, y: 0, moved: 0, at: 0 };
    let walkTo = null; // the spot you tapped, if any
    const me = { x: 0, z: 0, yaw: 0, pitch: 0, bob: 0, speed: 0 };
    const setFollow = on => { follow = on; if (on) { stopWalk(); hideTip(); } $('.hc-follow').setAttribute('aria-pressed', on); $('.hc-follow').textContent = on ? 'Stop following' : 'Follow the beagle'; };
    $('.hc-mute').addEventListener('click', () => { muted = !muted; voice.muted = muted; sound.mute(muted); $('.hc-mute').setAttribute('aria-pressed', muted); });
    $('.hc-leave').addEventListener('click', () => wake());
    $('.hc-go').addEventListener('click', () => stepForward());
    $('.hc-follow').addEventListener('click', () => setFollow(!follow));
    const MOVES = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', KeyQ: 'tl', KeyE: 'tr' };
    addEventListener('keydown', e => {
        const move = MOVES[e.code];
        if (!move || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        keys.add(move);
        if (move === 'f') stepForward();
        if (phase === 'maze' && !battle) { setFollow(false); stopWalk(); hideTip(); }
    });
    addEventListener('keyup', e => keys.delete(MOVES[e.code]));
    addEventListener('blur', () => keys.clear());
    const view = renderer.domElement;
    const pad = $('.hc-stick'), knob = $('.hc-stick i'), tip = $('.hc-tip');
    const hideTip = () => { tip.hidden = true; };
    const stopWalk = () => { walkTo = null; if (maze) maze.marker.visible = false; };
    // Phones and tablets get the pad. It also appears if a touchscreen laptop is touched
    const useTouch = () => { root.classList.add('hc-touch'); if (phase === 'maze') pad.hidden = false; };
    root.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') useTouch(); });
    root.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); // no page scrolling or bouncing
    root.addEventListener('contextmenu', e => e.preventDefault());

    // The pad: up and down walk, sideways turns, so one thumb can do everything
    const pushPad = e => {
        const box = pad.getBoundingClientRect(), reach = 48;
        const dx = e.clientX - box.left - box.width / 2, dy = e.clientY - box.top - box.height / 2;
        const far = Math.max(Math.hypot(dx, dy) / reach, 1);
        stick.dx = dx / reach / far;
        stick.dy = dy / reach / far;
        knob.style.transform = `translate(${stick.dx * reach}px, ${stick.dy * reach}px)`;
        if (Math.hypot(stick.dx, stick.dy) > 0.25) { if (follow) setFollow(false); stopWalk(); hideTip(); }
    };
    const dropPad = e => {
        if (e.pointerId !== stick.id) return;
        Object.assign(stick, { id: null, dx: 0, dy: 0 });
        knob.style.transform = '';
        pad.classList.remove('held');
    };
    pad.addEventListener('pointerdown', e => {
        if (stick.id !== null) return;
        stick.id = e.pointerId;
        pad.classList.add('held');
        try { pad.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
        pushPad(e);
    });
    pad.addEventListener('pointermove', e => { if (e.pointerId === stick.id) pushPad(e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, dropPad);

    // Anywhere else: swipe to look around, tap to walk there
    view.addEventListener('pointerdown', e => {
        if (look.id !== null) return;
        Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, at: performance.now() });
        try { view.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
    });
    view.addEventListener('pointermove', e => {
        if (e.pointerId !== look.id) return;
        const dx = e.clientX - look.x, dy = e.clientY - look.y;
        look.x = e.clientX;
        look.y = e.clientY;
        look.moved += Math.hypot(dx, dy);
        if (look.moved < 8) return; // a tap that wobbled a little
        const turn = 3.4 / Math.max(320, Math.min(innerWidth, 900)); // a full swipe across a phone is about half a turn
        me.yaw -= dx * turn;
        me.pitch = clamp(me.pitch - dy * turn * 0.7, -0.7, 1.1);
    });
    const release = e => {
        if (e.pointerId !== look.id) return;
        look.id = null;
        if (e.type === 'pointerup' && look.moved < 8 && performance.now() - look.at < 500) tapWalk(e.clientX, e.clientY);
    };
    view.addEventListener('pointerup', release);
    view.addEventListener('pointercancel', release);

    // Finds the floor square under your finger, or the last open one before a wall
    function tapWalk(x, y) {
        if (phase !== 'maze') return;
        camera.updateMatrixWorld();
        const ray = new T.Vector3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(camera).sub(camera.position);
        const flat = Math.hypot(ray.x, ray.z) || 1;
        const reach = ray.y < 0 ? Math.min(24, camera.position.y / -ray.y * flat) : 24;
        let spot = null;
        for (let d = 0.2; d <= reach; d += 0.2) {
            const at = maze.cellOf(me.x + ray.x / flat * d, me.z + ray.z / flat * d);
            if (!maze.plan.free(...at)) break;
            spot = at;
        }
        setFollow(false);
        hideTip();
        const here = maze.cellOf(me.x, me.z);
        if (!spot || (spot[0] === here[0] && spot[1] === here[1])) { // a wall right beside you: just turn to it
            // Tapping near the edge of the screen swings you well around that way
            const off = Math.atan2(Math.sin(Math.atan2(-ray.x, -ray.z) - me.yaw), Math.cos(Math.atan2(-ray.x, -ray.z) - me.yaw));
            walkTo = { face: me.yaw + clamp(off * 3.5, -1.6, 1.6), left: 1.2 };
            maze.marker.visible = false;
            return;
        }
        walkTo = { steps: maze.plan.stepsTo(...spot), c: spot[0], r: spot[1] };
        [maze.marker.position.x, maze.marker.position.z] = maze.world(...spot);
        maze.marker.visible = true;
    }

    // --- The story, in order ---
    let phase = 'river', clock = 0, since = 0, met = 0, ready = false, fade = 0, fadeTo = 0, fadeSpeed = 1;
    const fadeEl = $('.hc-fade');
    const goto = p => { phase = p; since = 0; };

    function stepForward() {
        if (phase !== 'river' || !ready) return;
        $('.hc-go').hidden = true;
        goto('step');
        if (!fall) { fallScene = new T.Scene(); fall = buildFall(fallScene); }
        fadeTo = 1; fadeSpeed = 0.6;
        sound.river(0);
    }
    function beginFall() {
        goto('fall');
        say('fall');
        fadeTo = 0; fadeSpeed = 1.4;
    }
    function beginMaze() {
        goto('maze');
        const first = maze.rooms[0];
        me.x = first.x - 2 * S;
        me.z = first.z + 2 * S;
        me.yaw = -Math.PI / 4;
        me.pitch = 0.1;
        maze.dog.position.set(first.x - 0.2, 0, first.z + 2 * S);
        fadeTo = 0; fadeSpeed = 0.8;
        $('.hc-follow').hidden = false;
        $('.hc-met').hidden = false;
        const byTouch = touch || root.classList.contains('hc-touch');
        if (byTouch) useTouch();
        tip.textContent = byTouch ? 'Push the pad up to walk and sideways to turn. Or just tap where you want to go.'
            : 'Walk with W A S D or the arrow keys, and drag to look around. Or click where you want to go.';
        tip.hidden = false;
        tally();
    }
    const tally = () => { const won = [...maze.cast, ...maze.scenes].filter(p => p.won).length; $('.hc-met').textContent = `Met ${maze.cast.filter(p => p.met).length} of ${maze.cast.length}` + (won ? `, won ${won}` : ''); };

    // --- Contests ---
    let battle = null, rival = null; // rival is whoever you are standing in front of
    const offer = $('.hc-face');
    offer.addEventListener('click', () => {
        if (battle || !rival) return;
        const foe = rival;
        setFollow(false);
        stopWalk();
        hideTip();
        line = null;
        voice.pause();
        $('.hc-words').textContent = '';
        root.classList.add('hc-battle');
        const feel = foe.person ? foe.person.mood : {}, gentle = foe.id === 'mlk';
        feel.calm = 0;
        battle = startBattle(foe.id, {
            root,
            onHit() { if (!gentle) feel.hurt = 1; sound.tick(true); },
            onMiss() { sound.tick(false); },
            onWin() { foe.won = true; foe.bow = 1; feel.calm = 1; feel.hurt = 0; sound.chime(); tally(); },
            onDone() { battle = null; root.classList.remove('hc-battle'); if (foe.won) feel.calm = 1; }
        });
        battle.foe = foe;
    });
    function end() {
        goto('end');
        line = null;
        voice.pause();
        $('.hc-words').textContent = '';
        $('.hc-title').hidden = true;
        for (const s of ['.hc-follow', '.hc-met', '.hc-top', '.hc-stick', '.hc-tip', '.hc-face']) $(s).hidden = true;
        fadeTo = 1; fadeSpeed = 0.7;
        const n = maze.cast.filter(p => p.met).length, all = maze.cast.length, won = maze.cast.filter(p => p.won).length, played = maze.scenes.filter(p => p.won).length;
        const box = document.createElement('div');
        box.className = 'hc-end';
        box.innerHTML = '<p></p><button type="button">Wake up</button>';
        box.querySelector('p').textContent = `You are on a riverbank. The beagle is gone. You met ${n} of the ${all} people in the maze${n === all ? ', which is all of them' : ''}${won ? `, and got the better of ${won === all ? 'every one' : won}` : ''}. ${played ? `You played ${played} of the ${maze.scenes.length} scenes.` : ''}`;
        box.querySelector('button').addEventListener('click', () => wake());
        root.append(box);
        box.animate([{ opacity: 0 }, { opacity: 0 }, { opacity: 1 }], { duration: 3000 });
        box.querySelector('button').focus();
    }

    function meet(stop) {
        stop.met = true;
        if (stop.scene) {
            say(stop.id, stop.name, stop.note);
            sound.tick(true);
        } else if (stop.person) {
            stop.bow = 1;
            say(stop.id, stop.name, stop.note);
            sound.chime();
            tally();
        } else {
            say(stop.id, stop.title.year, stop.title.name);
            if (stop.look === 2) maze.state.lightIn = 13; // about when he says "the lights come on"
        }
    }

    // Moves with a little breathing room from the walls
    function walk(dx, dz) {
        const ok = (x, z) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => maze.plan.free(...maze.cellOf(x + a * 0.55, z + b * 0.55)))
            && !maze.cast.some(p => Math.hypot(p.x - x, p.z - z) < 1.05 && Math.hypot(p.x - x, p.z - z) < Math.hypot(p.x - me.x, p.z - me.z));
        if (ok(me.x + dx, me.z)) me.x += dx;
        if (ok(me.x, me.z + dz)) me.z += dz;
    }
    const downhill = (steps, c, r) => {
        let best = [c, r], n = steps.get(c + ',' + r) ?? 1e9;
        for (const [a, b] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) {
            const s = steps.get(a + ',' + b);
            if (s !== undefined && s < n) { n = s; best = [a, b]; }
        }
        return best;
    };
    const turnTo = (yaw, dt, rate) => { me.yaw += Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw)) * Math.min(1, dt * rate); };

    // The next point to head for on the way downhill to a goal, turning to face it
    function along(steps, c, r, dt) {
        const a = downhill(steps, c, r), b = downhill(steps, ...a);
        let [tx, tz] = maze.world(...a);
        const [bx, bz] = maze.world(...b), [cx, cz] = maze.world(c, r);
        const settled = Math.hypot(me.x - cx, me.z - cz) < 0.7 || (a[0] - c) * (me.x - cx) + (a[1] - r) * (me.z - cz) > 0;
        if (!settled) [tx, tz] = [cx, cz];
        const fx = me.x - lerp(tx, bx, 0.6), fz = me.z - lerp(tz, bz, 0.6);
        if ((look.id === null || look.moved < 8) && Math.hypot(fx, fz) > 0.6) turnTo(Math.atan2(fx, fz), dt, 3.2);
        return [tx, tz];
    }

    let dogRun = 0, current = null, shadeIn = 20;
    function mazeStep(dt) {
        const { plan, tour, dog, state } = maze;
        // Whoever comes after the last one you met is next
        let last = -1;
        tour.forEach((stop, i) => { if (stop.met) last = i; });
        const goal = tour[last + 1] || null;
        let [c, r] = maze.cellOf(me.x, me.z);
        const talking = line && current;

        let forward = 0, side = 0;
        if (keys.has('f')) forward++;
        if (keys.has('b')) forward--;
        if (keys.has('l')) side--;
        if (keys.has('r')) side++;
        if (keys.has('tl')) me.yaw += dt * 2.1;
        if (keys.has('tr')) me.yaw -= dt * 2.1;
        forward -= Math.abs(stick.dy) < 0.18 ? 0 : clamp(stick.dy * 1.25, -1, 1);
        const push = v => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
        me.yaw -= push(stick.dx) * dt * 2.3;
        let vx, vz;
        if (battle) { // stand still, and keep them in the top half of the screen
            vx = vz = 0;
            const foe = battle.foe, d = Math.hypot(foe.x - me.x, foe.z - me.z) || 1, wide = innerHeight < 500;
            turnTo(Math.atan2(me.x - foe.x, me.z - foe.z) + (wide ? -0.35 : 0), dt, 4);
            me.pitch = lerp(me.pitch, wide ? 0.02 : -0.17, Math.min(1, dt * 4));
            if (d < 3.4) walk((me.x - foe.x) / d * dt * 1.5, (me.z - foe.z) / d * dt * 1.5);
        } else if (follow) {
            vx = vz = 0;
            if (talking) turnTo(Math.atan2(me.x - current.x, me.z - current.z), dt, 2.2);
            else {
                let tx, tz;
                if (goal) {
                    [tx, tz] = along(goal.steps, c, r, dt);
                } else { // everyone has been met: around the oak and out
                    const room = maze.rooms[STATIONS - 1], w = plan.key(c, r), way = room.exit ||= plan.stepsTo(room.c + 2 * room.dir, room.r);
                    [tx, tz] = way.get(w) === 0 ? [room.x + room.dir * 6.6, room.z] : maze.world(...downhill(way, c, r));
                    if (look.id === null) turnTo(Math.atan2(me.x - tx, me.z - tz), dt, 3);
                }
                const d = Math.hypot(tx - me.x, tz - me.z) || 1;
                vx = (tx - me.x) / d * 3.7;
                vz = (tz - me.z) / d * 3.7;
            }
            me.pitch = look.id === null ? lerp(me.pitch, talking && !current.person ? 0.3 : 0.06, dt * 1.6) : me.pitch;
        } else if (walkTo) {
            vx = vz = 0;
            if (walkTo.steps) {
                const [tx, tz] = along(walkTo.steps, c, r, dt), d = Math.hypot(tx - me.x, tz - me.z);
                if (c === walkTo.c && r === walkTo.r && d < 0.5) stopWalk();
                else { vx = (tx - me.x) / d * 4.4; vz = (tz - me.z) / d * 4.4; }
            } else {
                turnTo(walkTo.face, dt, 5);
                if ((walkTo.left -= dt) <= 0) walkTo = null;
            }
        } else {
            const len = Math.max(1, Math.hypot(forward, side));
            const sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
            vx = (-sin * forward + cos * side) / len * 4.7;
            vz = (-cos * forward - sin * side) / len * 4.7;
        }
        walk(vx * dt, vz * dt);
        const speed = Math.hypot(vx, vz);
        me.bob += speed * dt * 1.7;
        [c, r] = maze.cellOf(me.x, me.z);
        state.px = me.x;
        state.pz = me.z;

        // Did you just reach someone?
        for (const p of maze.cast) {
            if (!p.met && Math.abs(p.c - c) + Math.abs(p.r - r) <= 1 && Math.hypot(p.x - me.x, p.z - me.z) < 4) { current = p; meet(p); }
        }
        for (const room of maze.rooms) {
            const d = Math.hypot(room.x - me.x, room.z - me.z);
            room.group.visible = d < 46;
            if (room.group.visible) room.move(clock, dt);
            if (!room.met && Math.max(Math.abs(room.x - me.x), Math.abs(room.z - me.z)) < 2.35 * S) { current = room; meet(room); }
        }
        if (state.lightIn > 0 && (state.lightIn -= dt) <= 0) state.lit = true;
        const exit = maze.rooms[STATIONS - 1];
        if (exit.met && Math.hypot(exit.x + exit.dir * 6.6 - me.x, exit.z - me.z) < 1.7) return end();

        // The beagle runs ahead, then waits for you
        const [dc, dr] = maze.cellOf(dog.position.x, dog.position.z);
        let gx = dog.position.x, gz = dog.position.z;
        const way = goal ? goal.steps : (exit.exit ||= plan.stepsTo(exit.c + 2 * exit.dir, exit.r));
        const mine = way.get(plan.key(c, r)) ?? 0, his = way.get(plan.key(dc, dr)) ?? 0;
        if (Math.abs(mine - his) > 9) { // lost him: he turns up again just ahead
            let at = [c, r];
            for (let i = 0; i < 3; i++) at = downhill(way, ...at);
            [gx, gz] = maze.world(...at);
            dog.position.set(gx, 0, gz);
        } else if (his > Math.max(mine - 3, goal && goal.person ? 1 : 0)) {
            [gx, gz] = maze.world(...downhill(way, dc, dr));
        }
        const ddx = gx - dog.position.x, ddz = gz - dog.position.z, dd = Math.hypot(ddx, ddz);
        const run = dd > 0.15 ? 1 : 0;
        dogRun = lerp(dogRun, run, Math.min(1, dt * 8));
        if (run) { dog.position.x += ddx / dd * Math.min(6.4 * dt, dd); dog.position.z += ddz / dd * Math.min(6.4 * dt, dd); }
        const face = run ? Math.atan2(ddx, ddz) : Math.atan2(me.x - dog.position.x, me.z - dog.position.z);
        dog.rotation.y += Math.atan2(Math.sin(face - dog.rotation.y), Math.cos(face - dog.rotation.y)) * Math.min(1, dt * 9);
        dog.position.y = Math.abs(Math.sin(clock * 9)) * 0.16 * dogRun;
        dog.move(clock, dogRun);

        for (const p of maze.scenes) {
            const d = Math.hypot(p.x - me.x, p.z - me.z);
            p.sign.visible = d < 40;
            if (p.sign.visible) p.sign.animate(clock, p.won);
            if (!p.met && !battle && Math.abs(p.c - c) + Math.abs(p.r - r) <= 1 && d < 3.6) { current = p; meet(p); }
        }
        rival = [...maze.cast, ...maze.scenes].filter(p => p.met && !p.won && Math.hypot(p.x - me.x, p.z - me.z) < 4.6)
            .sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0] || null;
        offer.hidden = !rival || !!battle;
        if (rival && offer.textContent !== buttonFor(rival.id)) offer.textContent = buttonFor(rival.id);
        for (const p of maze.cast) {
            const near = Math.hypot(p.x - me.x, p.z - me.z) < 40;
            p.person.visible = near;
            p.beam.visible = near && !p.met;
            if (!near) continue;
            p.bow = Math.max(0, p.bow - dt * 0.7);
            const feel = p.person.mood;
            feel.talking = line && current === p ? 1 : 0;
            feel.hurt = Math.max(0, feel.hurt - dt * 1.8);
            p.person.animate(clock);
            p.person.position.y = Math.abs(Math.sin(clock * 1.6 + p.c)) * 0.08;
            p.person.rotation.z = Math.sin(clock * 1.1 + p.r) * 0.03;
            p.person.rotation.order = 'YXZ';
            p.person.rotation.x = Math.sin(p.bow * Math.PI) * 0.4;
        }
        // Every so often, someone is already standing up ahead
        shadeIn -= dt;
        const shade = maze.shade;
        if (shade.visible) {
            shade.rotation.y = Math.atan2(me.x - shade.position.x, me.z - shade.position.z);
            if (shadeIn < 0 || Math.hypot(me.x - shade.position.x, me.z - shade.position.z) < 5) { shade.visible = false; shadeIn = 25 + Math.random() * 20; }
        } else if (shadeIn < 0 && !talking) {
            // Look down the passage you are facing for a far, open square
            const ax = Math.round(-Math.sin(me.yaw)), az = Math.round(-Math.cos(me.yaw));
            let far = 0;
            if (Math.abs(ax) + Math.abs(az) === 1) while (far < 7 && plan.free(c + ax * (far + 1), r + az * (far + 1))) far++;
            if (far >= 3 && ![LOOK[5], LOOK[8]].includes(LOOK[plan.open.get(plan.key(c, r))])) {
                [shade.position.x, shade.position.z] = maze.world(c + ax * far, r + az * far);
                shade.visible = true;
                shadeIn = 1.1;
            }
        }
        for (const d of maze.drift) {
            d.thing.visible = Math.hypot(d.thing.position.x - me.x, d.thing.position.z - me.z) < 38;
            d.thing.position.y = d.y + Math.sin(clock * 0.6 + d.a) * 0.5;
            d.thing.rotation.set(Math.sin(clock * 0.4 + d.a) * 0.6, clock * 0.25 + d.a, Math.cos(clock * 0.3 + d.a) * 0.5);
        }

        // Ease the light and haze toward the chapter you are standing in
        const mood = LOOK[plan.open.get(plan.key(c, r)) ?? 0], ease = first ? 1 : Math.min(1, dt * 0.9);
        first = false;
        const air = MOOD[LOOK.indexOf(mood)], slide = (u, v) => { u.value = lerp(u.value, v, ease); };
        mazeScene.fog.color.lerp(tint.set(mood.haze), ease);
        mazeScene.background.copy(mazeScene.fog.color);
        LIGHT.hcLow.value.copy(mazeScene.fog.color);
        LIGHT.hcHigh.value.lerp(tint.set(mood.top), ease);
        maze.dome.position.set(me.x, 0, me.z);
        slide(maze.dome.material.uniforms.cloud, air.cloud);
        slide(maze.dome.material.uniforms.stars, air.stars || 0);
        maze.hemi.intensity = lerp(maze.hemi.intensity, air.fill + (mood === LOOK[2] ? state.power * 0.5 : 0), ease);
        maze.sun.color.lerp(tint.set(air.sun[0]), ease);
        maze.sun.intensity = lerp(maze.sun.intensity, air.sun[1], ease);
        LIGHT.hcSunColor.value.copy(maze.sun.color).multiplyScalar(maze.sun.intensity / Math.PI);
        slide(LIGHT.hcDapple, air.dapple);
        beamStrength = lerp(beamStrength, air.shaft, ease);
        LIGHT.hcPower.value = state.power;
        LIGHT.hcLampUp.value = calm ? 1 : 0.94 + 0.06 * Math.sin(clock * 9) * Math.sin(clock * 5.3); // flames breathe a little
        if (maze.wires) maze.wires.color.setScalar(0.12 + state.power * 1.3);
        const dust = maze.motes.own, [color, drop, blink, large, amount] = air.motes;
        dust.color.value.lerp(tint.set(color), ease);
        slide(dust.live, blink); slide(dust.size, large); slide(dust.amount, amount);
        dust.drop.value = drop; // changing this slowly would send every speck flying
        dust.tall.value = innerHeight * sharp;
        for (const p of maze.parts) p.mesh.visible = Math.hypot(p.at.x - me.x, p.at.z - me.z) < p.r + 40;
        LIGHT.uBend.value = lerp(LIGHT.uBend.value, calm ? 0 : mood.bend, ease);
        sound.step(true, mood === LOOK[5] || mood === LOOK[8] || mood === LOOK[11]);
        sound.whisper(mood === LOOK[11]);
        // The lamps in Johnson City dip now and then, as if someone is thinking about you
        if (mood === LOOK[11] && !calm) maze.hemi.intensity *= 1 - 0.35 * Math.max(0, Math.sin(clock * 5) * Math.sin(clock * 0.9)) * dt * 20;
        camera.position.set(me.x, 1.65 + Math.sin(me.bob * 2) * 0.035, me.z);
        camera.rotation.set(me.pitch, me.yaw, 0);
    }
    let first = true, beamStrength = 1;
    const tint = new T.Color();

    function step(dt) {
        clock += dt;
        since += dt;
        LIGHT.uTime.value = clock;
        narrate(dt);
        if (battle) battle.step(dt);
        fade = fadeTo > fade ? Math.min(fadeTo, fade + dt * fadeSpeed) : Math.max(fadeTo, fade - dt * fadeSpeed);
        fadeEl.style.opacity = fade;
        if (phase === 'river' || phase === 'step') {
            vista.step(clock);
            me.yaw = clamp(me.yaw, -0.9, 0.7);
            me.pitch = clamp(me.pitch, -0.25, 0.35);
            const go = phase === 'step' ? since : 0;
            camera.position.copy(vista.eye);
            camera.position.y += Math.sin(clock * 0.8) * 0.03 - smooth(1, 2, go) * 1.4;
            camera.position.z -= smooth(0, 1.8, go) * 3.4;
            camera.rotation.set(me.pitch - 0.1 - smooth(0.7, 2, go) * 0.8, me.yaw - 0.12, 0);
            if (ready && phase === 'river' && since > 5) $('.hc-go').hidden = false;
            // Build the maze quietly while the river is on screen
            if (ready && !maze && since > 1.5 && phase === 'river') { mazeScene = new T.Scene(); maze = buildMaze(mazeScene, base, big); warmUp(); }
            if (phase === 'step' && since > 2.1) beginFall();
        } else if (phase === 'fall') {
            fall.step(clock, dt);
            camera.position.set(Math.sin(clock * 0.7) * 0.8, 0, Math.cos(clock * 0.6) * 0.8);
            camera.rotation.set(-Math.PI / 2 + Math.sin(clock * 0.5) * 0.12, 0, calm ? 0 : clock * 0.25);
            if (since > 5.2) fadeTo = 1;
            if (since > 6.2 && fade >= 1) { if (!maze) { mazeScene = new T.Scene(); maze = buildMaze(mazeScene, base, big); } beginMaze(); }
        } else if (phase === 'maze') mazeStep(dt);
    }
    // Get the maze's materials ready while you look at the river, so it does not stutter later
    function warmUp() {
        renderer.setRenderTarget(finish.level ? finish.target : null);
        renderer.compile(mazeScene, camera);
        renderer.setRenderTarget(null);
    }
    function draw() {
        if (phase === 'end' && fade >= 1) return;
        const inMaze = phase === 'maze' || phase === 'end', river = !inMaze && phase !== 'fall';
        if (river) { LIGHT.hcSunDir.value.set(-0.32, 0.17, -1).normalize(); LIGHT.hcSunColor.value.set('#ffb060').multiplyScalar(1.5); }
        else if (inMaze) LIGHT.hcSunDir.value.copy(SUN).normalize();
        finish.draw(phase === 'fall' ? fallScene : inMaze ? mazeScene : vistaScene, camera, inMaze ? 'maze' : river ? 'sky' : 'plain', inMaze ? beamStrength : 0.5);
    }

    const api = {
        manual: false, step, draw, info: renderer.info, finish,
        get phase() { return phase; }, get maze() { return maze; }, me, setFollow, get battle() { return battle; },
        arrive() { ready = true; since = 0; sound.river(0.5); say('vista'); }
    };
    let before = 0, slow = 0;
    function frame(now) {
        raf(frame);
        const dt = clamp((now - before) / 1000, 0, 0.05), real = now - before;
        before = now;
        if (api.manual || document.hidden) return;
        // If the phone is struggling, draw a little softer
        slow = real > 30 && real < 400 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 45) {
            if (sharp > 1) { sharp = Math.max(1, sharp * 0.8); renderer.setPixelRatio(sharp); size(); }
            else if (finish.level) { finish.level = 0; size(); } // still struggling: skip the shafts and glow
            else if (sharp > 0.7) { sharp *= 0.85; renderer.setPixelRatio(sharp); size(); }
            slow = 0;
        }
        step(dt);
        draw();
    }
    raf(frame);
    document.addEventListener('visibilitychange', () => { if (document.hidden) voice.pause(); else if (line && line.live) voice.play().catch(() => {}); });
    window.hillCountry = api; // handy in the browser console
    return api;
}
