// The side characters: hybrids of animal, insect, angel and furniture, each wearing a
// drawn human face from faces/<id>.svg. The angels follow Ezekiel and Isaiah.
// If you add photos/<id>.jpg, it hangs in a small frame on the wall behind them.
import * as T from './three.min.js';

const TAU = Math.PI * 2;
const FLESH = '#c98a74', RAW = '#8e3a36', BONE = '#efe4cc', DARK = '#1a1215';
const NO_FACE = ['gossip', 'revival', 'dogs'];
const MOUTH = 0.18; // how far up the face drawing the mouth sits

export function makeCreature(p, { Kit, GEO, sway, beagle, HAT, base, FLESHY }) {
    const it = new T.Group(), moves = [];
    // Set by the game: talking (0 or 1), hurt (fades from 1), calm (1 once you have won)
    const mood = it.mood = { talking: 0, hurt: 0, calm: 0 };
    const tone = (toward, much) => '#' + new T.Color(p.color).lerp(new T.Color(toward), much).getHexString();
    const coat = p.color, deep = tone('#000000', 0.5);
    const kit = () => new Kit(true, false, FLESHY);
    const part = (k, x = 0, y = 0, z = 0, parent = it) => { const g = k.build(parent); g.position.set(x, y, z); return g; };
    const eye = (k, x, y, z, s = 0.16, iris = '#1a1512') => k.add('ball', '#fffdf5', x, y, z, s, s * 1.15, s * 0.7).add('ball', iris, x, y, z + s * 0.27, s * 0.5, s * 0.58, s * 0.3);

    // ---- Faces ----
    const canvas = Object.assign(document.createElement('canvas'), { width: 500, height: 488 });
    const skin = new T.CanvasTexture(canvas);
    skin.colorSpace = T.SRGBColorSpace;
    skin.anisotropy = 4;
    const faceMaterial = sway(new T.MeshLambertMaterial({ map: skin, emissive: '#ffffff', emissiveMap: skin, emissiveIntensity: 0.2, alphaTest: 0.5, side: T.DoubleSide }));

    // A piece of the face, curved like a mask. u and v run 0 to 1 across the drawing
    function patch(u0, u1, v0, v1, bulge = 0.24) {
        const n = 10, pos = [], uv = [], index = [];
        for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
            const u = u0 + (u1 - u0) * i / n, v = v0 + (v1 - v0) * j / n, x = u - 0.5, y = v - 0.5;
            pos.push(x, y, bulge * Math.cos(x * 2.6) * Math.cos(y * 1.7));
            uv.push(u, v);
            if (i < n && j < n) { const a = j * (n + 1) + i; index.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        g.setIndex(index);
        g.computeVertexNormals();
        return new T.Mesh(g, faceMaterial);
    }
    const holder = (x, y, z, s, parent) => { const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); (parent || it).add(g); return g; };
    const whole = (x, y, z, s, parent) => { const g = holder(x, y, z, s, parent); g.add(patch(0, 1, 0, 1)); return g; };

    // The jaw drops much further than it should
    function jawed(x, y, z, s, { reach = 0.34, idle = 0.12, inside, parent } = {}) {
        const g = holder(x, y, z, s, parent), low = new T.Group(), seam = MOUTH - 0.5;
        g.add(patch(0, 1, MOUTH, 1));
        low.add(patch(0, 1, 0, MOUTH));
        g.add(low);
        const throat = part(kit().add('ball', '#3a0d10', 0, 0, 0, 0.34, 1, 0.2), 0, seam, 0.04, g);
        const teeth = (k, up) => { for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.045; k.add('cone', BONE, a, 0, 0.17 - Math.abs(i - 3) * 0.01, 0.04, 0.085 + (i % 2) * 0.03, 0.04, up ? 0 : Math.PI); } return k; };
        part(teeth(kit(), false), 0, seam - 0.03, 0, g);
        part(teeth(kit(), true), 0, seam + 0.03, 0, low);
        const within = inside ? inside(g, seam) : null;
        moves.push(t => {
            const slow = Math.max(0, Math.sin(t * 0.9)) ** 6 * idle, chat = mood.talking * Math.abs(Math.sin(t * 8.3) * Math.sin(t * 3.1)) * reach * 0.55;
            const open = Math.max(0.004, (Math.max(slow, chat) + mood.hurt * reach) * (1 - mood.calm * 0.8));
            low.position.y = -open;
            low.rotation.x = open * 0.5;
            throat.scale.y = open * 1.25;
            throat.position.y = seam - open / 2;
            if (within) within(t, open, seam);
        });
        return g;
    }
    // Horizontal slices that do not quite agree with each other
    function sliced(x, y, z, s, count, drift, parent) {
        const g = holder(x, y, z, s, parent);
        for (let i = 0; i < count; i++) {
            const m = patch(0, 1, i / count, (i + 1) / count);
            g.add(m);
            moves.push(t => { m.position.x = Math.sin(t * 0.9 + i * 1.9) * drift * (1 + mood.hurt * 3) * (1 - mood.calm); m.position.z = Math.sin(t * 0.7 + i) * drift * 0.6; });
        }
        return g;
    }
    // A grid of tiles, coming apart
    function tiled(x, y, z, s, n, drift, parent) {
        const g = holder(x, y, z, s, parent);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
            const m = patch(i / n, (i + 1) / n, j / n, (j + 1) / n);
            g.add(m);
            const a = i * 2.3 + j * 4.1;
            moves.push(t => { const d = drift * (0.5 + 0.5 * Math.sin(t * 0.8 + a) + mood.hurt * 2) * (1 - mood.calm); m.position.set((i - (n - 1) / 2) * d, (j - (n - 1) / 2) * d, Math.sin(t * 1.3 + a) * d * 1.5); });
        }
        return g;
    }

    // ---- Anatomy ----
    // An arm or leg that ends in a human hand. Points along +y before it is turned
    function limb(x, y, z, rx, rz, len, color = FLESH, { parent, speed = 1.3, swing = 0.12, thick = 0.13, hold } = {}) {
        const k = kit().add('cyl', color, 0, len * 0.27, 0, thick, len * 0.56, thick).add('ball', color, 0, len * 0.55, 0, thick * 1.35).add('cyl', color, 0, len * 0.75, 0.02, thick * 0.8, len * 0.42, thick * 0.8, 0.1)
            .add('ball', FLESH, 0, len, 0.04, thick * 1.5, thick * 1.7, thick * 0.9);
        for (let i = 0; i < 4; i++) k.add('cyl', FLESH, (i - 1.5) * thick * 0.42, len + thick * 1.6, 0.04, thick * 0.3, thick * 2.1, thick * 0.3, 0.12, 0, -(i - 1.5) * 0.14);
        k.add('cyl', FLESH, thick * 0.95, len + thick * 0.35, 0.05, thick * 0.32, thick * 1.5, thick * 0.32, 0, 0, -0.9);
        if (hold) hold(k, len + thick * 1.6);
        const g = part(k, x, y, z, parent), a = x * 5 + y * 3;
        g.rotation.set(rx, 0, rz);
        moves.push(t => { g.rotation.x = rx + Math.sin(t * speed + a) * swing * (1 + mood.hurt * 2); g.rotation.z = rz + Math.cos(t * speed * 0.8 + a) * swing * 0.6; });
        return g;
    }
    // A string of flesh with a mind of its own
    function tendril(x, y, z, rx, rz, len, color = RAW, tip) {
        const k = kit(), n = 7;
        for (let i = 0; i < n; i++) k.add('ball', i % 2 ? color : FLESH, Math.sin(i * 0.9) * 0.05, len * i / n, Math.cos(i * 0.9) * 0.05, 0.16 * (1 - i / n * 0.65), len / n * 1.5, 0.16 * (1 - i / n * 0.65));
        if (tip) eye(k, 0, len, 0.05, 0.14, tip);
        const g = part(k, x, y, z);
        moves.push(t => { g.rotation.set(rx + Math.sin(t * 1.1 + x * 7) * 0.18, 0, rz + Math.cos(t * 1.4 + z * 5 + x) * 0.2); });
    }
    // Growths, some of them looking at you
    function lumps(k, count, x, y, z, w, h, d, color = FLESH, iris) {
        for (let i = 0; i < count; i++) {
            const a = i * 2.4, v = (i + 0.5) / count * 2 - 1, r = Math.sqrt(1 - v * v), lx = x + Math.cos(a) * r * w, ly = y + v * h, lz = z + Math.abs(Math.sin(a)) * r * d, s = 0.14 + (i * 7 % 5) * 0.04;
            k.add('ball', i % 3 ? color : RAW, lx, ly, lz, s * 1.4);
            if (iris && i % 2) eye(k, lx, ly, lz + s * 0.5, s, iris);
        }
        return k;
    }
    const ribs = (k, y, z, w, count = 5) => { for (let i = 0; i < count; i++) for (const s of [-1, 1]) k.add('cyl', BONE, s * w * 0.27, y + i * 0.2, z + 0.02, 0.085, w * 0.5, 0.085, 0.25, 0, s * 1.15).add('ball', BONE, s * w * 0.48, y - 0.1 + i * 0.2, z - 0.04, 0.12); return k; };
    const fly = (color, w, h, y, z, tilt, speed, swing, see = 0.6, on) => {
        for (const side of [-1, 1]) {
            const hinge = holder(side * 0.12, y, z, 1), arm = new T.Group();
            arm.rotation.z = side * tilt;
            const m = new T.Mesh(GEO.ball, sway(new T.MeshLambertMaterial({ color, transparent: see < 1, opacity: see, side: T.DoubleSide, emissive: color, emissiveIntensity: 0.22 })));
            m.scale.set(w, h, 0.04);
            m.position.x = side * w * 0.48;
            arm.add(m);
            hinge.add(arm);
            if (on) on(arm, side);
            moves.push(t => { hinge.rotation.y = side * (0.2 + Math.sin(t * speed) * swing); });
        }
    };
    // Overlapping feathers, fanned from the shoulder. Angels have eyes in theirs
    function plumes(color, len, y, z, from, to, { count = 7, speed = 1.3, swing = 0.12, eyes = 0, fingers = false } = {}) {
        for (const side of [-1, 1]) {
            const k = kit();
            for (let i = 0; i < count; i++) {
                const a = from + (to - from) * i / (count - 1), l = len * (0.72 + 0.28 * Math.sin(Math.PI * i / (count - 1)));
                k.add('ball', i % 2 ? color : tone('#ffffff', 0.72), side * Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5, -i * 0.02, l, 0.3, 0.06, 0, 0, side * a);
                if (fingers) k.add('cyl', FLESH, side * Math.cos(a) * l * 1.05, Math.sin(a) * l * 1.05, 0, 0.09, 0.34, 0.09, 0, 0, side * (a - Math.PI / 2)).add('ball', '#f3dcd0', side * Math.cos(a) * l * 1.19, Math.sin(a) * l * 1.19, 0.03, 0.07, 0.09, 0.05);
                if (i < eyes) eye(k, side * Math.cos(a) * l * 0.74, Math.sin(a) * l * 0.74, 0.03 - i * 0.02, 0.15, '#2b6a8a');
            }
            const wing = part(k, side * 0.15, y, z);
            moves.push(t => { wing.rotation.z = side * Math.sin(t * speed) * swing; });
        }
    }
    const halo = (y, z, size) => { const ring = part(new Kit(true, true).add('ring', '#ffe9a0', 0, 0, 0, size), 0, y, z); moves.push(t => { ring.rotation.set(1.25 + Math.sin(t) * 0.1, 0, t * 0.4); }); };
    const feelers = (k, y, z, color, spread, tall) => { for (const x of [-1, 1]) k.add('cyl', color, x * spread * 0.7, y + tall / 2, z, 0.04, tall, 0.04, 0.25, 0, -x * 0.45).add('ball', color, x * spread * 1.15, y + tall, z + 0.08, 0.1); };

    const KINDS = {
        longhorn() { // Sam Ealy: a steer with a bar where his ribs should be
            const k = kit();
            k.add('ball', coat, 0, 1.45, -0.25, 1.45, 1.7, 1).add('ball', '#3a0d10', 0, 1.4, 0.02, 0.95, 1.15, 0.7).add('cyl', coat, 0, 2.2, 0, 0.6, 0.6, 0.6);
            ribs(k, 0.95, 0.42, 1.15);
            for (const x of [-0.45, 0.45]) k.add('cyl', '#6a4426', x, 0.4, -0.2, 0.26, 0.85, 0.26).add('cone', '#2a1c14', x, 0.1, -0.12, 0.34, 0.24, 0.4);
            part(k);
            const drink = new Kit(true, true);
            for (const [x, y] of [[-0.24, 1.1], [0.02, 1.35], [0.26, 1.1]]) drink.add('cyl', '#e0912e', x, y, 0.24, 0.17, 0.42, 0.17).add('cyl', '#e0912e', x, y + 0.28, 0.24, 0.07, 0.2, 0.07);
            const bar = part(drink);
            moves.push(t => { bar.position.y = Math.sin(t * 1.7) * 0.05; });
            for (const x of [-1, 1]) { // the horns keep going, and then they are arms
                part(kit().add('cone', BONE, x * 0.72, 2.95, 0, 0.26, 0.8, 0.26, 0, 0, -x * 1.35).add('ball', BONE, x * 1.02, 3.02, 0, 0.17));
                limb(x * 1.02, 3.02, 0, 0, -x * 0.25, 0.7, BONE, { thick: 0.12 });
                limb(x * 0.6, 1.9, 0.1, 0.9, -x * 1.5, 0.8, coat);
            }
            jawed(0, 2.72, 0.2, 1.15);
        },
        mockingbird() { // Rebekah: there is another one of her in there, correcting it
            const k = kit();
            k.add('ball', '#8d949c', 0, 1.35, -0.15, 1.35, 1.8, 1.1).add('ball', '#e9ebea', 0, 1.25, 0.16, 0.95, 1.4, 0.7).add('box', '#6b727a', 0, 0.85, -0.85, 0.3, 0.08, 1.1, 0.6).add('cyl', '#8d949c', 0, 2.2, 0, 0.5, 0.5, 0.5);
            lumps(k, 7, 0, 1.4, 0.2, 0.55, 0.7, 0.35, '#c9b8b0', '#4a5a6a');
            part(k);
            for (const x of [-0.28, 0.28]) limb(x, 0.62, 0, Math.PI, x * 0.2, 0.42, '#c79a4a', { swing: 0.03, thick: 0.1 });
            plumes('#6b727a', 1.05, 1.95, -0.25, -0.9, 0.5, { count: 6, speed: 2, swing: 0.2, fingers: true });
            jawed(0, 2.65, 0.15, 1.2, { reach: 0.42, idle: 0.3, inside: (g, seam) => {
                const small = whole(0, seam, 0.16, 0.3, g);
                return (t, open) => { small.position.set(0, seam - open * 0.45, 0.12 + open * 0.5); small.scale.setScalar(Math.max(0.01, open * 1.05)); };
            } });
        },
        crows() { // the neighbors: one body, three opinions
            const k = kit();
            k.add('ball', '#17141c', 0, 0.95, -0.1, 2.1, 1.5, 1.1);
            lumps(k, 13, 0, 0.95, 0.2, 0.9, 0.6, 0.4, '#2a2430', '#8e2430');
            part(k);
            for (const x of [-0.8, -0.3, 0.3, 0.8]) limb(x, 0.45, 0.1, Math.PI - 0.15, x * 0.25, 0.3, '#5b4a32', { swing: 0.05, thick: 0.09 });
            const heads = [[-0.72, 1.85, 0.05, 0.95], [0, 2.4, 0, 1.2], [0.72, 1.85, 0.05, 0.95]].map(([x, y, z, s], i) => {
                part(kit().add('cyl', '#17141c', x * 0.75, y - 0.45, z - 0.1, 0.32, 0.9, 0.32, 0, 0, -x * 0.3));
                const h = kit().add('ball', '#1f1b26', 0, 0, 0, 0.62);
                eye(h, -0.16, 0.1, 0.22, 0.15, '#8e2430'); eye(h, 0.16, 0.1, 0.22, 0.15, '#8e2430'); eye(h, 0, 0.23, 0.2, 0.1, '#8e2430');
                if (i === 1) h.add('cyl', '#0f0d13', 0, 0.28, 0, 0.78, 0.04, 0.78).add('cyl', '#0f0d13', 0, 0.46, 0, 0.46, 0.36, 0.46);
                else h.add('ball', i ? '#8b7f9c' : '#c9bfae', 0, 0.12, -0.12, 0.72, 0.68, 0.58);
                const head = part(h, x, y, z);
                head.scale.setScalar(s);
                const beak = up => { const b = kit().add('cone', '#4a4036', 0, 0, 0.26, 0.24, 0.52, 0.13, Math.PI / 2); for (let n = 0; n < 5; n++) b.add('cone', BONE, (n % 2 ? 1 : -1) * 0.05, up ? -0.06 : 0.06, 0.1 + n * 0.07, 0.04, 0.09, 0.04, up ? Math.PI : 0); return part(b, 0, -0.04, 0.24, head); };
                const top = beak(true), low = beak(false);
                moves.push(t => { const open = (0.1 + mood.talking * Math.abs(Math.sin(t * 7 + i)) * 0.4 + mood.hurt * 0.6) * (1 - mood.calm); top.rotation.x = -open * 0.6; low.rotation.x = open; });
                return head;
            });
            moves.push(t => { const c = t % 5, tut = c > 3 ? Math.sin((c - 3) * 9) * 0.45 : 0; heads.forEach(h => h.rotation.set(0.1, tut, Math.sin(t * 0.7) * 0.15)); });
        },
        jackrabbit() { // Lyndon as a boy: mostly ears, in need of more shoes
            const k = kit();
            k.add('ball', '#b79a72', 0, 1.15, -0.1, 1.05, 1.4, 0.9).add('ball', '#eadfc8', 0, 1.1, 0.14, 0.75, 1.1, 0.65).add('cyl', '#b79a72', 0, 1.85, 0, 0.4, 0.4, 0.4);
            for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * 0.42, z = i < 3 ? 0.25 : -0.4; k.add('cyl', '#b79a72', x, 0.4, z, 0.14, 0.7, 0.14).add('ball', '#4a2818', x, 0.09, z + 0.12, 0.24, 0.18, 0.46); }
            part(k);
            for (const x of [-1, 1]) {
                limb(x * 0.45, 1.5, 0.15, 0.7, -x * 1.7, 0.6, '#b79a72', { thick: 0.1 });
                for (let i = 0; i < 3; i++) {
                    const ear = part(kit().add('ball', '#c4a67c', 0, 0.55, 0, 0.27, 1.2 - i * 0.14, 0.12).add('ball', '#e5b9a2', 0, 0.55, 0.05, 0.15, 0.95 - i * 0.14, 0.07), x * (0.16 + i * 0.16), 2.72 - i * 0.12, -0.05);
                    moves.push(t => { ear.rotation.z = -x * (0.1 + i * 0.42 + Math.max(0, Math.sin(t * 1.7 + i * 1.3 + x)) * 0.22); });
                }
            }
            whole(0, 2.35, 0.1, 1.05);
        },
        cherub() { // Ezekiel 1 and 10: four faces, four wings, and human hands under the wings
            const k = kit(), y = 2.55;
            k.add('cone', '#d9b25a', 0, 1.2, 0, 1.3, 2.4, 1.0).add('ball', '#f2dfae', 0, 1.75, 0, 0.8, 0.8, 0.6);
            lumps(k, 14, 0, 1.2, 0.05, 0.42, 0.85, 0.42, '#e8c878', '#2b6a8a');
            part(k);
            const h = kit(), at = (i, f) => { h.place(0, 0, 0, i * Math.PI / 2); f(); };
            h.add('ball', '#c79a4a', 0, 0, 0, 0.66, 0.7, 0.66);
            at(0, () => { h.add('ball', '#d8a878', 0, 0, 0.24, 0.52, 0.62, 0.36).add('ball', '#c08d60', 0, -0.03, 0.44, 0.09, 0.14, 0.1); eye(h, -0.12, 0.07, 0.38, 0.12); eye(h, 0.12, 0.07, 0.38, 0.12); });
            at(1, () => { h.add('ball', '#9a5f26', 0, 0, 0.14, 0.86, 0.9, 0.3).add('ball', '#dca452', 0, -0.02, 0.28, 0.52, 0.54, 0.36).add('ball', '#f3dcae', 0, -0.13, 0.46, 0.28, 0.2, 0.18).add('ball', '#2a1a12', 0, -0.06, 0.55, 0.1); eye(h, -0.13, 0.08, 0.42, 0.11); eye(h, 0.13, 0.08, 0.42, 0.11); });
            at(2, () => { h.add('ball', '#8a4a30', 0, 0, 0.26, 0.5, 0.58, 0.4).add('ball', '#e2c3a8', 0, -0.16, 0.46, 0.34, 0.26, 0.24).add('cone', BONE, -0.32, 0.3, 0.2, 0.13, 0.5, 0.13, 0, 0, 0.6).add('cone', BONE, 0.32, 0.3, 0.2, 0.13, 0.5, 0.13, 0, 0, -0.6); eye(h, -0.14, 0.09, 0.4, 0.11); eye(h, 0.14, 0.09, 0.4, 0.11); });
            at(3, () => { h.add('ball', '#f4f0e4', 0, 0, 0.24, 0.52, 0.58, 0.4).add('cone', '#e0a32e', 0, -0.06, 0.52, 0.18, 0.36, 0.16, Math.PI / 2 + 0.35); eye(h, -0.14, 0.09, 0.4, 0.11, '#a8761a'); eye(h, 0.14, 0.09, 0.4, 0.11, '#a8761a'); });
            const head = part(h, 0, y, 0);
            moves.push(t => { const n = Math.floor(t / 3), f = Math.min(1, (t / 3 - n) * 4); head.rotation.y = -(n + f * f * (3 - 2 * f)) * Math.PI / 2; });
            plumes('#e8cf94', 1.45, 2.1, -0.3, 0.25, 1.25, { eyes: 7 });
            plumes('#e8cf94', 1.15, 1.6, -0.25, -1.3, -0.35, { speed: 1.1, eyes: 7 });
            for (const x of [-1, 1]) { limb(x * 0.4, 1.75, 0.1, 0.9, x * 1.3, 0.75, '#d8a878'); limb(x * 0.35, 1.35, 0.15, 1.5, x * 0.9, 0.65, '#d8a878'); }
            const drops = Array.from({ length: 8 }, (_, i) => part(kit().add('ball', '#7fc4d8', 0, 0, 0, 0.09, 0.15, 0.09), Math.cos(i * 0.8) * 0.8, 0, 0.35));
            moves.push(t => drops.forEach((d, i) => { d.position.y = 2 - ((t * 0.9 + i * 0.37) % 2); }));
            halo(3.25, 0, 1);
        },
        ladybug() { // Lady Bird, 1934: her shell keeps opening, and it is watching you
            const k = kit();
            k.add('ball', '#1a1512', 0, 1.35, -0.1, 1.3, 1.8, 0.9).add('cyl', '#1a1512', 0, 2.2, 0, 0.45, 0.4, 0.45);
            lumps(k, 12, 0, 1.35, 0.12, 0.42, 0.65, 0.34, RAW, '#c8443a');
            for (const x of [-0.25, 0.25]) k.add('cyl', '#1a1512', x, 0.25, 0, 0.12, 0.5, 0.12);
            part(k);
            for (const x of [-1, 1]) {
                const s = kit().add('ball', '#c22f26', x * 0.44, 0, 0.1, 0.95, 1.95, 0.7);
                for (const [a, b] of [[0.3, 0.45], [0.62, 0.05], [0.32, -0.5]]) s.add('ball', '#1a1512', x * a, b, 0.42 - a * 0.22, 0.3, 0.32, 0.12);
                const shell = part(s, 0, 1.35, 0.05);
                moves.push(t => { const open = (Math.max(0, Math.sin(t * 0.8)) * 0.35 + mood.hurt * 0.5) * (1 - mood.calm); shell.position.x = x * open; shell.rotation.y = x * open * 1.6; });
                for (const y of [0.7, 1.2, 1.7]) limb(x * 0.6, y, 0, 0.5, -x * 1.35, 0.62, '#2a2320', { thick: 0.085, speed: 2.2 });
            }
            const h = kit(); feelers(h, 3.05, -0.05, '#1a1512', 0.4, 0.5); part(h);
            whole(0, 2.68, 0.15, 1.1);
        },
        heron() { // FDR: a wading bird built around a radio, on the air
            const k = kit();
            for (const x of [-0.25, 0.25]) k.add('cyl', '#c79a4a', x, 0.5, 0, 0.08, 1, 0.08).add('ball', '#c79a4a', x, 0.55, 0, 0.15).add('ball', '#c79a4a', x, 0.05, 0.12, 0.3, 0.08, 0.5);
            k.add('ball', '#7d909e', 0, 1.35, -0.35, 1.35, 1.1, 1.2).add('box', '#6b3f22', 0, 1.35, 0.15, 1.05, 0.95, 0.6).add('ball', '#6b3f22', 0, 1.8, 0.15, 1.05, 0.5, 0.6).add('box', '#e8cf94', 0, 1.42, 0.46, 0.75, 0.4, 0.03);
            for (let i = 0; i < 6; i++) k.add('box', '#3a2114', -0.3 + i * 0.12, 1.42, 0.48, 0.03, 0.4, 0.03);
            k.add('cyl', '#c9a24a', -0.25, 1.07, 0.46, 0.16, 0.08, 0.16, Math.PI / 2).add('cyl', '#c9a24a', 0.25, 1.07, 0.46, 0.16, 0.08, 0.16, Math.PI / 2);
            part(k);
            const neck = Array.from({ length: 6 }, (_, i) => part(kit().add('ball', i % 2 ? BONE : '#b0c0ca', 0, 0, 0, 0.3 - i * 0.015, 0.24, 0.3 - i * 0.015).add('box', BONE, 0, 0, -0.16, 0.05, 0.06, 0.2)));
            const head = jawed(0, 3, 0.2, 1.05);
            moves.push(t => {
                const sway2 = Math.sin(t * 0.7) * 0.25;
                neck.forEach((n, i) => { const f = i / 5; n.position.set(sway2 * f * f + Math.sin(f * 3 + t) * 0.05, 2 + f * 0.7, 0.05 + Math.sin(f * Math.PI) * -0.18); });
                head.position.x = sway2;
                head.rotation.z = -sway2 * 0.4;
            });
            plumes('#8a9fae', 1.15, 1.85, -0.35, -0.9, 0.3, { count: 6, fingers: true });
            const fish = part(kit().add('ball', '#8fb8b0', 0, 0, 0, 0.5, 0.24, 0.16).add('cone', '#8fb8b0', -0.3, 0, 0, 0.24, 0.24, 0.06, 0, 0, -Math.PI / 2).add('ball', '#fff', 0.15, 0.04, 0.07, 0.07).add('cyl', FLESH, -0.05, -0.2, 0, 0.05, 0.26, 0.05).add('cyl', FLESH, 0.1, -0.2, 0, 0.05, 0.26, 0.05).add('ball', FLESH, -0.02, -0.33, 0.03, 0.12, 0.06, 0.07).add('ball', FLESH, 0.13, -0.33, 0.03, 0.12, 0.06, 0.07), 0, 0.36, 0.7);
            moves.push(t => { fish.position.x = Math.sin(t * 0.8) * 0.85; fish.rotation.y = Math.cos(t * 0.8) > 0 ? 0 : Math.PI; fish.rotation.z = Math.sin(t * 13) * 0.12; });
        },
        mirror() { // Alice Glass: tall, elegant, and in several pieces
            const k = kit();
            k.add('cone', '#a9d0c8', 0, 0.85, 0, 1.25, 1.75, 0.9).add('ball', '#c4e2da', 0, 1.65, 0, 0.62, 0.95, 0.45).add('cyl', '#f3d3b8', 0, 2.2, 0, 0.17, 0.45, 0.17);
            for (let i = 0; i < 9; i++) { const a = i * 0.7; k.add('cone', '#dff4ee', Math.cos(a) * 0.45, 0.3 + (i % 4) * 0.42, Math.sin(a) * 0.35 + 0.1, 0.12, 0.6, 0.05, 0.3 * Math.sin(a), a, Math.cos(a) * -1.1); }
            part(k);
            for (const x of [-1, 1]) { limb(x * 0.3, 1.95, 0.05, 0.35, -x * 2.2, 1.05, '#f3d3b8', { thick: 0.085 }); limb(x * 0.28, 1.6, 0.1, 0.9, -x * 1.1, 1.0, '#cfe9e2', { thick: 0.07 }); }
            tiled(0, 2.72, 0.12, 1.12, 3, 0.035);
            for (let i = 0; i < 7; i++) { // shards, each with a different part of her
                const g = holder(0, 0, 0, 0.95), u = 0.18 + (i * 0.37 % 0.45), v = 0.12 + (i * 0.53 % 0.5);
                g.add(patch(u, u + 0.3, v, v + 0.3, 0));
                const m = g.children[0];
                m.geometry.center();
                g.add(new T.Mesh(GEO.box, sway(new T.MeshLambertMaterial({ color: '#cfeee6', emissive: '#4a7a70' }))));
                g.children[1].scale.set(0.34, 0.34, 0.02); g.children[1].position.z = -0.03;
                moves.push(t => { const a = t * 0.35 + i / 7 * TAU, wide = 1.05 + mood.hurt * 0.5; g.position.set(Math.cos(a) * wide, 1.75 + Math.sin(t * 0.7 + i * 2) * 0.9, Math.sin(a) * 0.65); g.rotation.set(Math.sin(t * 0.6 + i) * 0.4, Math.sin(a) * 0.5, Math.PI / 4 + i); });
            }
        },
        horse() { // Coke: horse and rider, but they settled it
            const k = kit();
            k.add('ball', '#7a4a2a', 0, 1.1, -0.55, 1.05, 1.0, 1.6).add('ball', '#7a4a2a', 0, 1.35, 0.05, 0.95, 1.15, 0.8).add('cyl', '#7a4a2a', 0, 2.05, 0.05, 0.5, 0.9, 0.5);
            for (let i = 0; i < 6; i++) k.add('ball', '#2a1a12', 0, 2.5 - i * 0.2, -0.26 - i * 0.05, 0.2, 0.34, 0.24);
            k.add('ball', '#8a5a38', 0, 1.35, 0.55, 0.4, 0.42, 0.75, 0.25).add('ball', '#2a1a12', -0.09, 1.3, 0.92, 0.07).add('ball', '#2a1a12', 0.09, 1.3, 0.92, 0.07).add('box', BONE, 0, 1.16, 0.85, 0.24, 0.07, 0.1);
            eye(k, -0.2, 1.52, 0.5, 0.14); eye(k, 0.2, 1.52, 0.5, 0.14);
            k.place(0, 3.28, 0.02, 0, 0.72); HAT(k); k.place();
            part(k);
            [[-0.45, 0.35], [0.45, 0.35], [-0.5, -0.35], [0.5, -0.35], [-0.45, -1], [0.45, -1]].forEach(([x, z], i) => {
                const leg = part(kit().add('cyl', '#7a4a2a', 0, -0.35, 0, 0.17, 0.72, 0.17).add('cone', '#2a1c14', 0, -0.74, 0.03, 0.26, 0.2, 0.3), x, 0.82, z);
                moves.push(t => { leg.rotation.x = Math.max(0, Math.sin(t * 1.3 + i * 1.9)) * 0.35; });
            });
            for (const x of [-1, 1]) limb(x * 0.45, 1.75, 0.1, 0.9, -x * 1.5, 0.8, coat);
            jawed(0, 2.72, 0.2, 1.12, { reach: 0.24, idle: 0.05 });
        },
        spider() { // George Parr: a face for every precinct
            const k = kit();
            k.add('ball', '#26222a', 0, 1.35, -0.6, 1.7, 1.55, 1.5).add('ball', '#322c38', 0, 1.75, 0.15, 0.85, 0.85, 0.8);
            for (const x of [-0.16, 0.16]) k.add('cone', BONE, x, 1.0, 0.45, 0.13, 0.5, 0.13, Math.PI - 0.2);
            k.place(0, 2.68, 0.08, 0, 0.62); HAT(k, '#3a363e'); k.place();
            part(k);
            for (const [x, y, s] of [[-0.68, 1.85, 0.46], [0.68, 1.85, 0.46], [-0.78, 1.2, 0.42], [0.78, 1.2, 0.42], [-0.5, 0.72, 0.36], [0.5, 0.72, 0.36]]) { const f = whole(x, y, 0.1, s); moves.push(t => { f.rotation.z = Math.sin(t * 1.5 + x * 4 + y) * 0.25; }); }
            jawed(0, 2.12, 0.42, 1.05);
            for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
                const leg = part(kit().add('cyl', '#26222a', side * 0.42, 0.28, 0, 0.1, 1, 0.1, 0, 0, -side * 0.95).add('ball', FLESH, side * 0.85, 0.55, 0, 0.17).add('cyl', FLESH, side * 0.92, -0.35, 0, 0.09, 1.7, 0.09, 0, 0, side * 0.12).add('ball', '#f3dcd0', side * 0.82, -1.17, 0.03, 0.08, 0.14, 0.06), side * 0.3, 1.4, 0.2 - i * 0.28);
                leg.rotation.y = side * (i - 1.5) * 0.35;
                moves.push(t => { leg.rotation.z = Math.max(0, Math.sin(t * 2.2 + i * 1.7 + side)) * 0.16 * side; });
            }
            const web = [];
            for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU; web.push(0, 0, 0, Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0); for (const r of [0.4, 0.8, 1.2, 1.6]) web.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r, 0); }
            const lines = new T.BufferGeometry();
            lines.setAttribute('position', new T.Float32BufferAttribute(web, 3));
            const net = new T.LineSegments(lines, sway(new T.LineBasicMaterial({ color: '#f4ecd8', transparent: true, opacity: 0.75 })));
            net.position.set(0, 1.9, -1.1);
            it.add(net);
        },
        peacock() { // Helen Gahagan Douglas: the show goes on, and on
            const k = kit();
            k.add('cone', '#a8425e', 0, 0.95, 0, 1.35, 1.95, 1).add('ball', '#2f6f8a', 0, 1.65, 0.02, 0.8, 1.05, 0.6).add('cyl', '#2f6f8a', 0, 2.2, 0, 0.26, 0.5, 0.26);
            part(k);
            for (let i = 0; i < 9; i++) { // the tail is made of audience
                const a = Math.PI * (0.08 + 0.84 * i / 8), l = 1.5, f = kit().add('ball', '#2f8f7a', 0, l * 0.5, 0, 0.12, l, 0.05).add('ball', '#3fae8e', 0, l, 0, 0.46, 0.54, 0.07).add('ball', '#c9a24a', 0, l, 0.03, 0.34, 0.4, 0.06);
                eye(f, 0, l, 0.07, 0.24, '#2f4a9a');
                const g = part(f, 0, 1.55, -0.35);
                moves.push(t => { g.rotation.z = a - Math.PI / 2 + Math.sin(t * 0.9 + i) * 0.05; });
            }
            for (const x of [-1, 1]) limb(x * 0.35, 1.95, 0.1, 0.4, -x * 1.9, 0.95, '#e9bf9b', { thick: 0.09 });
            whole(0, 2.68, 0.1, 1.08);
            const mask = holder(0, 2.68, 0.16, 1.1), pale = kit().add('ball', '#fbf6ea', 0, 0, 0.12, 0.62, 0.8, 0.26).add('ball', DARK, -0.13, 0.1, 0.24, 0.17, 0.1, 0.06, 0, 0, 0.3).add('ball', DARK, 0.13, 0.1, 0.24, 0.17, 0.1, 0.06, 0, 0, -0.3).add('ball', '#b8243a', 0, -0.2, 0.22, 0.26, 0.1, 0.06);
            part(pale, 0, 0, 0, mask);
            moves.push(t => { const off = Math.max(mood.calm, Math.min(1, Math.max(0, Math.sin(t * 0.6) * 2.2 + 0.4) + mood.talking)); mask.position.set(off * 0.85, 2.68 - off * 0.45, 0.2 + off * 0.15); mask.rotation.set(0, off * 0.7, -off * 0.6); });
        },
        owl() { // Rayburn: he can see you leaving, too
            const k = kit();
            k.add('ball', coat, 0, 1.25, 0, 1.5, 2, 1.15).add('ball', '#d8c4a0', 0, 1.25, 0.24, 1.05, 1.6, 0.85).add('cyl', RAW, 0, 2.2, 0, 0.42, 0.35, 0.42);
            for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - r % 2; i++) k.add('cone', '#a88a60', (i - 2 + (r % 2) * 0.5) * 0.2, 0.75 + r * 0.3, 0.64 - Math.abs(i - 2) * 0.04, 0.16, 0.24, 0.05, Math.PI);
            for (const x of [-0.35, 0.35]) k.add('box', '#5b3b21', x, 0.12, 0.25, 0.36, 0.24, 0.6).add('cyl', '#5b3b21', x, 0.4, 0.1, 0.12, 0.5, 0.12);
            part(k);
            const head = new T.Group();
            head.position.y = 2.65;
            it.add(head);
            part(kit().add('ball', coat, 0, 0, 0, 0.95, 0.95, 0.7).add('cone', coat, -0.36, 0.52, 0, 0.24, 0.5, 0.18, 0, 0, 0.4).add('cone', coat, 0.36, 0.52, 0, 0.24, 0.5, 0.18, 0, 0, -0.4), 0, 0, 0, head);
            jawed(0, 0, 0.16, 1.05, { parent: head, reach: 0.26 });
            whole(0, 0, -0.16, 1.05, head).rotation.y = Math.PI;
            moves.push(t => { const c = (t % 7) / 7, f = Math.max(0, Math.min(1, (c - 0.7) / 0.25)); head.rotation.y = f * f * (3 - 2 * f) * TAU * (1 - mood.calm); head.rotation.z = Math.sin(t * 0.5) * 0.12; });
            plumes(deep, 1.1, 1.95, -0.1, -1.35, -0.5, { count: 6, speed: 0.9, swing: 0.08, fingers: true });
        },
        beetle() { // Russell: armor, and what the armor is for
            const k = kit();
            k.add('ball', '#2f3d38', 0, 1.3, -0.2, 1.65, 2.1, 1).add('ball', '#3f544c', 0, 2.1, -0.05, 1.25, 0.7, 0.9);
            for (let i = 0; i < 5; i++) k.add('ball', i % 2 ? RAW : FLESH, 0, 0.65 + i * 0.27, 0.12, 1.05 - Math.abs(i - 2) * 0.12, 0.34, 0.75);
            for (let i = 0; i < 5; i += 2) { k.add('ball', '#3a0d10', 0, 0.65 + i * 0.27, 0.46, 0.5, 0.12, 0.12); for (let n = 0; n < 6; n++) k.add('cone', BONE, (n - 2.5) * 0.075, 0.68 + i * 0.27, 0.52, 0.05, 0.09, 0.04, n % 2 ? Math.PI : 0); }
            for (const x of [-0.3, 0.3]) k.add('cyl', '#17201c', x, 0.22, 0, 0.14, 0.45, 0.14);
            part(k);
            const face = jawed(0, 2.6, 0.25, 1.1, { reach: 0.28 });
            for (const x of [-1, 1]) {
                const jaw = part(kit().add('cyl', '#5b2f22', x * 0.2, 0.32, 0.1, 0.15, 0.75, 0.15, 0.2, 0, -x * 0.55).add('cyl', '#5b2f22', x * 0.27, 0.86, 0.22, 0.11, 0.6, 0.11, 0.2, 0, x * 0.55).add('cone', '#5b2f22', x * 0.2, 0.6, 0.18, 0.1, 0.28, 0.1, 0, 0, x * 1.5), x * 0.3, 0.05, 0.05, face);
                moves.push(t => { jaw.rotation.z = -x * (Math.max(0, Math.sin(t * 1.1)) * 0.25 - mood.hurt * 0.3); });
                for (const y of [0.7, 1.2, 1.7]) limb(x * 0.75, y, 0.05, 0.6, -x * 1.3, 0.65, '#17201c', { thick: 0.1 });
            }
        },
        chameleon() { // Madeleine Duncan Brown: hard to get a clear look at
            const k = kit();
            k.add('ball', '#7a8a62', 0, 1.35, -0.2, 1.05, 1.75, 0.95).add('ball', '#a8b088', 0, 1.3, 0.05, 0.75, 1.45, 0.7).add('cyl', '#7a8a62', 0, 2.15, 0, 0.42, 0.45, 0.42);
            for (let i = 0; i < 7; i++) k.add('cone', '#c27a4a', 0, 2.1 - i * 0.25, -0.62 - Math.sin(i * 0.5) * 0.08, 0.12, 0.3, 0.16, -1.2);
            for (let i = 0; i < 16; i++) { const a = i * 0.55, r = 0.62 - i * 0.034; k.add('ball', i % 2 ? '#7a8a62' : '#94a078', 0.75 + Math.cos(a) * r, 0.72 + Math.sin(a) * r, -0.3, 0.24 - i * 0.009); }
            part(k);
            for (const x of [-1, 1]) {
                limb(x * 0.4, 1.8, 0.1, 1.0, -x * 1.0, 0.85, '#94a078'); limb(x * 0.35, 0.8, 0.05, Math.PI - 0.3, -x * 0.35, 0.55, '#94a078', { swing: 0.04 });
                const turret = part(kit().add('cone', '#94a078', 0, 0, 0.12, 0.36, 0.34, 0.36, Math.PI / 2).add('ball', '#fffdf5', 0, 0, 0.24, 0.2).add('ball', '#1a1512', 0, 0, 0.33, 0.09), x * 0.5, 2.95, 0.05);
                moves.push(t => { turret.rotation.set(Math.sin(t * (0.9 + x * 0.2)) * 0.6, x * 0.4 + Math.cos(t * (1.1 - x * 0.3)) * 0.8, 0); });
            }
            sliced(0, 2.62, 0.18, 1.08, 9, 0.07);
            const ghosts = [-1, 1].map(x => { const g = sliced(x * 0.55, 2.55, -0.25, 0.95, 6, 0.12); return { g, x }; });
            moves.push(t => ghosts.forEach(({ g, x }) => { g.position.x = x * (0.35 + 0.35 * Math.sin(t * 0.8)) * (1 - mood.calm); g.visible = Math.sin(t * 2.3 + x * 2) > -0.6 && mood.calm < 1; }));
            moves.push(t => { faceMaterial.color.setHSL((t * 0.04) % 1, 0.35 * (1 - mood.calm), 0.82); });
        },
        wheel() { // JFK. Ezekiel 1: a wheel in the middle of a wheel, the rims full of eyes
            const outer = kit().add('ring', '#c9a24a', 0, 0, 0, 2.5, 2.5, 3.2), spin = part(outer, 0, 1.95, 0);
            for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, f = whole(Math.cos(a) * 1.22, Math.sin(a) * 1.22, 0.05, 0.56, spin); moves.push(t => { f.rotation.z = -spin.rotation.z; }); }
            const k = kit().add('ring', '#e9d08a', 0, 0, 0, 1.75, 1.75, 2.6);
            for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; for (const back of [0, Math.PI]) eye(k.place(Math.cos(a) * 0.87, Math.sin(a) * 0.87, 0, back), 0, 0, 0.12, 0.2, '#2b5c8a'); }
            k.place();
            const inner = part(k, 0, 1.95, -0.05);
            moves.push(t => { spin.rotation.set(Math.sin(t * 0.4) * 0.12, Math.sin(t * 0.5) * 0.3, t * 0.3); inner.rotation.set(Math.PI / 2 + Math.sin(t * 0.6) * 0.5, t * 0.6, 0); });
            const light = part(new Kit(true, true).add('ball', '#fff0b8', 0, 0, 0, 0.6), 0, 1.95, 0);
            moves.push(t => { light.scale.setScalar(1 + Math.sin(t * 3) * 0.12); });
            whole(0, 1.95, 1.0, 0.8); // well in front of the turning wheels
            plumes('#dbe6ee', 1.2, 2.3, -0.5, 0.4, 1.3, { count: 5, eyes: 5 });
        },
        hornet() { // RFK: a hornet whose eyes are made of him
            const k = kit();
            for (let i = 0; i < 7; i++) { const w = 1.0 - Math.abs(i - 3.6) * 0.17; k.add('ball', i % 2 ? '#241c22' : '#e2b02e', 0, 0.6 + i * 0.23, -0.35 + i * 0.03, w, 0.38, w); }
            k.add('cone', BONE, 0, 0.3, -0.38, 0.13, 0.55, 0.13, Math.PI).add('ball', '#4a3a52', 0, 2.15, 0, 0.85, 0.75, 0.7).add('ball', '#e2b02e', 0, 2.7, 0, 0.7, 0.62, 0.55).add('cone', '#241c22', -0.12, 2.36, 0.3, 0.1, 0.3, 0.1, Math.PI - 0.2, 0, 0.3).add('cone', '#241c22', 0.12, 2.36, 0.3, 0.1, 0.3, 0.1, Math.PI - 0.2, 0, -0.3);
            feelers(k, 2.95, 0.05, '#241c22', 0.35, 0.5);
            for (const x of [-1, 1]) k.add('ball', '#3a2036', x * 0.46, 2.76, 0.08, 0.78, 0.92, 0.5);
            part(k);
            for (const x of [-1, 1]) {
                for (let i = 0; i < 7; i++) { const a = i / 6 * TAU, r = i === 6 ? 0 : 0.26, f = whole(x * 0.48 + Math.cos(a) * r, 2.76 + Math.sin(a) * r * 1.1, 0.29 - r * 0.25, 0.27); f.rotation.y = x * 0.2; }
                for (const y of [1.65, 1.95, 2.2]) limb(x * 0.42, y, 0.1, 0.8, -x * 1.1, 0.6, '#241c22', { thick: 0.08, speed: 3 });
            }
            fly('#d8e4ea', 1.4, 0.55, 2.3, -0.3, 0.5, 38, 0.25, 0.5);
        },
        seraph() { // Dr. King. Isaiah 6: six wings, burning, and not a creature to be fought
            part(new Kit(true, true).add('ball', '#fff3cc', 0, 2.55, -0.32, 1.3).add('cone', '#ffcf7a', 0, 1, -0.2, 0.95, 2.1, 0.55));
            plumes('#ffe6b0', 1.45, 2.45, -0.4, 0.45, 1.5, { count: 8, eyes: 8 });
            plumes('#ffd27e', 1.6, 1.95, -0.45, -0.35, 0.45, { count: 8, eyes: 8, swing: 0.2 });
            plumes('#ffbf66', 1.3, 1.35, -0.35, -1.45, -0.5, { count: 7, eyes: 7 });
            halo(3.4, -0.2, 1.3);
            whole(0, 2.55, 0.1, 1.15);
            const fires = Array.from({ length: 9 }, (_, i) => part(new Kit(true, true).add('ball', i % 2 ? '#ffdf8a' : '#ffae4a', 0, 0, 0, 0.1, 0.2, 0.1)));
            moves.push(t => fires.forEach((f, i) => { const a = i / 9 * TAU + t * 0.5, u = (t * 0.35 + i / 9) % 1; f.position.set(Math.cos(a) * (1 - u * 0.4), 0.3 + u * 3, Math.sin(a) * 0.5); f.scale.setScalar(1 - u); }));
        },
        cricket() { // Humphrey: more mouths than anyone needs
            const k = kit();
            k.add('ball', '#6f9a45', 0, 0.95, -0.15, 1.05, 1.25, 0.95).add('ball', '#8fb35c', 0, 0.95, 0.08, 0.8, 1.05, 0.75).add('cyl', '#6f9a45', 0, 1.8, -0.02, 0.44, 1, 0.4);
            for (const x of [-1, 1]) k.add('cyl', '#5a7e38', x * 0.75, 1.15, -0.45, 0.2, 1.5, 0.24, 0, 0, -x * 0.35).add('cyl', '#5a7e38', x * 0.9, 0.7, -0.15, 0.09, 1.5, 0.09, -0.3, 0, x * 0.2).add('cyl', '#5a7e38', x * 0.25, 0.2, 0.05, 0.1, 0.4, 0.1);
            feelers(k, 3.2, 0, '#5a7e38', 0.4, 0.55);
            part(k);
            jawed(0, 2.85, 0.15, 1.1, { reach: 0.2, idle: 0.1 });
            for (let i = 0; i < 4; i++) { // the same mouth, all the way down
                const y = 2.12 - i * 0.34, up = holder(0, y, 0.2 + i * 0.05, 1.05 - i * 0.05), low = holder(0, y, 0.2 + i * 0.05, 1.05 - i * 0.05);
                const a = patch(0.36, 0.64, MOUTH, MOUTH + 0.075), b = patch(0.36, 0.64, 0.08, MOUTH);
                a.position.y = b.position.y = 0.5 - MOUTH;
                up.add(a); low.add(b);
                const hole = part(kit().add('ball', '#3a0d10', 0, 0, 0, 0.24, 1, 0.1), 0, y, 0.36 + i * 0.05);
                moves.push(t => { const open = (0.03 + (mood.talking * 0.1 + 0.05) * Math.abs(Math.sin(t * (6 + i) + i * 2)) + mood.hurt * 0.1) * (1 - mood.calm * 0.9); up.position.y = y + open * 0.4; low.position.y = y - open * 0.6; hole.scale.y = open; });
            }
            for (const x of [-1, 1]) for (const y of [1.1, 1.55]) limb(x * 0.42, y, 0.1, 0.8, -x * 1.0, 0.75, '#7fa650', { thick: 0.09, speed: 3, swing: 0.25 });
        },
        beagles() { // Him and Her: it was never clear where one stopped
            const k = kit(), n = 11;
            for (let i = 0; i < n; i++) { const f = i / (n - 1), a = (f - 0.5) * 2.5; k.add('ball', ['#fbf6ea', '#2b211b', '#a3612c'][i % 3], Math.sin(a) * 1.0, 1.15 + Math.cos(a) * 0.75, -0.45, 0.85, 0.8, 0.8); }
            for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.36; k.add('cyl', '#fbf6ea', x, 0.5, -0.35 + (i % 2) * 0.25, 0.17, 1.05, 0.17).add('ball', '#fbf6ea', x, 0.08, -0.25 + (i % 2) * 0.25, 0.25, 0.16, 0.34); }
            k.add('ball', '#a3612c', 0, 1.42, 0.35, 0.55, 0.16, 0.16).add('ball', '#8a4e22', 0, 1.42, 0.4, 0.22, 0.24, 0.24); // the ears they share, knotted
            part(k);
            [-0.72, 0.72].forEach((x, i) => { const dog = beagle(); dog.scale.setScalar(1.55); dog.position.set(x, 0.1, 0); dog.rotation.y = -x * 0.3; it.add(dog); moves.push(t => { dog.move(t + i, 0.2 + mood.hurt); dog.rotation.z = Math.sin(t * 2 + i * 3) * 0.05; }); });
            const third = part(kit().add('ball', '#fbf6ea', 0, 0, 0, 0.5, 0.45, 0.5).add('ball', '#fbf6ea', 0, -0.07, 0.24, 0.22, 0.18, 0.3).add('ball', '#2b211b', 0, -0.03, 0.4, 0.1), 0, 2.35, -0.15);
            const e = kit(); for (let i = 0; i < 5; i++) eye(e, (i - 2) * 0.1, 0.1 + (i % 2) * 0.09, 0.2, 0.09); part(e, 0, 0, 0, third);
            moves.push(t => { third.rotation.set(Math.sin(t * 1.2) * 0.15, Math.sin(t * 0.8) * 0.6, 0); });
        },
        butterfly() { // Lady Bird, transformed: her face is the pattern on the wings
            const k = kit();
            k.add('ball', '#241a16', 0, 1.35, -0.05, 0.42, 1.9, 0.42).add('ball', '#5a7a3a', 0, 0.45, 0, 0.6, 0.5, 0.5);
            feelers(k, 3.0, 0, '#241a16', 0.35, 0.6);
            const petals = ['#4a5fc4', '#f0b92e', '#d8502e', '#f4f2ff'];
            for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = Math.cos(a) * 0.46, y = 2.62 + Math.sin(a) * 0.5; for (let n = 0; n < 5; n++) k.add('ball', petals[i % 4], x + Math.cos(n * 1.257) * 0.08, y + Math.sin(n * 1.257) * 0.08, 0, 0.11, 0.11, 0.06); k.add('ball', '#fff3b8', x, y, 0.05, 0.07); }
            part(k);
            const half = (arm, side) => { const g = holder(side * 0.06, 0, 0.08, 1.85, arm), m = patch(side < 0 ? 0 : 0.5, side < 0 ? 0.5 : 1, 0, 1, 0); g.add(m); };
            fly('#e2772a', 1.35, 1.7, 1.95, -0.2, 0.18, 1.6, 0.3, 1, half);
            fly('#d8502e', 1.0, 1.05, 0.95, -0.24, -0.45, 1.6, 0.3, 1);
            whole(0, 2.62, 0.08, 0.85);
            for (const x of [-1, 1]) for (const y of [1.3, 1.75]) limb(x * 0.15, y, 0.1, 1, -x * 0.9, 0.65, '#3a2a22', { thick: 0.07 });
            for (let i = 0; i < 9; i++) { const a = i * 0.7, f = part(kit().add('ball', petals[i % 3], 0, 0, 0, 0.18, 0.12, 0.18).add('cyl', '#5a7a3a', 0, -0.2, 0, 0.03, 0.4, 0.03), Math.cos(a) * 1.1, 0.4, 0.3 + Math.sin(a) * 0.35); moves.push(t => { f.rotation.z = Math.sin(t * 1.3 + i) * 0.15; }); }
        },
        ant() { // McNamara: calculated to several decimal places
            const k = kit();
            k.add('ball', '#3a3f46', 0, 0.9, -0.5, 1.15, 1.2, 1.3).add('ball', '#4a5058', 0, 1.65, 0, 0.62, 0.7, 0.55).add('cyl', '#4a5058', 0, 2.15, 0, 0.2, 0.5, 0.2);
            for (const x of [-0.24, 0.24]) k.add('cyl', '#26292e', x, 0.25, -0.1, 0.1, 0.5, 0.1);
            feelers(k, 3.05, 0, '#26292e', 0.35, 0.55);
            for (const x of [-0.62, 0.62]) k.add('cyl', '#8a6426', x, 1.3, 0.35, 0.09, 1.35, 0.09); // an abacus for a ribcage
            for (let r = 0; r < 5; r++) k.add('cyl', BONE, 0, 0.78 + r * 0.26, 0.35, 0.04, 1.24, 0.04, 0, 0, Math.PI / 2);
            part(k);
            for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) { const b = part(kit().add('ball', r % 2 ? '#c8443a' : '#e0b13e', 0, 0, 0, 0.17), 0, 0.78 + r * 0.26, 0.35); moves.push(t => { const slide = Math.sin(t * 1.3 + r * 2) > 0 ? 1 : -1; b.position.x += ((i - 1.5) * 0.18 + slide * 0.2 - b.position.x) * 0.12; }); }
            for (const x of [-1, 1]) for (const y of [1.4, 1.7, 1.95]) limb(x * 0.3, y, 0, 0.7, -x * 1.35, 0.85, '#26292e', { thick: 0.08, speed: 2.4 });
            tiled(0, 2.72, 0.1, 1.12, 5, 0.05);
        },
        moth() { // Cronkite: the news, live, from inside
            const k = kit();
            k.add('ball', '#cbbda4', 0, 1.3, -0.25, 1.35, 1.95, 0.95).add('box', '#6f4a2b', 0, 1.62, 0.18, 1.35, 1.25, 0.7).add('box', '#20262c', 0, 1.65, 0.54, 1.16, 1.08, 0.03).add('ball', '#efe6d4', 0, 2.42, -0.05, 1.1, 0.5, 0.85).add('ball', '#d8ccb4', 0, 2.78, 0, 0.55, 0.5, 0.5);
            for (const x of [-1, 1]) { for (let i = 0; i < 7; i++) k.add('ball', '#a8987c', x * (0.16 + i * 0.1), 3.02 + i * 0.09, 0.05, 0.05, 0.36 - i * 0.03, 0.05, 0, 0, -x * 0.9); k.add('ball', '#2a1a14', x * 0.18, 2.82, 0.18, 0.24, 0.28, 0.16); }
            for (const x of [-0.35, 0.35]) k.add('cyl', '#6f4a2b', x, 0.35, 0.1, 0.12, 0.7, 0.12);
            part(k);
            tendril(-0.5, 0.95, 0.3, 2.6, 0.5, 0.8, '#3a3a3a'); tendril(0.5, 0.95, 0.3, 2.6, -0.5, 0.8, '#3a3a3a');
            const face = sliced(0, 1.65, 0.42, 0.98, 14, 0.012);
            moves.push(t => { face.position.x = Math.sin(t * 17) > 0.97 ? 0.08 : 0; });
            fly('#b8ab94', 1.35, 1.35, 2.05, -0.3, 0.3, 5, 0.22, 1, (arm, s) => { const e = kit(); eye(e, s * 0.75, 0.05, 0.03, 0.42, '#c9821a'); part(e, 0, 0, 0, arm); });
            fly('#9c907c', 1.05, 0.95, 1.15, -0.32, -0.45, 5, 0.22, 1);
        },
        firefly() { // Goodwin: she kept everything he said, and it still gives off light
            const k = kit();
            k.add('ball', '#5a2f42', 0, 1.75, -0.02, 0.85, 1.1, 0.7).add('ball', '#c8443a', 0, 2.2, 0, 0.85, 0.42, 0.68).add('cyl', '#3a2430', 0, 2.35, 0, 0.3, 0.3, 0.3);
            feelers(k, 3.05, 0, '#2a1a22', 0.35, 0.5);
            k.add('ball', DARK, 0, 0.85, -0.1, 0.24, 0.42, 0.2).add('ball', DARK, 0, 1.12, -0.1, 0.2, 0.24, 0.2).add('cyl', DARK, 0, 1.24, -0.1, 0.42, 0.03, 0.36).add('cyl', DARK, 0, 1.3, -0.1, 0.22, 0.12, 0.2); // someone in a hat, talking
            part(k);
            const lamp = new T.Mesh(GEO.ball, sway(new T.MeshBasicMaterial({ color: '#e8ff8a', transparent: true, opacity: 0.55, depthWrite: false })));
            lamp.scale.set(1.05, 1.3, 0.95);
            lamp.position.set(0, 0.95, -0.1);
            it.add(lamp);
            moves.push(t => { lamp.material.color.setHSL(0.19, 1, 0.42 + 0.3 * Math.max(0, Math.sin(t * 1.4))); });
            const pen = (kk, y) => kk.add('cyl', '#1d3f73', 0, y + 0.02, 0.1, 0.05, 0.5, 0.05, 0.5).add('cone', '#e0b13e', 0, y + 0.26, 0.23, 0.05, 0.12, 0.05, 0.5);
            for (const x of [-1, 1]) for (let i = 0; i < 4; i++) limb(x * 0.38, 1.45 + i * 0.24, 0.05, 0.75, -x * (1.5 - i * 0.18), 0.75, '#2a1a22', { thick: 0.075, speed: 4, swing: 0.16, hold: pen });
            whole(0, 2.72, 0.12, 1.08);
            fly('#e4d8e0', 1.35, 0.6, 2.1, -0.3, 0.45, 9, 0.3, 0.55);
        },
        tortoise() { // Caro: the shell is the research
            const k = kit(), inks = ['#8e2430', '#1d3f73', '#3f6b4a', '#c9952e', '#6a4a7a', '#efe4c8'];
            k.add('ball', '#6a5a34', 0, 1.25, -0.35, 1.6, 1.8, 1.0).add('ball', '#c9b57e', 0, 1.15, 0.08, 1.15, 1.5, 0.7);
            for (let i = 0; i < 34; i++) { const a = i * 2.4, v = (i + 0.5) / 34 * 1.7 - 0.85, r = Math.sqrt(1 - v * v); k.add('box', inks[i % 6], Math.cos(a) * r * 0.82, 1.3 + v * 0.95, -0.45 - Math.abs(Math.sin(a)) * r * 0.35, 0.42, 0.12, 0.5, Math.sin(i) * 0.5, a, Math.cos(i * 3) * 0.5); }
            for (const x of [-0.42, 0.42]) k.add('cyl', '#7f8a52', x, 0.28, 0, 0.4, 0.58, 0.42);
            k.add('box', '#3a3f46', 0, 0.98, 0.72, 0.72, 0.18, 0.42).add('box', '#fffaf0', 0, 1.18, 0.64, 0.42, 0.34, 0.02); // still typing
            part(k);
            for (const x of [-1, 1]) for (const [y, r] of [[1.45, 0.5], [1.75, 0.75]]) limb(x * 0.55, y, 0.05, 1.7, x * r, 0.62, '#7f8a52', { thick: 0.12, speed: 7, swing: 0.07 });
            const neck = Array.from({ length: 7 }, () => part(kit().add('ball', '#8c985c', 0, 0, 0, 0.32, 0.22, 0.32).add('ring', '#6f7a46', 0, 0, 0, 0.32, 0.32, 0.32, Math.PI / 2)));
            const head = whole(0, 2.7, 0.15, 1.05);
            moves.push(t => { const out = 0.5 + 0.5 * Math.sin(t * 0.3), bend = Math.sin(t * 0.22) * 0.22; neck.forEach((n, i) => { const f = i / 6; n.position.set(bend * f * f, 1.9 + f * (0.4 + out * 0.45), 0.08); }); head.position.set(bend, 2.55 + out * 0.45, 0.18); head.rotation.z = -bend * 0.5; });
        }
    };
    KINDS[p.kind]();

    // ---- Coming to life ----
    let asked = false;
    it.animate = t => {
        if (!asked) { // fetch the drawing the first time you come near
            asked = true;
            if (!NO_FACE.includes(p.id)) {
                const drawing = new Image();
                drawing.onload = () => { canvas.getContext('2d').drawImage(drawing, 0, 0, 500, 488); skin.needsUpdate = true; };
                drawing.src = base + 'faces/' + p.id + '.svg';
            }
            const photo = new Image();
            photo.onload = () => {
                const map = new T.Texture(photo), h = 1.1, w = h * photo.width / photo.height;
                map.colorSpace = T.SRGBColorSpace;
                map.needsUpdate = true;
                const print = new T.Mesh(GEO.quad, sway(new T.MeshBasicMaterial({ map }))), wood = new T.Mesh(GEO.box, sway(new T.MeshLambertMaterial({ color: '#8a6426' })));
                print.scale.set(w, h, 1); print.position.set(0, 3.55, -0.56);
                wood.scale.set(w + 0.14, h + 0.14, 0.05); wood.position.set(0, 3.55, -0.6);
                it.add(wood, print);
            };
            photo.src = base + 'photos/' + p.id + '.jpg';
        }
        for (const move of moves) move(t);
        it.position.x = it.home.x + Math.sin(t * 47) * mood.hurt * 0.07;
    };
    return it;
}
