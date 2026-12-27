// The side characters, as animals, insects and angels (the angels follow Ezekiel and Isaiah).
// Each one holds a picture frame. It shows photos/<id>.jpg if you have added one, then the
// drawing in portraits/<id>.svg, then the character's emblem. The ids are listed in story.js.
import * as T from './three.min.js';

const TAU = Math.PI * 2;

export function makeCreature(p, { Kit, GEO, sway, paint, beagle, HAT, base }) {
    const it = new T.Group(), moves = [];
    const tone = (toward, much) => '#' + new T.Color(p.color).lerp(new T.Color(toward), much).getHexString();
    const coat = p.color, pale = tone('#ffffff', 0.45), deep = tone('#000000', 0.5);
    const kit = () => new Kit(true);
    const part = (k, x = 0, y = 0, z = 0, parent = it) => { const g = k.build(parent); g.position.set(x, y, z); return g; };
    const eye = (k, x, y, z, s = 0.16, iris = '#1a1512') => k.add('ball', '#fffdf5', x, y, z, s, s * 1.15, s * 0.7).add('ball', iris, x, y, z + s * 0.27, s * 0.5, s * 0.58, s * 0.3);

    // A standing animal in a good coat
    function dressed(k, legs = deep) {
        for (const x of [-0.28, 0.28]) k.add('cyl', legs, x, 0.35, 0, 0.2, 0.7, 0.2).add('ball', '#1d1815', x, 0.07, 0.12, 0.3, 0.17, 0.5);
        k.add('ball', coat, 0, 1.3, 0, 1.3, 1.75, 0.95).add('ball', '#f6efdf', 0, 1.75, 0.32, 0.5, 0.7, 0.4).add('cyl', coat, 0, 2.1, 0, 0.55, 0.5, 0.5);
        for (const x of [-1, 1]) k.add('cyl', coat, x * 0.66, 1.45, 0.3, 0.2, 0.95, 0.2, -0.75, 0, x * 0.25);
        return k;
    }
    // Flat wings, hinged where they meet the back
    function wings(color, w, h, y, z, { tilt = 0, speed = 2, swing = 0.35, spots, seeThrough, rest = 0.25 } = {}) {
        for (const side of [-1, 1]) {
            const hinge = new T.Group();
            hinge.position.set(side * 0.1, y, z);
            const material = sway(new T.MeshLambertMaterial({ color, side: T.DoubleSide, transparent: !!seeThrough, opacity: seeThrough || 1, emissive: color, emissiveIntensity: 0.25 }));
            const wing = new T.Mesh(GEO.ball, material);
            wing.scale.set(w, h, 0.03);
            wing.position.set(side * w * 0.48, 0, 0);
            const arm = new T.Group();
            arm.rotation.z = side * tilt;
            arm.add(wing);
            if (spots) { const k = kit(); spots(k, side); part(k, 0, 0, 0, arm); }
            hinge.add(arm);
            it.add(hinge);
            moves.push(t => { hinge.rotation.y = side * (rest + Math.sin(t * speed) * swing); });
        }
    }
    // Feathered wings for angels and birds: overlapping plumes fanned from the shoulder
    function plumes(color, len, y, z, from, to, { count = 7, speed = 1.3, swing = 0.12, eyes = 0 } = {}) {
        for (const side of [-1, 1]) {
            const k = kit();
            for (let i = 0; i < count; i++) {
                const a = from + (to - from) * i / (count - 1), l = len * (0.72 + 0.28 * Math.sin(Math.PI * i / (count - 1)));
                k.add('ball', i % 2 ? color : tone('#ffffff', 0.72), side * Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5, -i * 0.02, l, 0.3, 0.06, 0, 0, side * a);
                if (i < eyes) eye(k, side * Math.cos(a) * l * 0.74, Math.sin(a) * l * 0.74, 0.03 - i * 0.02, 0.15, '#2b6a8a');
            }
            const wing = part(k, side * 0.15, y, z);
            moves.push(t => { wing.rotation.z = side * Math.sin(t * speed) * swing; });
        }
    }
    const feelers = (k, y, z, color, spread = 0.3, tall = 0.6) => {
        for (const x of [-1, 1]) k.add('cyl', color, x * spread * 0.7, y + tall / 2, z, 0.04, tall, 0.04, 0.25, 0, -x * 0.45).add('ball', color, x * spread * 1.15, y + tall, z + 0.08, 0.1);
    };
    const halo = (y, z, size = 0.9) => {
        const ring = new Kit(true, true).add('ring', '#ffe9a0', 0, 0, 0, size).build(it);
        ring.position.set(0, y, z);
        moves.push(t => { ring.rotation.set(1.25 + Math.sin(t) * 0.1, 0, t * 0.4); });
    };

    let frameY = 1.25, frameZ = 0.72, frameSize = 1;
    const KINDS = {
        longhorn() { // Sam Ealy
            const k = dressed(kit()), y = 2.62;
            k.add('ball', '#a8764a', 0, y, 0, 0.72, 0.72, 0.72).add('ball', '#f0e0c8', 0, y - 0.18, 0.36, 0.46, 0.4, 0.5).add('ball', '#3a261a', -0.1, y - 0.18, 0.6, 0.07).add('ball', '#3a261a', 0.1, y - 0.18, 0.6, 0.07);
            for (const x of [-1, 1]) k.add('cone', '#efe4cc', x * 0.68, y + 0.3, 0, 0.24, 0.95, 0.24, 0, 0, -x * 1.35).add('cone', '#d8c49c', x * 1.12, y + 0.56, 0, 0.13, 0.5, 0.13, 0, 0, -x * 0.35).add('ball', '#a8764a', x * 0.45, y + 0.05, 0, 0.35, 0.15, 0.2);
            eye(k, -0.2, y + 0.08, 0.3); eye(k, 0.2, y + 0.08, 0.3);
            k.place(0, y + 0.42, 0, 0, 0.5); HAT(k); k.place();
            part(k);
        },
        mockingbird() { // Rebekah, who taught elocution
            const k = dressed(kit(), '#7a6a5a'), y = 2.6;
            k.add('ball', '#8d949c', 0, y, 0, 0.7).add('ball', '#e9ebea', 0, y - 0.18, 0.14, 0.5, 0.4, 0.5).add('box', '#6b727a', 0, 0.95, -0.75, 0.3, 0.08, 1.2, 0.6);
            eye(k, -0.2, y + 0.06, 0.27); eye(k, 0.2, y + 0.06, 0.27);
            part(k);
            const up = part(kit().add('cone', '#2f2a26', 0, 0, 0.2, 0.18, 0.45, 0.14, Math.PI / 2), 0, y - 0.05, 0.3), down = part(kit().add('cone', '#2f2a26', 0, 0, 0.17, 0.15, 0.36, 0.08, Math.PI / 2), 0, y - 0.13, 0.3);
            moves.push(t => { const open = Math.max(0, Math.sin(t * 7)) * 0.35; up.rotation.x = -open * 0.5; down.rotation.x = open; });
            plumes('#6b727a', 1.05, 1.95, -0.25, -0.9, 0.35, { count: 5, speed: 3, swing: 0.2 });
        },
        crows() { // the neighbors, who turn their heads together
            const heads = [];
            [[-0.95, 0, 0.9], [0.95, 0, 0.9], [0, -0.35, 1.25]].forEach(([x, z, s], i) => {
                const k = kit();
                k.place(x, 0, z, 0, s);
                k.add('ball', '#17141c', 0, 0.95, 0, 0.85, 1.3, 0.8).add('cone', '#17141c', 0, 0.6, -0.4, 0.5, 1.1, 0.2, 2.6).add('box', '#efe8d8', 0, 1.35, 0.36, 0.34, 0.12, 0.1);
                for (const l of [-0.15, 0.15]) k.add('cyl', '#5b4a32', l, 0.18, 0, 0.06, 0.4, 0.06);
                k.place();
                part(k);
                const h = kit().add('ball', '#1f1b26', 0, 0, 0, 0.55).add('cone', '#4a4036', 0, -0.03, 0.42, 0.16, 0.5, 0.14, Math.PI / 2);
                eye(h, -0.15, 0.08, 0.2, 0.13, '#8e2430'); eye(h, 0.15, 0.08, 0.2, 0.13, '#8e2430');
                if (i === 1) h.add('cyl', '#0f0d13', 0, 0.26, 0, 0.7, 0.04, 0.7).add('cyl', '#0f0d13', 0, 0.42, 0, 0.42, 0.34, 0.42);
                else h.add('ball', i ? '#8b7f9c' : '#c9bfae', 0, 0.1, -0.1, 0.66, 0.62, 0.55).add('ring', i ? '#8b7f9c' : '#c9bfae', 0, 0.06, 0.12, 0.62);
                const head = part(h, x, 1.75 * s, z);
                head.scale.setScalar(s);
                heads.push(head);
            });
            moves.push(t => { const c = t % 5, tut = c > 3 ? Math.sin((c - 3) * 9) * 0.45 : 0; heads.forEach(h => { h.rotation.set(0.12, tut, Math.sin(t * 0.7) * 0.12); }); });
            frameY = 1.0; frameZ = 0.75; frameSize = 0.8;
        },
        jackrabbit() { // Lyndon, all ears
            const k = dressed(kit(), '#b79a72'), y = 2.35;
            k.add('ball', '#c4a67c', 0, y, 0, 0.66, 0.66, 0.62).add('ball', '#eadfc8', 0, y - 0.12, 0.24, 0.36, 0.28, 0.3).add('ball', '#7a4a42', 0, y - 0.04, 0.4, 0.09, 0.07, 0.06).add('box', '#fffdf5', 0, y - 0.24, 0.36, 0.11, 0.12, 0.03);
            eye(k, -0.19, y + 0.09, 0.24); eye(k, 0.19, y + 0.09, 0.24);
            part(k);
            for (const x of [-1, 1]) { const ear = part(kit().add('ball', '#c4a67c', 0, 0.55, 0, 0.3, 1.2, 0.13).add('ball', '#e5b9a2', 0, 0.55, 0.05, 0.17, 0.95, 0.07), x * 0.17, y + 0.25, -0.02); moves.push(t => { ear.rotation.z = -x * (0.2 + Math.max(0, Math.sin(t * 1.7 + x)) * 0.3); }); }
            const shoes = part(kit().add('ball', '#3a2114', -0.2, 0, 0, 0.22, 0.2, 0.55).add('box', '#c79a5a', 0.25, 0, 0, 0.3, 0.13, 0.2), 0.75, 0.15, 0.7);
            moves.push(t => { shoes.rotation.y = Math.sin(t * 8) * 0.12; });
        },
        cherub() { // Ezekiel 1 and 10: four faces, four wings
            const k = kit(), y = 2.55;
            k.add('cone', '#d9b25a', 0, 1.2, 0, 1.3, 2.4, 1.0).add('ball', '#f2dfae', 0, 1.75, 0, 0.8, 0.8, 0.6).add('cyl', '#b98a3c', 0, 0.08, 0, 0.7, 0.16, 0.7);
            part(k);
            const h = kit(), at = (i, f) => { h.place(0, 0, 0, i * Math.PI / 2); f(); };
            h.add('ball', '#c79a4a', 0, 0, 0, 0.66, 0.7, 0.66);
            at(0, () => { h.add('ball', '#d8a878', 0, 0, 0.24, 0.52, 0.62, 0.36).add('ball', '#c08d60', 0, -0.03, 0.44, 0.09, 0.14, 0.1); eye(h, -0.12, 0.07, 0.38, 0.12); eye(h, 0.12, 0.07, 0.38, 0.12); });
            at(1, () => { h.add('ball', '#9a5f26', 0, 0, 0.14, 0.86, 0.9, 0.3).add('ball', '#dca452', 0, -0.02, 0.28, 0.52, 0.54, 0.36).add('ball', '#f3dcae', 0, -0.13, 0.46, 0.28, 0.2, 0.18).add('ball', '#2a1a12', 0, -0.06, 0.55, 0.1); eye(h, -0.13, 0.08, 0.42, 0.11); eye(h, 0.13, 0.08, 0.42, 0.11); });
            at(2, () => { h.add('ball', '#8a4a30', 0, 0, 0.26, 0.5, 0.58, 0.4).add('ball', '#e2c3a8', 0, -0.16, 0.46, 0.34, 0.26, 0.24).add('cone', '#efe4cc', -0.32, 0.3, 0.2, 0.13, 0.5, 0.13, 0, 0, 0.6).add('cone', '#efe4cc', 0.32, 0.3, 0.2, 0.13, 0.5, 0.13, 0, 0, -0.6); eye(h, -0.14, 0.09, 0.4, 0.11); eye(h, 0.14, 0.09, 0.4, 0.11); });
            at(3, () => { h.add('ball', '#f4f0e4', 0, 0, 0.24, 0.52, 0.58, 0.4).add('cone', '#e0a32e', 0, -0.06, 0.52, 0.18, 0.36, 0.16, Math.PI / 2 + 0.35); eye(h, -0.14, 0.09, 0.4, 0.11, '#a8761a'); eye(h, 0.14, 0.09, 0.4, 0.11, '#a8761a'); });
            const head = part(h, 0, y, 0);
            moves.push(t => { const n = Math.floor(t / 3), f = Math.min(1, (t / 3 - n) * 4); head.rotation.y = -(n + f * f * (3 - 2 * f)) * Math.PI / 2; });
            plumes('#e8cf94', 1.45, 2.1, -0.3, 0.25, 1.25);
            plumes('#e8cf94', 1.15, 1.6, -0.25, -1.3, -0.35, { speed: 1.1 });
            halo(3.25, 0, 1);
        },
        ladybug() { // Lady Bird
            const k = kit(), y = 2.5;
            k.add('ball', '#c22f26', 0, 1.35, -0.12, 1.75, 1.95, 1.1).add('box', '#1a1512', 0, 1.35, -0.12, 0.05, 1.98, 1.13).add('ball', '#1a1512', 0, 2.2, -0.02, 0.95, 0.55, 0.8);
            for (const [x, h] of [[-0.62, 1.75], [0.62, 1.75], [-0.72, 1.1], [0.72, 1.1], [-0.45, 0.62], [0.45, 0.62]]) k.add('ball', '#1a1512', x, h, 0.22, 0.3, 0.32, 0.3);
            k.add('ball', '#2a2320', 0, y, 0.12, 0.62, 0.56, 0.56).add('ball', '#fff6e2', -0.3, 2.28, 0.28, 0.18).add('ball', '#fff6e2', 0.3, 2.28, 0.28, 0.18);
            for (const x of [-1, 1]) for (const h of [0.55, 1.1, 1.65]) k.add('cyl', '#1a1512', x * 0.88, h, 0.1, 0.08, 0.7, 0.08, 0, 0, x * 1.1);
            for (const x of [-0.25, 0.25]) k.add('cyl', '#1a1512', x, 0.2, 0, 0.12, 0.4, 0.12);
            eye(k, -0.16, y + 0.05, 0.36, 0.18); eye(k, 0.16, y + 0.05, 0.36, 0.18);
            feelers(k, y + 0.2, 0.15, '#1a1512');
            part(k);
        },
        heron() { // FDR, back from fishing
            const k = dressed(kit(), '#c79a4a'), y = 3.05;
            k.add('cyl', '#9db0be', 0, 2.5, 0.05, 0.22, 1, 0.22, 0.12).add('ball', '#c9d5dc', 0, y, 0.1, 0.44, 0.4, 0.5).add('cone', '#e0a32e', 0, y - 0.03, 0.72, 0.16, 0.95, 0.12, Math.PI / 2).add('ball', '#22303c', 0, y + 0.14, -0.14, 0.2, 0.12, 0.8);
            eye(k, -0.15, y + 0.05, 0.25, 0.13, '#8a5a1a'); eye(k, 0.15, y + 0.05, 0.25, 0.13, '#8a5a1a');
            k.add('cyl', '#7a5c3a', 1, 1.75, 0.4, 0.05, 2.9, 0.05, 0, 0, -0.12);
            part(k);
            const fish = part(kit().add('ball', '#8fb8b0', 0, -0.22, 0, 0.13, 0.44, 0.24).add('cone', '#8fb8b0', 0, 0.06, 0, 0.05, 0.2, 0.26), 0, y - 0.05, 1.1);
            moves.push(t => { fish.rotation.z = Math.sin(t * 9) * 0.35 * Math.max(0, Math.sin(t * 0.8)); });
            plumes('#8a9fae', 1, 1.95, -0.25, -1.1, 0, { count: 5 });
        },
        horse() { // Coke
            const k = dressed(kit()), y = 2.7;
            k.add('cyl', '#7a4a2a', 0, 2.4, -0.02, 0.5, 0.7, 0.55, 0.2).add('ball', '#7a4a2a', 0, y, 0.06, 0.52, 0.62, 0.6).add('ball', '#8a5a38', 0, y - 0.24, 0.42, 0.38, 0.42, 0.62, 0.3).add('box', '#f3ead8', 0, y - 0.02, 0.45, 0.1, 0.5, 0.2, -0.55);
            for (const x of [-1, 1]) k.add('cone', '#7a4a2a', x * 0.2, y + 0.38, -0.04, 0.16, 0.36, 0.1, 0, 0, -x * 0.15).add('ball', '#2a1a12', x * 0.09, y - 0.3, 0.72, 0.07);
            for (let i = 0; i < 5; i++) k.add('ball', '#2a1a12', 0, y + 0.22 - i * 0.2, -0.26 - i * 0.03, 0.16, 0.3, 0.26);
            eye(k, -0.2, y + 0.08, 0.28); eye(k, 0.2, y + 0.08, 0.28);
            k.place(0, y + 0.38, -0.02, 0, 0.6); HAT(k); k.place();
            part(k);
        },
        spider() { // George Parr, and his counties
            const k = kit(), y = 1.95;
            k.add('ball', '#26222a', 0, 1.45, -0.55, 1.35, 1.3, 1.3).add('ball', '#c9a24a', 0, 1.7, 0.02, 0.36, 0.5, 0.2).add('ball', '#322c38', 0, y, 0.15, 0.8, 0.7, 0.75);
            for (const [x, h, s] of [[-0.13, 0.03, 0.2], [0.13, 0.03, 0.2], [-0.29, 0.08, 0.13], [0.29, 0.08, 0.13], [-0.1, 0.2, 0.11], [0.1, 0.2, 0.11], [-0.23, 0.22, 0.09], [0.23, 0.22, 0.09]]) eye(k, x, y + h, 0.44 - Math.abs(x) * 0.3, s, '#8e2430');
            k.place(0, y + 0.34, 0.1, 0, 0.55); HAT(k, '#3a363e'); k.place();
            part(k);
            for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
                const leg = part(kit().add('cyl', '#26222a', side * 0.42, 0.28, 0, 0.09, 1, 0.09, 0, 0, -side * 0.95).add('cyl', '#322c38', side * 0.92, -0.35, 0, 0.07, 1.7, 0.07, 0, 0, side * 0.12), side * 0.3, 1.45, 0.3 - i * 0.28);
                leg.rotation.y = side * (i - 1.5) * 0.35;
                moves.push(t => { leg.rotation.z = Math.max(0, Math.sin(t * 2.2 + i * 1.7 + side)) * 0.16 * side; });
            }
            const web = [];
            for (let i = 0; i < 10; i++) {
                const a = i / 10 * TAU, b = (i + 1) / 10 * TAU;
                web.push(0, 0, 0, Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0);
                for (const r of [0.4, 0.8, 1.2, 1.6]) web.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r, 0);
            }
            const lines = new T.BufferGeometry();
            lines.setAttribute('position', new T.Float32BufferAttribute(web, 3));
            const net = new T.LineSegments(lines, sway(new T.LineBasicMaterial({ color: '#f4ecd8', transparent: true, opacity: 0.75 })));
            net.position.set(0, 1.9, -0.95);
            it.add(net);
            frameY = 0.95; frameZ = 0.7; frameSize = 0.85;
        },
        owl() { // Rayburn
            const k = kit(), y = 2.45;
            k.add('ball', coat, 0, 1.3, 0, 1.45, 2, 1.1).add('ball', '#d8c4a0', 0, 1.35, 0.2, 1.05, 1.6, 0.85).add('ball', coat, 0, y, 0, 1.1, 0.9, 0.9);
            for (const x of [-1, 1]) k.add('cone', coat, x * 0.36, y + 0.5, 0, 0.24, 0.5, 0.18, 0, 0, -x * 0.4).add('ball', '#ead9b4', x * 0.24, y + 0.02, 0.34, 0.5, 0.54, 0.2).add('ball', '#c79a4a', x * 0.3, 0.12, 0.3, 0.36, 0.18, 0.5);
            k.add('cone', '#c79a4a', 0, y - 0.12, 0.52, 0.16, 0.3, 0.16, Math.PI * 0.85);
            part(k);
            for (const x of [-0.24, 0.24]) {
                const e = kit(); eye(e, 0, 0, 0, 0.32, '#c9821a'); e.add('ball', '#14100c', 0, 0, 0.13, 0.1, 0.12, 0.06);
                const g = part(e, x, y + 0.03, 0.45);
                moves.push(t => { g.scale.y = t % 4 > 3.82 ? 0.1 : 1; });
            }
            plumes(deep, 1.0, 1.95, -0.1, -1.35, -0.7, { count: 5, speed: 0.9, swing: 0.06 });
        },
        beetle() { // Russell: a stag beetle, well armored
            const k = kit(), y = 2.45;
            k.add('ball', '#2f3d38', 0, 1.3, -0.1, 1.5, 2, 1).add('box', '#17201c', 0, 1.2, -0.1, 0.05, 1.9, 1.04).add('ball', '#3f544c', 0, 2.05, 0, 1.15, 0.6, 0.85).add('ball', '#26332e', 0, y, 0.1, 0.8, 0.52, 0.6);
            for (const x of [-1, 1]) {
                k.add('cyl', '#5b2f22', x * 0.36, y + 0.42, 0.25, 0.14, 0.7, 0.14, 0.2, 0, -x * 0.55).add('cyl', '#5b2f22', x * 0.42, y + 0.92, 0.35, 0.1, 0.55, 0.1, 0.2, 0, x * 0.55).add('cone', '#5b2f22', x * 0.36, y + 0.68, 0.32, 0.1, 0.26, 0.1, 0, 0, x * 1.5);
                for (const h of [0.6, 1.1, 1.6]) k.add('cyl', '#17201c', x * 0.85, h, 0.05, 0.09, 0.75, 0.09, 0, 0, x * 1.05);
                k.add('cyl', '#17201c', x * 0.3, 0.2, 0, 0.14, 0.42, 0.14);
            }
            eye(k, -0.25, y + 0.04, 0.34); eye(k, 0.25, y + 0.04, 0.34);
            part(k);
        },
        wheel() { // JFK. Ezekiel 1: a wheel in the middle of a wheel, the rims full of eyes
            const rims = [1.28, 0.98].map((r, n) => {
                const k = kit();
                k.add('ring', n ? '#e9d08a' : '#c9a24a', 0, 0, 0, r * 2, r * 2, r * 2.6);
                for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.place(Math.cos(a) * r, Math.sin(a) * r, 0, 0, 1); eye(k, 0, 0, 0.12, 0.2, '#2b5c8a'); eye(k.place(Math.cos(a) * r, Math.sin(a) * r, 0, Math.PI), 0, 0, 0.12, 0.2, '#2b5c8a'); }
                k.place();
                return part(k, 0, 1.95, 0);
            });
            moves.push(t => { rims[0].rotation.set(0, Math.sin(t * 0.5) * 0.5, t * 0.35); rims[1].rotation.set(Math.PI / 2 + Math.sin(t * 0.6) * 0.5, t * 0.5, 0); });
            const glow = new Kit(true, true).add('ball', '#fff0b8', 0, 0, 0, 0.5).build(it);
            glow.position.set(0, 1.95, -0.2);
            moves.push(t => { glow.scale.setScalar(1 + Math.sin(t * 3) * 0.12); });
            plumes('#dbe6ee', 1.1, 2.3, -0.5, 0.4, 1.3, { count: 5 });
            frameY = 1.9; frameZ = 1.15; frameSize = 0.8; // in front of the turning wheels
        },
        hornet() { // RFK
            const k = kit(), y = 2.6;
            for (let i = 0; i < 6; i++) { const w = 0.92 - Math.abs(i - 3.2) * 0.17; k.add('ball', i % 2 ? '#241c22' : '#e2b02e', 0, 0.75 + i * 0.22, -0.3 + i * 0.03, w, 0.36, w); }
            k.add('cone', '#241c22', 0, 0.42, -0.34, 0.14, 0.5, 0.14, Math.PI).add('ball', '#4a3a52', 0, 2.1, 0, 0.75, 0.65, 0.65).add('ball', '#e2b02e', 0, y, 0.08, 0.66, 0.55, 0.55);
            for (const x of [-1, 1]) { k.add('ball', '#3a2036', x * 0.24, y + 0.05, 0.22, 0.3, 0.4, 0.3).add('ball', '#fff', x * 0.22, y + 0.12, 0.36, 0.07); for (const h of [1.5, 1.8, 2.05]) k.add('cyl', '#241c22', x * 0.55, h, 0.2, 0.07, 0.7, 0.07, 0.5, 0, x * 1); }
            feelers(k, y + 0.2, 0.15, '#241c22', 0.35, 0.5);
            part(k);
            wings('#d8e4ea', 1.3, 0.5, 2.25, -0.25, { tilt: 0.5, speed: 38, swing: 0.25, seeThrough: 0.55 });
        },
        seraph() { // Dr. King. Isaiah 6: six wings. Two to cover the face, two the feet, two to fly
            const light = new Kit(true, true).add('ball', '#fff3cc', 0, 2.7, -0.1, 0.62).add('cone', '#ffcf7a', 0, 1.1, -0.15, 0.8, 2.2, 0.5).build(it);
            moves.push(t => { light.scale.set(1 + Math.sin(t * 2.1) * 0.03, 1, 1); });
            plumes('#ffe6b0', 1.35, 2.35, -0.25, 0.55, 1.5, { count: 7, eyes: 7 });
            plumes('#ffd27e', 1.5, 1.95, -0.32, -0.35, 0.5, { count: 7, eyes: 7, swing: 0.2 });
            plumes('#ffbf66', 1.25, 1.35, -0.25, -1.45, -0.5, { count: 6, eyes: 6 });
            halo(3.3, -0.1, 1.1);
            frameY = 1.7; frameZ = 0.3; frameSize = 0.95;
        },
        cricket() { // Humphrey, who could talk
            const k = kit(), y = 2.5;
            k.add('ball', '#6f9a45', 0, 1.3, -0.1, 1.05, 1.8, 0.85).add('ball', '#8fb35c', 0, 1.35, 0.1, 0.8, 1.5, 0.7).add('ball', '#7fa650', 0, y, 0.08, 0.74, 0.66, 0.62).add('box', '#c8443a', 0, 2.08, 0.42, 0.4, 0.16, 0.1);
            for (const x of [-1, 1]) k.add('cyl', '#5a7e38', x * 0.75, 1.15, -0.35, 0.2, 1.4, 0.24, 0, 0, -x * 0.35).add('cyl', '#5a7e38', x * 0.86, 0.7, -0.1, 0.09, 1.4, 0.09, -0.3, 0, x * 0.2).add('cyl', '#5a7e38', x * 0.62, 1.6, 0.3, 0.09, 0.8, 0.09, -0.6, 0, x * 0.5).add('cyl', '#5a7e38', x * 0.25, 0.25, 0.1, 0.1, 0.5, 0.1);
            eye(k, -0.2, y + 0.08, 0.32, 0.2); eye(k, 0.2, y + 0.08, 0.32, 0.2);
            feelers(k, y + 0.25, 0.1, '#5a7e38', 0.4, 0.8);
            part(k);
            const mouth = part(kit().add('ball', '#3a2018', 0, 0, 0, 0.26, 0.2, 0.1), 0, y - 0.16, 0.38);
            moves.push(t => { mouth.scale.y = 0.35 + Math.abs(Math.sin(t * 11)) * 0.9; });
        },
        beagles() { // Him and Her
            [-0.85, 0.85].forEach((x, i) => { const dog = beagle(); dog.scale.setScalar(1.7); dog.position.set(x, 0, 0.1); dog.rotation.y = -x * 0.35; it.add(dog); moves.push(t => dog.move(t + i, 0)); });
            frameY = 2.15; frameZ = 0; frameSize = 0.85;
        },
        butterfly() { // Lady Bird, transformed
            const k = kit(), y = 2.5;
            k.add('ball', '#241a16', 0, 1.35, 0, 0.42, 1.9, 0.42).add('ball', '#2f2420', 0, y, 0.05, 0.5);
            eye(k, -0.13, y + 0.04, 0.24, 0.16); eye(k, 0.13, y + 0.04, 0.24, 0.16);
            feelers(k, y + 0.15, 0.08, '#241a16', 0.35, 0.7);
            part(k);
            const dots = (w, h) => (kk, side) => { for (let i = 0; i < 8; i++) { const a = -1.4 + i * 0.4; kk.add('ball', i % 2 ? '#fff6e2' : '#4a5fc4', side * (w * 0.48 + Math.cos(a) * w * 0.42), Math.sin(a) * h * 0.42, 0.02, 0.13, 0.13, 0.05); } };
            wings('#e2772a', 1.35, 1.5, 2.15, -0.12, { tilt: 0.55, spots: dots(1.35, 1.5) });
            wings('#d8502e', 1.1, 1.15, 1.2, -0.14, { tilt: -0.5, spots: dots(1.1, 1.15) });
            for (let i = 0; i < 9; i++) { const f = part(kit().add('ball', ['#4a5fc4', '#f0b92e', '#d8502e'][i % 3], 0, 0, 0, 0.18, 0.12, 0.18).add('cyl', '#5a7a3a', 0, -0.2, 0, 0.03, 0.4, 0.03), Math.cos(i * 0.7) * 1.1, 0.4, 0.35 + Math.sin(i * 0.7) * 0.4); moves.push(t => { f.rotation.z = Math.sin(t * 1.3 + i) * 0.15; }); }
        },
        ant() { // McNamara, counting
            const k = kit(), y = 2.55;
            k.add('ball', '#3a3f46', 0, 0.95, -0.35, 1.0, 1.15, 1.05).add('ball', '#4a5058', 0, 1.75, 0, 0.62, 0.8, 0.55).add('ball', '#3a3f46', 0, y, 0.08, 0.74, 0.66, 0.66).add('ring', '#c9ccd0', -0.17, y + 0.06, 0.42, 0.28).add('ring', '#c9ccd0', 0.17, y + 0.06, 0.42, 0.28);
            for (const x of [-1, 1]) for (const [h, a] of [[1.55, 1.1], [1.8, 1.35], [2, 0.8]]) k.add('cyl', '#26292e', x * 0.62, h, 0.12, 0.08, 0.9, 0.08, 0.3, 0, x * a);
            for (const x of [-0.22, 0.22]) k.add('cyl', '#26292e', x, 0.25, -0.1, 0.1, 0.5, 0.1);
            eye(k, -0.17, y + 0.05, 0.33); eye(k, 0.17, y + 0.05, 0.33);
            feelers(k, y + 0.2, 0.15, '#26292e', 0.3, 0.6);
            part(k);
            for (let i = 0; i < 10; i++) { const bead = part(kit().add('ball', i % 2 ? '#c8443a' : '#e0b13e', 0, 0, 0, 0.16)); moves.push(t => { const a = t * 0.5 + i / 10 * TAU; bead.position.set(Math.cos(a) * 1.2, 2.9 + Math.sin(a * 2) * 0.15, Math.sin(a) * 0.6); }); }
        },
        moth() { // Cronkite, by the light of the television
            const k = kit(), y = 2.5;
            k.add('ball', '#cbbda4', 0, 1.35, 0, 0.85, 1.9, 0.75).add('ball', '#efe6d4', 0, 2.05, 0.06, 0.95, 0.5, 0.8).add('ball', '#d8ccb4', 0, y, 0.08, 0.6, 0.56, 0.54).add('box', '#8a8070', 0, y - 0.13, 0.36, 0.3, 0.07, 0.06);
            for (const x of [-1, 1]) for (let i = 0; i < 6; i++) k.add('ball', '#a8987c', x * (0.16 + i * 0.09), y + 0.3 + i * 0.1, 0.1, 0.05, 0.3 - i * 0.03, 0.05, 0, 0, -x * 0.9);
            eye(k, -0.15, y + 0.07, 0.32, 0.2); eye(k, 0.15, y + 0.07, 0.32, 0.2);
            part(k);
            const rings = (kk, side) => kk.add('ball', '#54606e', side * 0.72, 0.05, 0.02, 0.42, 0.42, 0.05).add('ball', '#e9d9a8', side * 0.72, 0.05, 0.035, 0.24, 0.24, 0.05).add('ball', '#1a1512', side * 0.72, 0.05, 0.05, 0.12, 0.12, 0.05);
            wings('#b8ab94', 1.35, 1.25, 2.0, -0.15, { tilt: 0.3, speed: 5, swing: 0.25, spots: rings });
            wings('#9c907c', 1.05, 0.95, 1.2, -0.17, { tilt: -0.45, speed: 5, swing: 0.25 });
        },
        firefly() { // Goodwin, still glowing
            const k = kit(), y = 2.5;
            k.add('ball', '#5a2f42', 0, 1.7, 0, 0.8, 1.2, 0.7).add('ball', '#c8443a', 0, 2.15, 0.02, 0.78, 0.4, 0.66).add('ball', '#3a2430', 0, y, 0.08, 0.6, 0.54, 0.54);
            for (const x of [-1, 1]) for (const h of [1.35, 1.7, 2]) k.add('cyl', '#2a1a22', x * 0.6, h, 0.12, 0.07, 0.75, 0.07, 0.4, 0, x * 1.1);
            eye(k, -0.15, y + 0.05, 0.31, 0.19); eye(k, 0.15, y + 0.05, 0.31, 0.19);
            feelers(k, y + 0.18, 0.12, '#2a1a22', 0.32, 0.6);
            part(k);
            const lamp = new T.Mesh(GEO.ball, sway(new T.MeshBasicMaterial({ color: '#e8ff8a' })));
            lamp.scale.set(0.85, 1.1, 0.8);
            lamp.position.set(0, 0.85, -0.25);
            it.add(lamp);
            moves.push(t => { lamp.material.color.setHSL(0.19, 1, 0.42 + 0.34 * Math.max(0, Math.sin(t * 1.4))); });
            wings('#e4d8e0', 1.25, 0.55, 2.0, -0.28, { tilt: 0.4, speed: 9, swing: 0.3, seeThrough: 0.6 });
        },
        tortoise() { // Caro. Do not rush him
            const k = kit(), y = 2.35;
            k.add('ball', '#6a5a34', 0, 1.35, -0.4, 1.8, 2, 1.2).add('ball', '#c9b57e', 0, 1.3, 0.05, 1.3, 1.65, 0.75);
            for (const [x, h] of [[0, 1.4], [-0.5, 1.85], [0.5, 1.85], [-0.55, 0.95], [0.55, 0.95]]) k.add('ball', '#8a7644', x, h, -0.82, 0.5, 0.55, 0.3);
            for (const x of [-1, 1]) k.add('cyl', '#7f8a52', x * 0.42, 0.3, 0, 0.4, 0.62, 0.42).add('cyl', '#7f8a52', x * 0.85, 1.5, 0.25, 0.28, 0.8, 0.28, -0.7, 0, x * 0.4);
            part(k);
            const h = kit().add('cyl', '#7f8a52', 0, -0.25, 0, 0.32, 0.6, 0.32).add('ball', '#8c985c', 0, 0.1, 0.1, 0.6, 0.52, 0.64).add('ring', '#1a1512', -0.15, 0.16, 0.42, 0.26).add('ring', '#1a1512', 0.15, 0.16, 0.42, 0.26).add('box', '#1a1512', 0, 0.16, 0.44, 0.08, 0.03, 0.03);
            eye(h, -0.15, 0.15, 0.32, 0.17); eye(h, 0.15, 0.15, 0.32, 0.17);
            const head = part(h, 0, y, 0);
            moves.push(t => { head.position.y = y + Math.sin(t * 0.35) * 0.09; head.rotation.y = Math.sin(t * 0.25) * 0.3; });
            const b = kit(); // four volumes, and a gap for the fifth
            ['#8e2430', '#1d3f73', '#3f6b4a', '#c9952e'].forEach((c, i) => b.add('box', c, (i % 2) * 0.05, i * 0.2, 0, 0.85, 0.18, 0.6, 0, i * 0.12).add('box', '#fbf4df', (i % 2) * 0.05, i * 0.2, 0.03, 0.8, 0.13, 0.58, 0, i * 0.12));
            part(b, 0, 2.5, -0.55);
        }
    };
    KINDS[p.kind]();

    // The picture frame
    let photo = null;
    const face = paint(400, 540, draw);
    function draw(g, w, h) {
        const gold = g.createLinearGradient(0, 0, w, h);
        ['#f1d488', '#9c7430', '#e9c46a', '#8a6426', '#f1d488'].forEach((c, i) => gold.addColorStop(i / 4, c));
        g.fillStyle = gold; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(70,45,10,0.7)'; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18); g.strokeRect(30, 30, w - 60, 342);
        g.fillStyle = '#efe4c8'; g.fillRect(34, 34, w - 68, 334);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (photo) { // fill the frame, keeping the photo's shape
            const s = Math.max((w - 68) / photo.width, 334 / photo.height), pw = (w - 68) / s, ph = 334 / s;
            g.drawImage(photo, (photo.width - pw) / 2, (photo.height - ph) * 0.3, pw, ph, 34, 34, w - 68, 334);
        } else {
            g.fillStyle = p.color; g.globalAlpha = 0.14; g.beginPath(); g.ellipse(w / 2, 201, 135, 145, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
            g.font = '150px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
            g.fillStyle = '#000';
            g.fillText(p.emblem, w / 2, 212);
        }
        g.fillStyle = '#2a1c0c'; g.fillRect(40, 392, w - 80, 118);
        g.fillStyle = '#f6e3b0';
        g.font = 'bold 34px Georgia, serif';
        const rows = [''];
        for (const word of p.name.split(' ')) {
            const last = rows[rows.length - 1];
            if (last && g.measureText(last + ' ' + word).width > w - 110) rows.push(word); else rows[rows.length - 1] = (last + ' ' + word).trim();
        }
        rows.forEach((s, i) => g.fillText(s, w / 2, (rows.length > 1 ? 417 : 432) + i * 36));
        g.font = 'italic 23px Georgia, serif';
        g.fillText(p.note, w / 2, rows.length > 1 ? 492 : 476, w - 100);
    }
    const front = sway(new T.MeshLambertMaterial({ map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.4 }));
    const wood = sway(new T.MeshLambertMaterial({ color: '#8a6426' }));
    const frame = new T.Mesh(GEO.box, [wood, wood, wood, wood, front, wood]);
    frame.scale.set(1.02 * frameSize, 1.38 * frameSize, 0.08);
    frame.position.set(0, frameY, frameZ);
    frame.rotation.x = -0.08;
    it.add(frame);

    let asked = false;
    it.animate = t => {
        if (!asked) { // look for a photo the first time you come near
            asked = true;
            const load = (file, better) => {
                const image = new Image();
                image.onload = () => {
                    if (!better && photo) return; // a real photo got here first
                    photo = image;
                    draw(face.image.getContext('2d'), 400, 540);
                    face.needsUpdate = true;
                };
                image.src = base + file;
            };
            if (!['gossip', 'revival', 'dogs'].includes(p.id)) load('portraits/' + p.id + '.svg', false);
            load('photos/' + p.id + '.jpg', true);
        }
        for (const move of moves) move(t);
    };
    return it;
}
