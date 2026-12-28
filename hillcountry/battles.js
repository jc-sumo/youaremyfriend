// A small contest for each character. Every one uses only taps, holds and drags.
// To change the difficulty, edit the numbers in GAMES (need = points to win).
const TAU = Math.PI * 2;
const INK = '#fff8e6', GOLD = '#f1cd86', RED = '#e2553f', DIM = 'rgba(255,248,230,0.28)', GREEN = '#a8d86a';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = list => list[Math.random() * list.length | 0];
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Drawing helpers. The board runs from -1 to 1 in both directions
function brush(g) {
    // Light from the upper left, over anything solid and big enough to notice
    const solid = c => c[0] === '#';
    const shade = (x, y, r) => {
        const q = g.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r * 1.25);
        q.addColorStop(0, 'rgba(255,250,230,0.42)'); q.addColorStop(0.45, 'rgba(255,250,230,0)'); q.addColorStop(1, 'rgba(10,4,20,0.5)');
        g.fillStyle = q; g.fill();
    };
    const b = {
        circle(x, y, r, color, line) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); if (line) { g.strokeStyle = color; g.lineWidth = line; g.stroke(); } else {
            if (r > 0.035 && solid(color)) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.save(); g.translate(0.012, 0.022); g.fill(); g.restore(); g.beginPath(); g.arc(x, y, r, 0, TAU); }
            g.fillStyle = color; g.fill(); if (r > 0.035 && solid(color)) shade(x, y, r);
        } },
        box(x, y, w, h, color, line) { if (line) { g.strokeStyle = color; g.lineWidth = line; g.strokeRect(x - w / 2, y - h / 2, w, h); } else {
            const small = Math.min(w, h);
            if (small < 0.05 || !g.roundRect) { g.fillStyle = color; g.fillRect(x - w / 2, y - h / 2, w, h); return; }
            const r = Math.min(0.035, small * 0.2);
            if (solid(color)) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(x - w / 2 + 0.01, y - h / 2 + 0.022, w, h, r); g.fill(); }
            g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r); g.fillStyle = color; g.fill();
            if (!solid(color)) return;
            const q = g.createLinearGradient(0, y - h / 2, 0, y + h / 2);
            q.addColorStop(0, 'rgba(255,250,230,0.24)'); q.addColorStop(0.3, 'rgba(255,250,230,0)'); q.addColorStop(1, 'rgba(10,4,20,0.26)');
            g.fillStyle = q; g.fill();
        } },
        line(x1, y1, x2, y2, color, width = 0.03) { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); },
        poly(points, color) { g.fillStyle = color; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
            if (!solid(color)) return;
            const ys = points.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys);
            if (hi - lo < 0.05) return;
            const q = g.createLinearGradient(0, lo, 0, hi);
            q.addColorStop(0, 'rgba(255,250,230,0.28)'); q.addColorStop(0.4, 'rgba(255,250,230,0)'); q.addColorStop(1, 'rgba(10,4,20,0.35)');
            g.fillStyle = q; g.fill();
        },
        arc(x, y, r, from, to, color, width) { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'butt'; g.beginPath(); g.arc(x, y, r, from, to); g.stroke(); },
        text(s, x, y, size, color = INK, max) { // drawn large and scaled down, because tiny font sizes are unreliable
            g.save(); g.translate(x, y); g.scale(size / 40, size / 40); g.fillStyle = color; g.font = 'bold 40px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 0, max ? max * 40 / size : undefined); g.restore();
        },
        eye(x, y, r, open, color = INK) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, r, Math.max(0.012, r * 0.6 * open), 0, 0, TAU); g.fill(); if (open > 0.3) b.circle(x, y, r * 0.32, '#8e2430'); },
        flower(x, y, r, color) { for (let i = 0; i < 6; i++) b.circle(x + Math.cos(i * TAU / 6) * r * 0.6, y + Math.sin(i * TAU / 6) * r * 0.6, r * 0.42, color); b.circle(x, y, r * 0.34, GOLD); },
        shape(kind, x, y, r, color) {
            if (kind === 0) b.circle(x, y, r, color);
            else if (kind === 1) b.box(x, y, r * 1.7, r * 1.7, color);
            else if (kind === 2) b.poly([[x, y - r * 1.15], [x + r * 1.1, y + r * 0.8], [x - r * 1.1, y + r * 0.8]], color);
            else if (kind === 3) b.poly([[x, y - r * 1.25], [x + r * 0.95, y], [x, y + r * 1.25], [x - r * 0.95, y]], color);
            else if (kind === 4) b.poly(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? r * 0.5 : r * 1.2; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), color);
            else { b.box(x, y, r * 2.1, r * 0.7, color); b.box(x, y, r * 0.7, r * 2.1, color); }
        }
    };
    return b;
}

// ---- The rules. Each returns { step, draw, tap } and calls a.hit() or a.miss() ----
// a.p is where the finger is, a.down is whether it is touching, a.score is points so far

// Things appear; tap the bad ones, leave the good ones
const swat = ({ falling, every, stay, drawBad, drawGood, goodChance = 0 }) => a => {
    const things = [];
    let wait = 0.4;
    return {
        step(dt) {
            if ((wait -= dt) <= 0) { wait = every * (0.75 + Math.random() * 0.5) * (1 - a.score * 0.025); things.push({ x: Math.random() * 1.5 - 0.75, y: falling ? -1.1 : Math.random() * 1.3 - 0.65, t: 0, good: Math.random() < goodChance, spin: Math.random() * 6 }); }
            for (const o of [...things]) {
                o.t += dt;
                if (falling) o.y += dt * (0.62 + a.score * 0.035);
                if (falling ? o.y > 0.98 : o.t > stay) { things.splice(things.indexOf(o), 1); if (!o.good) a.miss(); }
            }
        },
        tap(x, y) {
            const o = things.find(q => Math.hypot(q.x - x, q.y - y) < 0.27);
            if (!o) return;
            things.splice(things.indexOf(o), 1);
            if (o.good) a.miss(); else a.hit();
        },
        draw(b) { if (falling) b.line(-0.95, 0.98, 0.95, 0.98, GOLD); for (const o of things) (o.good ? drawGood : drawBad)(b, o); }
    };
};

const GAMES = {
    // ===== Scenes between the characters =====
    cotton: { button: 'Pick cotton', rule: 'Hold and drag to pick the white. Mind the burrs. Beat the sun.', need: 34, won: 'The sack is full. The price fell while you were picking.', make: a => {
        const plants = Array.from({ length: 30 }, (_, i) => ({ x: (i % 6 - 2.5) * 0.33, y: (Math.floor(i / 6) - 2) * 0.34 + 0.12, t: Math.random() * -2.5, burr: false }));
        let sun = 0, safe = 0;
        return {
            step(dt) {
                sun += dt / 34; safe -= dt;
                if (sun >= 1) return a.lose();
                for (const o of plants) {
                    o.t += dt;
                    if (o.burr ? o.t > 2.6 : o.t > 6) { o.t = -0.5 - Math.random() * 1.6; o.burr = false; }
                    else if (o.t > 0 && !o.set) { o.set = true; o.burr = Math.random() < 0.24; }
                    if (o.t < 0) o.set = false;
                    if (!a.down || o.t < 0.12 || Math.hypot(o.x - a.p.x, o.y - a.p.y) > 0.13) continue;
                    if (!o.burr) { a.hit(); o.t = -1 - Math.random() * 2.2; } else if (safe <= 0 && o.t > 0.45) { a.miss(); safe = 0.9; o.t = -1.5; }
                }
            },
            draw(b) {
                b.circle(-0.85 + sun * 1.7, -0.8 - Math.sin(sun * Math.PI) * 0.1, 0.09, sun > 0.75 ? RED : GOLD);
                for (const o of plants) { b.line(o.x, o.y + 0.13, o.x, o.y, '#6f7a3a', 0.025); if (o.t <= 0) b.circle(o.x, o.y, 0.03, '#6f7a3a'); else if (o.burr) { for (let i = 0; i < 8; i++) b.line(o.x, o.y, o.x + Math.cos(i * TAU / 8) * 0.1, o.y + Math.sin(i * TAU / 8) * 0.1, '#b5743a', 0.022); b.circle(o.x, o.y, 0.05, '#7a4520'); } else { const r = Math.min(1, o.t * 6) * 0.055; for (const [q, w] of [[-1, 0], [1, 0], [0, -1], [0, 0.7]]) b.circle(o.x + q * 0.04, o.y + w * 0.04, r, INK); } }
                if (a.down) b.circle(a.p.x, a.p.y, 0.13, safe > 0 ? RED : GOLD, 0.02);
            }
        };
    } },

    road: { button: 'Join the gang', rule: 'Hold to dig the mounds. Let go before the rocks.', need: 14, won: 'One mile done. It is not paved. Nothing is.', make: a => {
        const road = [];
        let x = 0, end = 1.4, blade = 0;
        const more = () => { while (end < x + 2.6) { const rock = Math.random() < 0.42 && road.length && !road[road.length - 1].rock; const w = rock ? 0.16 : 0.24 + Math.random() * 0.14; road.push({ at: end, w, rock, left: 1 }); end += w + 0.3 + Math.random() * 0.4; } };
        return {
            step(dt) {
                x += dt * (0.66 + a.score * 0.022); more(); blade += ((a.down ? 1 : 0) - blade) * Math.min(1, dt * 13);
                while (road.length && road[0].at + road[0].w < x - 1.4) road.shift();
                for (const o of road) { if (x < o.at || x > o.at + o.w || o.done || blade < 0.6) continue; if (o.rock) { o.done = true; a.miss(); } else if ((o.left -= dt * 9) <= 0) { o.done = true; a.hit(); } }
            },
            draw(b) {
                more(); b.box(0, 0.62, 2, 0.7, '#7a5a3a');
                for (const o of road) { const c = o.at + o.w / 2 - x; if (o.rock) b.poly([[c - 0.09, 0.27], [c - 0.05, 0.1], [c + 0.05, 0.08], [c + 0.1, 0.27]], '#c9c2b4'); else if (!o.done) b.poly([[c - o.w / 2, 0.27], [c, 0.27 - 0.17 * Math.max(0.3, o.left)], [c + o.w / 2, 0.27]], '#a87c4a'); }
                const y = blade * 0.1; b.poly([[-0.3, 0.02 + y], [0.02, 0.1 + y], [0, 0.18 + y], [-0.32, 0.18 + y]], GOLD); b.line(-0.3, 0.03 + y, -0.62, -0.28, INK, 0.03);
                for (let i = 0; i < 4; i++) { const m = 0.35 + (i % 2) * 0.3 + (i > 1 ? 0.06 : 0), up = i > 1 ? -0.1 : 0, k = Math.sin(x * 14 + i * 2) * 0.05; b.box(m, 0.0 + up, 0.22, 0.12, '#b59a7c'); b.circle(m + 0.14, -0.07 + up, 0.05, '#b59a7c'); b.line(m + 0.13, -0.1 + up, m + 0.12, -0.2 + up, '#b59a7c', 0.022); b.line(m - 0.07, 0.05 + up, m - 0.07 + k, 0.24 + up, '#b59a7c', 0.025); b.line(m + 0.07, 0.05 + up, m + 0.07 - k, 0.24 + up, '#b59a7c', 0.025); }
            }
        };
    } },

    college: { button: 'Join the club', rule: 'Tap to win a student over. Put two beside a rival to flip him.', need: 1, won: 'The White Stars have the votes. Nobody can say how.', make: a => {
        const n = 5, cell = Array(n * n).fill(0);
        let turn = 1, wait = 0;
        const near = i => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [i % n + x, Math.floor(i / n) + y]).filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n).map(([x, y]) => x + y * n);
        const flips = (i, who) => near(i).filter(j => cell[j] === -who && near(j).filter(k => cell[k] === who || k === i).length >= 2);
        const put = (i, who) => { const f = flips(i, who); cell[i] = who; f.forEach(j => { cell[j] = who; }); };
        const over = () => { if (cell.includes(0)) return false; if (cell.filter(c => c > 0).length > n * n / 2) a.hit(); else a.lose(); return true; };
        return {
            step(dt) { if (turn > 0 || (wait -= dt) > 0) return; const free = cell.map((c, i) => (c ? -1 : i)).filter(i => i >= 0); if (free.length) put(Math.random() < 0.5 ? pick(free) : free.sort((x, y) => flips(y, -1).length - flips(x, -1).length)[0], -1); turn = 1; over(); },
            tap(x, y) { if (turn < 0) return; const c = Math.floor((x + 0.95) / 0.38), r = Math.floor((y + 0.95) / 0.38), i = c + r * n; if (c < 0 || r < 0 || c >= n || r >= n || cell[i]) return; put(i, 1); if (!over()) { turn = -1; wait = 0.4; } },
            draw(b) { cell.forEach((c, i) => { const x = (i % n - 2) * 0.38, y = (Math.floor(i / n) - 2) * 0.38; b.box(x, y, 0.35, 0.35, c > 0 ? '#2f4a6b' : c < 0 ? '#b8a888' : 'rgba(255,248,230,0.1)'); if (c) b.shape(4, x, y, 0.1, c > 0 ? INK : '#1a1215'); else b.circle(x, y, 0.045, DIM); }); }
        };
    } },

    courting: { button: 'Go courting', rule: 'Drag to bring her flowers. Stay out of her father\'s lamp.', need: 6, won: 'She likes you. Her father has lent the new Ford to the other fellow.', make: a => {
        const me = { x: 0, y: 0.8 };
        let turn = 0.5, way = 1, wait = 2, safe = 1.2, spot;
        const deal = () => { do { const q = Math.random() * TAU, r = 0.45 + Math.random() * 0.42; spot = { x: Math.cos(q) * r, y: Math.sin(q) * r }; } while (Math.hypot(spot.x - me.x, spot.y - me.y) < 0.6); };
        deal();
        const lit = () => Math.hypot(me.x, me.y) > 0.16 && Math.abs(Math.atan2(Math.sin(Math.atan2(me.y, me.x) - turn), Math.cos(Math.atan2(me.y, me.x) - turn))) < 0.3;
        return {
            step(dt) {
                const dx = a.p.x - me.x, dy = a.p.y - me.y, d = Math.hypot(dx, dy) || 1, go = Math.min(d, dt * 1.05); me.x += dx / d * go; me.y += dy / d * go;
                turn += way * dt * (0.85 + a.score * 0.07); safe -= dt;
                if ((wait -= dt) <= 0) { wait = 1.6 + Math.random() * 2.6; way = -way; }
                if (safe <= 0 && lit()) { a.miss(); safe = 1.3; }
                if (Math.hypot(spot.x - me.x, spot.y - me.y) < 0.13) { a.hit(); deal(); }
            },
            draw(b, g) { g.fillStyle = 'rgba(255,226,140,0.34)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1.35, turn - 0.3, turn + 0.3); g.closePath(); g.fill(); b.box(0, 0.02, 0.22, 0.2, '#8a6a43'); b.poly([[-0.16, -0.07], [0, -0.22], [0.16, -0.07]], '#5b3b21'); b.circle(0, 0.02, 0.05, '#ffe28c'); b.flower(spot.x, spot.y, 0.1, '#e8a0c0'); b.circle(me.x, me.y, 0.075, safe > 0 ? DIM : INK); b.box(me.x, me.y - 0.08, 0.2, 0.025, '#d8c7a0'); b.box(me.x, me.y - 0.115, 0.1, 0.06, '#d8c7a0'); }
        };
    }, drag: true },

    little: { button: 'Work the room', rule: 'Drag to shake every hand. Dodge the talkers.', need: 16, won: 'Mister Speaker. It is a very small congress.', make: a => {
        const me = { x: 0, y: 0 }, folk = Array.from({ length: 16 }, (_, i) => ({ x: Math.random() * 1.7 - 0.85, y: Math.random() * 1.7 - 0.85, vx: Math.random() * 0.24 - 0.12, vy: Math.random() * 0.24 - 0.12, shake: 0 }));
        const bores = [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9]].map(([x, y]) => ({ x, y }));
        let safe = 1;
        return {
            step(dt) {
                const dx = a.p.x - me.x, dy = a.p.y - me.y, d = Math.hypot(dx, dy) || 1, go = Math.min(d, dt * 1.25); me.x += dx / d * go; me.y += dy / d * go; safe -= dt;
                for (const o of folk) { o.x += o.vx * dt; o.y += o.vy * dt; if (Math.abs(o.x) > 0.9) o.vx = -Math.sign(o.x) * Math.abs(o.vx); if (Math.abs(o.y) > 0.9) o.vy = -Math.sign(o.y) * Math.abs(o.vy); if (!o.done && Math.hypot(o.x - me.x, o.y - me.y) < 0.16 && (o.shake += dt * 4) >= 1) { o.done = true; a.hit(); } }
                bores.forEach((o, i) => { const q = me.x - o.x + Math.sin(i * 2) * 0.1, w = me.y - o.y + Math.cos(i * 2) * 0.1, l = Math.hypot(q, w) || 1, v = 0.2 + i * 0.05 + a.score * 0.006; o.x += q / l * v * dt; o.y += w / l * v * dt; if (safe <= 0 && Math.hypot(me.x - o.x, me.y - o.y) < 0.15) { a.miss(); safe = 1.4; } if (safe > 0.9) { o.x -= q / l * dt * 1.4; o.y -= w / l * dt * 1.4; } });
            },
            draw(b) { for (const o of folk) { b.circle(o.x, o.y, 0.07, o.done ? GOLD : '#7f94a8'); if (o.done) b.shape(4, o.x, o.y, 0.03, '#5a4128'); else if (o.shake) b.circle(o.x, o.y, 0.1, GOLD, 0.02); } for (const o of bores) { b.circle(o.x, o.y, 0.09, RED); for (let i = 0; i < 3; i++) b.box(o.x + 0.17, o.y - 0.13 + i * 0.045, 0.13 - (i % 2) * 0.04, 0.02, RED); } b.circle(me.x, me.y, 0.09, safe > 0 ? DIM : INK); b.box(me.x, me.y - 0.09, 0.24, 0.03, '#d8c7a0'); b.box(me.x, me.y - 0.13, 0.12, 0.07, '#d8c7a0'); }
        };
    }, drag: true },

    early: { button: 'Count votes', rule: 'They want numbers. Stall, then tap to give up one box. Last until midnight.', need: 10, won: 'You reported last. That is the whole trick.', make: a => {
        let boxes = 8, push = 0, clock = 0, theirs = 0;
        return {
            step(dt) { push += dt / 3.7; clock += dt; if (clock > (a.score + 1) * 3) a.hit(); if (push >= 1) { a.miss(); push = 0; theirs++; } },
            tap() { if (boxes > 0 && push > 0.08) { boxes--; push = 0; } },
            draw(b) { b.circle(0, -0.52, 0.3, INK, 0.035); const q = clamp(clock / 30, 0, 1) * TAU - Math.PI / 2 - TAU * 0.0; b.line(0, -0.52, Math.cos(q) * 0.23, -0.52 + Math.sin(q) * 0.23, GOLD, 0.035); b.circle(0, -0.82, 0.03, RED); b.box(0, 0.1, 1.7, 0.2, DIM); b.box(-0.85 + push * 0.85, 0.1, push * 1.7, 0.2, push > 0.78 ? RED : GOLD); b.text(push > 0.78 ? 'Tell them something' : 'Dallas is calling', 0, 0.1, 0.12, push > 0.45 ? '#1a1215' : INK); for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 0.23; b.box(x, 0.55, 0.19, 0.24, i < boxes ? '#8a6a43' : 'rgba(255,248,230,0.08)'); if (i < boxes) b.box(x, 0.46, 0.1, 0.02, '#120c06'); } b.text(boxes ? 'Boxes left' : 'Nothing left to report', 0, 0.82, 0.12); }
        };
    } },

    phones: { button: 'Answer the phones', rule: 'Hold a phone to keep it sweet. Headlights? Let go of everything.', need: 10, won: 'You kept every story straight. Lady Bird knew anyway.', make: a => {
        const lines = [[-0.48, -0.36], [0.48, -0.36], [-0.48, 0.36], [0.48, 0.36]].map(([x, y], i) => ({ x, y, left: 1 - i * 0.12, rate: 0.085 + i * 0.012 }));
        let t = 0, car = 6, held = 0;
        return {
            step(dt) {
                t += dt; car -= dt; if (t > (a.score + 1) * 3.2) a.hit();
                const home = car < 0;
                if (car < -1.6) { car = 5 + Math.random() * 3.5; held = 0; }
                if (home && a.down && car < -0.3 && !held) { held = 1; a.miss(); }
                for (const o of lines) { if (!home) o.left -= o.rate * dt * (1 + a.score * 0.05); if (a.down && Math.hypot(o.x - a.p.x, o.y - a.p.y) < 0.36) o.left = Math.min(1, o.left + dt * 0.85); if (o.left <= 0) { a.miss(); o.left = 0.6; } }
            },
            draw(b, g) {
                for (const o of lines) { const ring = o.left < 0.35 ? Math.sin(t * 40) * 0.02 : 0; b.arc(o.x, o.y, 0.3, -Math.PI / 2, -Math.PI / 2 + TAU * o.left, o.left < 0.35 ? RED : GREEN, 0.045); b.box(o.x, o.y + 0.07, 0.24, 0.13, '#e0d4c0'); b.circle(o.x, o.y + 0.07, 0.05, '#7a2f3a'); b.box(o.x + ring, o.y - 0.06, 0.34, 0.055, '#e0d4c0'); b.box(o.x - 0.14 + ring, o.y - 0.03, 0.07, 0.07, '#e0d4c0'); b.box(o.x + 0.14 + ring, o.y - 0.03, 0.07, 0.07, '#e0d4c0'); }
                if (car < 1.1) { const v = clamp(1.1 - car, 0, 1); g.fillStyle = `rgba(255,240,180,${car < 0 ? 0.5 : v * 0.3})`; g.fillRect(-1, -1, 2, 2); b.circle(-0.22, 0, 0.06 + v * 0.07, '#fffbe0'); b.circle(0.22, 0, 0.06 + v * 0.07, '#fffbe0'); b.text(car < 0 ? 'Hands off' : 'A car', 0, -0.82, 0.16, '#1a1215'); }
            }
        };
    } },

    rolls: { button: 'Fill in the rolls', rule: 'Tap the names in alphabetical order. Hurry.', need: 5, won: 'Two hundred neat names. Suspiciously neat.', make: a => {
        const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
        let names, order, at, left;
        const deal = () => { names = shuffle(A).slice(0, 6); order = [...names].sort(); at = 0; left = 11 - a.score * 0.9; };
        deal();
        return {
            step(dt) { if ((left -= dt) <= 0) { a.miss(); deal(); } },
            tap(x, y) { const c = Math.floor((x + 0.93) / 0.62), r = y < -0.05 ? 0 : 1, i = c + r * 3; if (c < 0 || c > 2 || y > 0.72 || y < -0.85) return; const k = order.indexOf(names[i]); if (k < at) return; if (k > at) { a.miss(); deal(); } else if (++at === 6) { a.hit(); deal(); } },
            draw(b) { names.forEach((q, i) => { const x = (i % 3 - 1) * 0.62, y = i < 3 ? -0.45 : 0.32, done = order.indexOf(q) < at; b.box(x, y, 0.56, 0.68, done ? '#4a4030' : '#f6edd4'); b.text(q, x, y - 0.04, 0.4, done ? '#8a7a58' : '#26324a'); b.line(x - 0.2, y + 0.22, x + 0.2, y + 0.22, '#b9ad90', 0.015); if (done) b.line(x - 0.18, y + 0.17, x + 0.18, y + 0.1, '#7f94d8', 0.03); }); b.line(-0.9, 0.86, -0.9 + 1.8 * clamp(left / 11, 0, 1), 0.86, GOLD, 0.04); }
        };
    } },

    whip: { button: 'Count heads', rule: 'See what each senator wants. Tap the match.', need: 18, won: 'Seventy one to twenty nine. The bill can come to a vote.', make: a => {
        const paints = [INK, GOLD, RED, GREEN, '#6b9ad8', '#c88ad8'];
        let want, offers, left, tint;
        const deal = () => { offers = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3); want = pick(offers); left = 1; tint = [0, 1, 2, 3].map(() => pick(paints)); };
        deal();
        return {
            step(dt) { if ((left -= dt / (3.4 - a.score * 0.08)) <= 0) { a.miss(); deal(); } },
            tap(x, y) { if (y < 0.2) return; const i = clamp(Math.floor((x + 0.93) / 0.62), 0, 2); if (offers[i] === want) a.hit(); else a.miss(); deal(); },
            draw(b) { b.box(0, -0.12, 0.62, 0.34, '#2b2f3c'); b.circle(0, -0.48, 0.2, '#d8b898'); b.circle(-0.07, -0.5, 0.025, '#1a1215'); b.circle(0.07, -0.5, 0.025, '#1a1215'); b.line(-0.06, -0.39, 0.06, -0.39, '#1a1215', 0.02); b.circle(0.55, -0.62, 0.25, 'rgba(255,248,230,0.16)'); b.circle(0.29, -0.5, 0.04, 'rgba(255,248,230,0.16)'); b.shape(want, 0.55, -0.62, 0.13, tint[3]); offers.forEach((o, i) => { b.box((i - 1) * 0.62, 0.56, 0.56, 0.56, 'rgba(255,248,230,0.12)'); b.shape(o, (i - 1) * 0.62, 0.56, 0.15, tint[i]); }); b.line(-0.9, 0.95, -0.9 + 1.8 * Math.max(0, left), 0.95, GOLD, 0.03); }
        };
    } },

    // ===== Contests with the characters =====
    samjr: { button: 'Face him', rule: 'Tap the bottles before they land.', need: 12, won: 'The table is clear. For tonight.', make: swat({ falling: true, every: 0.95, drawBad: (b, o) => { b.box(o.x, o.y, 0.17, 0.27, '#c97a2a'); b.box(o.x, o.y - 0.2, 0.07, 0.16, '#c97a2a'); b.box(o.x, o.y + 0.02, 0.17, 0.11, INK); } }) },

    rebekah: { button: 'Face her', rule: 'Watch the order. Say it back.', need: 3, won: 'She nods. You may leave the table.', make: a => {
        const spots = [[0, -0.62], [0.62, 0], [0, 0.62], [-0.62, 0]], colors = ['#6b9ad8', GOLD, RED, GREEN];
        let order, at, t, showing, lit = -1, glow = 0;
        const deal = () => { order = Array.from({ length: a.score + 3 }, () => Math.random() * 4 | 0); at = 0; t = -0.6; showing = true; };
        deal();
        return {
            step(dt) { glow -= dt; if (glow <= 0) lit = -1; if (!showing) return; t += dt; const i = Math.floor(t / 0.62); if (i >= order.length) showing = false; else if (t >= 0 && t % 0.62 < 0.42) { lit = order[i]; glow = 0.05; } },
            tap(x, y) {
                if (showing) return;
                const i = spots.findIndex(([q, w]) => Math.hypot(q - x, w - y) < 0.36);
                if (i < 0) return;
                lit = i; glow = 0.2;
                if (order[at] !== i) { a.miss(); deal(); } else if (++at === order.length) { a.hit(); deal(); t = -1; }
            },
            draw(b) { spots.forEach(([x, y], i) => { b.circle(x, y, 0.29, colors[i] + (lit === i ? '' : '55')); if (lit === i) b.circle(x, y, 0.34, INK, 0.03); }); b.text(showing ? 'Listen' : 'Now you', 0, 0, 0.15); }
        };
    } },

    gossip: { button: 'Face them', rule: 'Hold to sneak past. Let go when they look.', need: 1, won: 'You made it past the porch.', make: a => {
        let go = 0, open = 0, t = 0, next = 1.6, looking = false, grace = 0;
        return {
            step(dt) {
                t += dt;
                if (t > next) { looking = !looking; t = 0; next = looking ? 0.9 + Math.random() * 0.9 : 0.9 + Math.random() * 1.5; grace = 0.38; }
                grace -= dt;
                open += ((looking ? 1 : t > next - 0.3 ? 0.25 : 0) - open) * Math.min(1, dt * 14);
                if (a.down) { if (looking && grace <= 0) { a.miss(); go = Math.max(0, go - 0.15); looking = false; t = 0; next = 1.2; } else go += dt * 0.115; }
                if (go >= 1) a.hit();
            },
            draw(b) { for (let i = 0; i < 9; i++) b.eye(((i % 3) - 1) * 0.6, -0.75 + Math.floor(i / 3) * 0.42, 0.2, open); b.line(-0.85, 0.72, 0.85, 0.72, DIM, 0.05); b.line(-0.85, 0.72, -0.85 + go * 1.7, 0.72, GOLD, 0.05); b.circle(-0.85 + go * 1.7, 0.72, 0.09, looking && a.down ? RED : INK); }
        };
    } },

    boy: { button: 'Help him', rule: 'Tap when the shout is at its loudest.', need: 5, won: 'A door opens. His father comes out, annoyed.', make: a => {
        let t = 0;
        const loud = () => Math.abs(Math.sin(t * (1.7 + a.score * 0.28))), zone = () => 0.84 + a.score * 0.015;
        return { step(dt) { t += dt; }, tap() { if (loud() > zone()) a.hit(); else a.miss(); }, draw(b) { const v = loud(); for (let i = 0; i < 6; i++) b.arc(-0.75, 0, 0.25 + i * 0.25, -0.75, 0.75, i / 6 < v ? (v > zone() ? GREEN : INK) : DIM, 0.07); b.circle(-0.75, 0, 0.12, GOLD); } };
    } },

    revival: { button: 'Go under', rule: 'Hold your breath. Come up inside the light.', need: 4, won: 'Washed. The neighbors approve, briefly.', make: a => {
        let air = 0, low = 0.55, was = false;
        const wide = () => 0.2 - a.score * 0.025;
        return {
            step(dt) {
                if (a.down) { air += dt * (0.42 + a.score * 0.07); if (air > 1) { a.miss(); air = 0; a.down = false; was = false; } else was = true; }
                else if (was) { was = false; if (air > low && air < low + wide()) a.hit(); else if (air > 0.08) a.miss(); air = 0; low = 0.3 + Math.random() * 0.45; }
            },
            draw(b) { const y = v => 0.85 - v * 1.7; b.box(0, 0, 0.62, 1.7, 'rgba(90,170,200,0.25)'); b.box(0, y(low + wide() / 2), 0.62, wide() * 1.7, 'rgba(255,240,170,0.75)'); b.box(0, (0.85 + y(air)) / 2, 0.62, air * 1.7, 'rgba(110,200,230,0.85)'); b.circle(0, y(air), 0.12, INK); }
        };
    } },

    ladybird: { button: 'Face her', rule: 'He keeps proposing. Dodge the rings for ten weeks.', need: 10, won: 'Ten weeks. All right, then. Yes.', make: a => {
        const rings = [];
        let week = 0, wait = 0.6, safe = 0;
        return {
            step(dt) {
                week += dt; safe -= dt;
                if (week > 1.45) { week = 0; a.hit(); }
                if ((wait -= dt) <= 0) { wait = 0.78 - a.score * 0.035; const s = Math.random() * TAU, x = Math.cos(s) * 1.25, y = Math.sin(s) * 1.25, d = Math.hypot(a.p.x - x, a.p.y - y) || 1, v = 0.62 + a.score * 0.04; rings.push({ x, y, vx: (a.p.x - x) / d * v, vy: (a.p.y - y) / d * v }); }
                for (const o of [...rings]) { o.x += o.vx * dt; o.y += o.vy * dt; if (Math.hypot(o.x, o.y) > 1.5) rings.splice(rings.indexOf(o), 1); else if (safe <= 0 && Math.hypot(o.x - a.p.x, o.y - a.p.y) < 0.17) { rings.splice(rings.indexOf(o), 1); a.miss(); safe = 0.8; } }
            },
            draw(b) { for (const o of rings) { b.circle(o.x, o.y, 0.1, GOLD, 0.04); b.shape(3, o.x, o.y - 0.13, 0.05, INK); } b.circle(a.p.x, a.p.y, 0.09, safe > 0 ? INK : RED); b.text('Week ' + (a.score + 1), 0, -0.92, 0.12, DIM); }
        };
    }, drag: true },

    fdr: { button: 'Face him', rule: 'Hold to raise the net. Keep it on the fish.', need: 1, won: 'A good catch. He introduces you around.', make: a => {
        let y = 0.4, v = 0, fish = 0, goal = 0, t = 0, reel = 0.3, wait = 0;
        return {
            step(dt) {
                t += dt; v += (a.down ? -3.2 : 2.6) * dt; v *= 1 - dt * 1.6; y += v * dt;
                if (y > 0.65) { y = 0.65; v = -v * 0.25; } if (y < -0.65) { y = -0.65; v = 0; }
                if ((wait -= dt) <= 0) { wait = 0.8 + Math.random() * 1.1; goal = Math.random() * 1.4 - 0.7; }
                fish += (goal - fish) * dt * 1.5;
                reel += (Math.abs(fish - y) < 0.29 ? 0.105 : -0.075) * dt;
                if (reel >= 1) a.hit(); if (reel <= 0) { a.miss(); reel = 0.3; }
            },
            draw(b) { b.box(-0.1, 0, 0.42, 1.85, 'rgba(90,170,200,0.25)'); b.box(-0.1, y, 0.42, 0.56, 'rgba(168,216,106,0.55)'); b.circle(-0.1, fish, 0.09, GOLD); b.poly([[-0.17, fish], [-0.3, fish - 0.08], [-0.3, fish + 0.08]], GOLD); b.box(0.55, 0, 0.14, 1.85, DIM); b.box(0.55, 0.925 - reel * 0.925, 0.14, reel * 1.85, GREEN); }
        };
    } },

    alice: { button: 'Face her', rule: 'You are the reflection. Everything is backward.', need: 8, won: 'The glass clears. She was right about the war.', make: a => {
        let s, left;
        const deal = () => { s = { x: Math.random() * 1.6 - 0.8, y: Math.random() * 1.6 - 0.8, k: Math.random() * 5 | 0 }; left = 3.6 - a.score * 0.12; };
        deal();
        return {
            step(dt) { if (Math.hypot(-a.p.x - s.x, a.p.y - s.y) < 0.17) { a.hit(); deal(); } else if ((left -= dt) <= 0) { a.miss(); deal(); } },
            draw(b) { b.line(0, -1, 0, 1, DIM, 0.015); b.circle(a.p.x, a.p.y, 0.08, DIM, 0.02); b.circle(-a.p.x, a.p.y, 0.1, INK); b.shape(3, s.x, s.y, 0.1, '#8fe0d0'); b.arc(s.x, s.y, 0.2, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left / 3.6, 0, 1), '#8fe0d0', 0.025); }
        };
    }, drag: true },

    coke: { button: 'Face him', rule: 'He is in no hurry. Tap slowly, on the beat.', need: 10, won: 'He tips his hat. He still wants a recount.', make: a => {
        const beat = 1.05;
        let t = 0, done = false;
        return {
            step(dt) { t += dt; if (t > beat * 1.2) { if (!done && a.score) a.miss(); t -= beat; done = false; } },
            tap() { if (done) return a.miss(); if (Math.abs(t - beat) < 0.2) { a.hit(); done = true; } else a.miss(); },
            draw(b) { const d = clamp((beat - t) / beat, -0.2, 1); b.circle(0, 0, 0.3, a.flash > 0 ? GREEN : '#7a5c3a'); b.circle(0, 0, 0.3, INK, 0.03); b.circle(0, 0, 0.3 + Math.max(0, d) * 0.65, GOLD, 0.035); }
        };
    } },

    parr: { button: 'Face him', rule: 'He is still counting. Stop him near 87.', need: 3, won: 'Eighty seven. That will do.', make: a => {
        let n = 0, wait = 0.6, held = 0;
        return {
            step(dt) { if (held > 0) { held -= dt; if (held <= 0) n = 0; return; } if ((wait -= dt) > 0) return; n += dt * (26 + a.score * 9); if (n > 108) { a.miss(); n = 0; wait = 0.6; } },
            tap() { if (held > 0 || n < 5) return; held = 0.8; if (Math.abs(n - 87) <= 5) a.hit(); else a.miss(); },
            draw(b) { b.box(0, 0.05, 1.3, 0.95, '#5a4128'); b.box(0, -0.42, 0.7, 0.06, '#120c06'); const v = Math.floor(n); b.text(String(v), 0, 0.08, 0.6, Math.abs(v - 87) <= 5 ? GREEN : INK); for (let i = 0; i < 4; i++) { const f = (n * 0.05 + i / 4) % 1; if (held <= 0) b.box(Math.sin(i * 9) * 0.25, -0.95 + f * 0.5, 0.2, 0.12, INK); } }
        };
    } },

    helen: { button: 'Face her', rule: 'Remember the mask with the star. Follow it.', need: 3, won: 'The real one takes a bow.', make: a => {
        let slots, star, t, moves, swap;
        const deal = () => { slots = [0, 1, 2]; star = Math.random() * 3 | 0; t = 0; moves = 4 + a.score * 2; swap = null; };
        deal();
        const xOf = m => { const now = slots.indexOf(m); if (!swap || !swap.includes(m)) return (now - 1) * 0.62; const from = slots.indexOf(swap.find(q => q !== m)), f = clamp(t / swap.time, 0, 1), e = f * f * (3 - 2 * f); return ((from + (now - from) * e) - 1) * 0.62; };
        return {
            step(dt) {
                t += dt;
                if (moves > 0 && t > (swap ? swap.time : 1.3)) { t = 0; moves--; const [i, j] = shuffle([0, 1, 2]); [slots[i], slots[j]] = [slots[j], slots[i]]; swap = [slots[i], slots[j]]; swap.time = 0.5 - a.score * 0.07; }
                else if (moves === 0 && swap && t > swap.time) swap = null;
            },
            tap(x, y) { if (moves > 0 || swap || Math.abs(y) > 0.6) return; const m = [0, 1, 2].find(q => Math.abs(xOf(q) - x) < 0.3); if (m === undefined) return; if (m === star) a.hit(); else a.miss(); deal(); },
            draw(b) { for (let m = 0; m < 3; m++) { const x = xOf(m), y = swap && swap[0] === m ? Math.sin(clamp(t / swap.time, 0, 1) * Math.PI) * -0.28 : swap && swap[1] === m ? Math.sin(clamp(t / swap.time, 0, 1) * Math.PI) * 0.28 : 0; b.circle(x, y, 0.25, INK); b.circle(x - 0.09, y - 0.05, 0.045, '#1a1215'); b.circle(x + 0.09, y - 0.05, 0.045, '#1a1215'); b.arc(x, y + 0.02, 0.12, 0.4, Math.PI - 0.4, '#b8243a', 0.03); if (!swap && moves > 0 && m === star) b.shape(4, x, y - 0.17, 0.08, GOLD); } if (!moves && !swap) b.text('Which one?', 0, -0.62, 0.15); }
        };
    } },

    rayburn: { button: 'Face him', rule: 'Do not move until the gavel falls. Then tap.', need: 5, won: 'So ordered.', make: a => {
        let t = 0, fall = 1.5, down = false;
        const reset = () => { t = 0; fall = 1 + Math.random() * 2.4; down = false; };
        return {
            step(dt) { t += dt; if (!down && t > fall) { down = true; t = 0; } if (down && t > 0.72 - a.score * 0.05) { a.miss(); reset(); } },
            tap() { if (down) a.hit(); else a.miss(); reset(); },
            draw(b, g) { b.box(0, 0.55, 0.9, 0.16, '#6b4a2c'); g.save(); g.translate(0.55, 0.35); g.rotate(down ? -0.02 : 0.85 + Math.sin(t * 5) * 0.05); b.line(0, 0, -0.75, 0, '#a87c45', 0.07); b.box(-0.72, 0, 0.24, 0.42, '#8a5a30'); g.restore(); if (down) b.text('Now', 0, -0.55, 0.3, GREEN); }
        };
    } },

    russell: { button: 'Face him', rule: 'All armor. Tap only where it opens.', need: 7, won: 'The armor gives way. The bill passes.', make: a => {
        let at = 0, t = -0.8, long = 0.9;
        return {
            step(dt) { t += dt; if (t > long) { a.miss(); at = Math.random() * 9 | 0; t = -0.5 - Math.random() * 0.5; } },
            tap(x, y) { const i = Math.round(x / 0.6) + 1 + (Math.round(y / 0.6) + 1) * 3; if (Math.abs(x) > 0.95 || Math.abs(y) > 0.95) return; if (t > 0 && i === at) { a.hit(); at = (at + 1 + (Math.random() * 8 | 0)) % 9; t = -0.4 - Math.random() * 0.5; long = 0.95 - a.score * 0.05; } else a.miss(); },
            draw(b) { for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * 0.6, y = (Math.floor(i / 3) - 1) * 0.6, open = i === at && t > 0; b.circle(x, y, 0.27, open ? RED : '#3f544c'); b.circle(x, y, 0.27, open ? GOLD : '#22302b', 0.035); if (!open) b.line(x, y - 0.25, x, y + 0.25, '#22302b', 0.02); } }
        };
    } },

    madeleine: { button: 'Question her', rule: 'On the record, or only claimed?', need: 5, won: 'That is as clear as it gets.', make: a => {
        const cards = shuffle([['She told her story to', 'reporters in 1982.', 1], ['Johnson was the father', 'of her son.', 0], ['Her son\'s lawsuit', 'was dismissed.', 1], ['Johnson plotted to', 'kill Kennedy.', 0], ['She published a memoir', 'in 1997.', 1], ['The affair lasted', 'twenty years.', 0], ['She first spoke up after', 'Johnson had died.', 1]]);
        let n = 0, blur = 0;
        return {
            step(dt) { blur += dt; },
            tap(x, y) { if (y < 0.25 || y > 0.95) return; const c = cards[n % cards.length]; if ((x < 0 ? 1 : 0) === c[2]) a.hit(); else a.miss(); n++; },
            draw(b, g) { const c = cards[n % cards.length]; for (const o of [-1, 0, 1]) { g.globalAlpha = o ? 0.25 : 1; b.text(c[0], o * Math.sin(blur * 2) * 0.05, -0.5, 0.165, INK, 1.95); b.text(c[1], o * Math.sin(blur * 2) * 0.05, -0.28, 0.165, INK, 1.95); } g.globalAlpha = 1; b.box(-0.5, 0.6, 0.9, 0.55, '#3f6b4a'); b.box(0.5, 0.6, 0.9, 0.55, '#7a3a4a'); b.text('On record', -0.5, 0.6, 0.14); b.text('Only claimed', 0.5, 0.6, 0.14); }
        };
    } },

    jfk: { button: 'Face him', rule: 'Tap as the light crosses the golden eye.', need: 7, won: 'The wheels agree. You are on the ticket.', make: a => {
        let turn = 0, at = 1.5, way = 1, passed = false;
        const gap = () => Math.abs(Math.atan2(Math.sin(turn - at), Math.cos(turn - at)));
        return {
            step(dt) { turn += way * dt * (1.7 + a.score * 0.22); if (gap() > 2.9) passed = false; },
            tap() { if (gap() < 0.3) { a.hit(); way = -way; at = turn + way * (1.7 + Math.random() * 2.4); } else a.miss(); },
            draw(b) { b.circle(0, 0, 0.72, '#c9a24a', 0.09); for (let i = 0; i < 12; i++) b.eye(Math.cos(i * TAU / 12) * 0.72, Math.sin(i * TAU / 12) * 0.72, 0.06, 1); b.circle(Math.cos(at) * 0.72, Math.sin(at) * 0.72, 0.17, GOLD); b.eye(Math.cos(at) * 0.72, Math.sin(at) * 0.72, 0.13, 1); b.line(0, 0, Math.cos(turn) * 0.86, Math.sin(turn) * 0.86, INK, 0.04); b.circle(0, 0, 0.08, INK); }
        };
    } },

    rfk: { button: 'Face him', rule: 'A narrow hallway. Tap left or right to step aside.', need: 14, won: 'You both pass. Nobody says good morning.', make: a => {
        let lane = 1, x = 0, wait = 0.8;
        const walls = [];
        return {
            step(dt) {
                x += ((lane - 1) * 0.6 - x) * Math.min(1, dt * 16);
                if ((wait -= dt) <= 0) { wait = 1.05 - a.score * 0.03; const full = Math.random() < 0.35 + a.score * 0.03; const free = Math.random() * 3 | 0; walls.push({ y: -1.15, on: [0, 1, 2].filter(i => (full ? i !== free : i === free)) }); }
                for (const w of [...walls]) { w.y += dt * (0.95 + a.score * 0.045); if (!w.done && w.y > 0.62) { w.done = true; if (w.on.includes(lane)) a.miss(); else a.hit(); } if (w.y > 1.1) walls.splice(walls.indexOf(w), 1); }
            },
            tap(px) { lane = clamp(lane + (px < 0 ? -1 : 1), 0, 2); },
            draw(b) { for (const q of [-0.9, -0.3, 0.3, 0.9]) b.line(q, -1, q, 1, DIM, 0.012); for (const w of walls) for (const i of w.on) { b.box((i - 1) * 0.6, w.y, 0.48, 0.15, '#6a4a7a'); b.circle((i - 1) * 0.6, w.y, 0.05, GOLD); } b.circle(x, 0.72, 0.12, INK); }
        };
    } },

    mlk: { button: 'Walk with him', rule: 'This is not a battle. Tap left, then right, and keep walking.', need: 30, calm: true, won: 'You reach the end of the bridge together.', make: a => {
        let foot = 0, near = 0;
        const steps = [];
        return {
            step(dt) { near = Math.max(0, near - dt * 2); },
            tap(x) { if ((x < 0 ? 0 : 1) !== foot) return; foot = 1 - foot; near = 1; steps.push(foot); a.hit(); },
            draw(b) {
                b.poly([[-0.95, 0.35], [0.95, 0.35], [0.5, -0.5], [-0.5, -0.5]], 'rgba(255,240,200,0.14)');
                const crowd = Math.min(60, a.score * 2 + 1);
                for (let i = 0; i < crowd; i++) { const r = Math.floor(i / 8), c = i % 8 - 3.5, s = 1 - r * 0.08; b.circle(c * 0.19 * s, 0.24 - r * 0.1 - (i % 2 === foot ? near * 0.03 : 0), 0.05 * s, i ? INK : GOLD); }
                for (const i of [0, 1]) { b.circle(i ? 0.5 : -0.5, 0.72, 0.2, foot === i ? GOLD : DIM); b.text(i ? 'Right' : 'Left', i ? 0.5 : -0.5, 0.72, 0.12, foot === i ? '#2a1c0c' : INK); }
            }
        };
    } },

    humphrey: { button: 'Face him', rule: 'He is still talking. Tap in the pauses.', need: 7, won: 'He yields the floor. Eventually.', make: a => {
        let x = 0, gaps = [], end = 1.2, used = null;
        const more = () => { while (end < x + 4) { const talk = 0.55 + Math.random() * 0.8, hush = 0.42 - a.score * 0.022; gaps.push([end + talk, end + talk + hush]); end += talk + hush; } };
        return {
            step(dt) { x += dt * (0.62 + a.score * 0.03); more(); gaps = gaps.filter(q => q[1] > x - 1.2); },
            tap() { const q = gaps.find(w => x > w[0] - 0.05 && x < w[1] + 0.05); if (q && q !== used) { used = q; a.hit(); } else a.miss(); },
            draw(b) { more(); let from = x - 1; for (const [p, q] of gaps) { for (let s = Math.max(from, x - 1); s < Math.min(p, x + 1); s += 0.05) { const h = 0.2 + 0.32 * Math.abs(Math.sin(s * 23) * Math.sin(s * 7)); b.box(s - x, 0, 0.03, h, '#8fb35c'); } from = q; } b.line(0, -0.55, 0, 0.55, GOLD, 0.03); }
        };
    } },

    dogs: { button: 'Play fetch', rule: 'Drag to catch. Not by the ears.', need: 12, won: 'Good dogs. Both of it.', make: a => {
        const balls = [];
        let wait = 0.4;
        return {
            step(dt) {
                if ((wait -= dt) <= 0) { wait = 0.95 - a.score * 0.03; balls.push({ x: Math.random() * 1.6 - 0.8, y: -1.05, v: 0.7 + Math.random() * 0.35 + a.score * 0.03, spin: 0 }); }
                for (const o of [...balls]) { o.y += o.v * dt; if (o.y > 0.66 && o.y < 0.82 && Math.abs(o.x - a.p.x) < 0.27) { balls.splice(balls.indexOf(o), 1); a.hit(); } else if (o.y > 1.02) { balls.splice(balls.indexOf(o), 1); a.miss(); } }
            },
            draw(b) { for (const o of balls) { b.circle(o.x, o.y, 0.09, '#d8e85a'); b.arc(o.x - 0.07, o.y, 0.08, -0.8, 0.8, INK, 0.015); } b.arc(a.p.x, 0.68, 0.24, 0.1, Math.PI - 0.1, '#a3612c', 0.1); b.circle(a.p.x, 0.92, 0.06, '#2b211b'); }
        };
    }, drag: true },

    ladybird2: { button: 'Face her', rule: 'Tap the billboards. Leave the flowers.', need: 12, won: 'You can see the hills again.', make: swat({ every: 0.72, stay: 1.65, goodChance: 0.42,
        drawBad: (b, o) => { b.box(o.x - 0.12, o.y + 0.17, 0.03, 0.18, '#8a6426'); b.box(o.x + 0.12, o.y + 0.17, 0.03, 0.18, '#8a6426'); b.box(o.x, o.y, 0.42, 0.25, INK); b.text(['EAT', 'GAS', 'BUY', 'HATS'][Math.floor(o.spin) % 4], o.x, o.y + 0.01, 0.15, '#b8322a'); },
        drawGood: (b, o) => b.flower(o.x, o.y, 0.17, ['#4a5fc4', '#d8502e', '#e8a0c0'][Math.floor(o.spin) % 3]) }) },

    mcnamara: { button: 'Face him', rule: 'Tap the sum that does not add up.', need: 6, won: 'You found the error. He already knew.', make: a => {
        let sums, bad, left;
        const deal = () => { bad = Math.random() * 4 | 0; sums = [0, 1, 2, 3].map(i => { const x = 2 + (Math.random() * (7 + a.score * 2) | 0), y = 2 + (Math.random() * (7 + a.score * 2) | 0); return `${x} + ${y} = ${x + y + (i === bad ? pick([-2, -1, 1, 2]) : 0)}`; }); left = 9; };
        deal();
        return {
            step(dt) { if ((left -= dt) <= 0) { a.miss(); deal(); } },
            tap(x, y) { const i = (x < 0 ? 0 : 1) + (y < 0 ? 0 : 2); if (Math.max(Math.abs(x), Math.abs(y)) > 1) return; if (i === bad) a.hit(); else a.miss(); deal(); },
            draw(b) { sums.forEach((s, i) => { const x = i % 2 ? 0.49 : -0.49, y = i > 1 ? 0.46 : -0.46; b.box(x, y, 0.92, 0.78, '#3a3f46'); b.text(s, x, y, 0.18, INK, 0.86); }); b.line(-0.95, 0.96, -0.95 + 1.9 * left / 9, 0.96, GOLD, 0.03); }
        };
    } },

    cronkite: { button: 'Tune him in', rule: 'Drag the dial. Hold the signal.', need: 1, won: 'And that is the picture, clear at last.', make: a => {
        let t = 0, lock = 0.25;
        const target = () => Math.sin(t * 0.9) * 0.45 + Math.sin(t * 1.7 + 1) * 0.3;
        return {
            step(dt) { t += dt * (0.8 + lock * 0.5); lock += (Math.abs(a.p.x - target()) < 0.19 ? 0.1 : -0.085) * dt; if (lock >= 1) a.hit(); if (lock <= 0) { a.miss(); lock = 0.25; } },
            draw(b) { const off = Math.min(1, Math.abs(a.p.x - target()) * 2); for (let i = 0; i < 60; i++) { const x = -0.9 + i * 0.0305; b.line(x, -0.45, x, -0.45 + (Math.sin(i * 0.45 + t * 5) * 0.2 * (1 - off) + (Math.random() - 0.5) * 0.65 * off), off < 0.4 ? GREEN : INK, 0.016); } b.line(-0.9, 0.35, 0.9, 0.35, DIM, 0.05); b.box(target(), 0.35, 0.38, 0.12, 'rgba(168,216,106,0.45)'); b.circle(a.p.x, 0.35, 0.11, GOLD); b.line(-0.9, 0.8, -0.9 + lock * 1.8, 0.8, GREEN, 0.06); }
        };
    }, drag: true },

    goodwin: { button: 'Face her', rule: 'He talks. Which one did he never mention?', need: 4, won: 'She writes it all down. You are in the book.', make: a => {
        const colors = [INK, GOLD, RED, GREEN, '#6b9ad8', '#c88ad8'];
        let said, never, options, t;
        const deal = () => { const all = shuffle([0, 1, 2, 3, 4, 5]); said = all.slice(0, 3 + (a.score > 1 ? 1 : 0)); never = all[5]; options = shuffle([...said.slice(0, 3), never]); t = -0.4; };
        deal();
        return {
            step(dt) { t += dt; },
            tap(x, y) { if (t < said.length * 0.85) return; const i = (x < 0 ? 0 : 1) + (y < 0.05 ? 0 : 2); if (options[i] === never) a.hit(); else a.miss(); deal(); },
            draw(b) { const i = Math.floor(t / 0.85); if (t < said.length * 0.85) { if (t >= 0 && t % 0.85 < 0.68) b.shape(said[i], 0, 0, 0.32, colors[said[i]]); } else { options.forEach((o, n) => { const x = n % 2 ? 0.48 : -0.48, y = n > 1 ? 0.55 : -0.38; b.box(x, y, 0.86, 0.8, 'rgba(255,248,230,0.1)'); b.shape(o, x, y, 0.2, colors[o]); }); } }
        };
    } },

    caro: { button: 'Wait with him', rule: 'He is finishing the fifth volume. Do not touch anything.', need: 1, calm: true, won: 'He looks up. You did not rush him. Nobody does that.', make: a => {
        let page = 0, still = 0;
        return {
            step(dt) { still += dt; page += dt * (page > 0.96 ? 0.006 : 0.055); if (page >= 1) a.hit(); },
            tap() { page = Math.max(0, page - 0.18); still = 0; a.nudge(); },
            draw(b) { b.box(0, -0.25, 0.95, 1.1, '#fffaf0'); for (let i = 0; i < 12; i++) { const f = clamp(page * 12 - i, 0, 1); if (f) b.line(-0.36, -0.68 + i * 0.075, -0.36 + 0.72 * f * (i % 4 === 3 ? 0.6 : 1), -0.68 + i * 0.075, '#4a4034', 0.018); } b.line(-0.85, 0.6, 0.85, 0.6, DIM, 0.05); b.line(-0.85, 0.6, -0.85 + page * 1.7, 0.6, GOLD, 0.05); b.text(page > 0.96 ? 'Nearly' : still < 1.2 && page < 0.9 && a.nudged ? 'He has lost his place' : 'Volume five', 0, 0.82, 0.13); }
        };
    } }
};

export const buttonFor = id => GAMES[id].button;

const CSS = `
.hc-fight { position: absolute; inset: 0; touch-action: none; cursor: pointer; }
.hc-fight canvas { position: absolute; inset: 0; }
.hc-fight p { position: absolute; left: 16px; right: 16px; bottom: calc(min(100vw - 44px, 42dvh, 440px) + 4.5dvh + 44px); margin: 0 auto; width: fit-content; padding: 7px 14px; border-radius: 4px; background: rgba(14, 10, 8, 0.86); text-align: center; font-size: clamp(1.05rem, 4.4vw, 1.35rem); line-height: 1.3; pointer-events: none; }
.hc-fight .hc-over { position: absolute; left: 50%; top: 68%; transform: translate(-50%, -50%); width: min(330px, 86vw); padding: 20px; text-align: center; font-size: 1.2rem; line-height: 1.4; background: rgba(20, 14, 10, 0.94); border: 1px solid #f1cd86; border-radius: 4px; }
.hc-fight .hc-over button { margin: 14px 5px 0; }
.hc-fight .hc-quit { position: absolute; left: 10px; top: max(10px, env(safe-area-inset-top)); }
@media (max-height: 500px) { .hc-fight p { bottom: auto; top: 10px; left: 90px; right: 50%; } .hc-fight .hc-over { top: 55%; } }
`;

// Runs one contest. onHit and onMiss let the creature react; onDone(true or false) ends it
export function startBattle(id, { root, onHit, onMiss, onWin, onDone }) {
    if (!document.getElementById('hcFightCss')) document.head.append(Object.assign(document.createElement('style'), { id: 'hcFightCss', textContent: CSS }));
    const rules = GAMES[id], LIVES = 3;
    const el = document.createElement('div');
    el.className = 'hc-fight';
    el.innerHTML = '<canvas></canvas><p></p><button type="button" class="hc-quit">Leave</button>';
    el.querySelector('p').textContent = rules.rule;
    root.append(el);
    const canvas = el.querySelector('canvas'), g = canvas.getContext('2d'), b = brush(g);
    let game, a, state = 'ready', wait = 1.1, size, cx, cy;

    function fresh() {
        a = { score: 0, lives: LIVES, p: { x: 0, y: 0.3 }, down: false, flash: 0, sting: 0, nudged: false,
            hit() { if (state !== 'play') return; a.score++; a.flash = 0.25; onHit(a.score / rules.need); if (a.score >= rules.need) finish(true); },
            miss() { if (state !== 'play') return; a.lives--; a.sting = 0.3; onMiss(); if (a.lives <= 0) finish(false); },
            lose() { if (state !== 'play') return; a.lives = 1; a.miss(); }, // over at once
            nudge() { a.nudged = true; a.sting = 0.2; } };
        game = rules.make(a);
        state = 'ready';
        wait = 1.1;
    }
    function finish(won) {
        state = 'over';
        if (won) onWin();
        const box = document.createElement('div');
        box.className = 'hc-over';
        box.append(Object.assign(document.createElement('div'), { textContent: won ? rules.won : 'Not this time.' }));
        const button = (text, act) => { const q = Object.assign(document.createElement('button'), { type: 'button', textContent: text }); q.addEventListener('click', act); box.append(q); return q; };
        const first = won ? button('Go on', () => close(true)) : button('Try again', () => { box.remove(); fresh(); });
        if (!won) button('Move on', () => close(false));
        setTimeout(() => { el.append(box); first.focus(); }, 450); // so a stray last tap does not press it
    }
    function close(won) { removeEventListener('resize', fit); removeEventListener('keydown', key, true); removeEventListener('keyup', key, true); el.remove(); onDone(won); }
    function fit() {
        const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2), low = h < 500;
        canvas.width = w * d; canvas.height = h * d;
        canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
        size = (low ? Math.min(h * 0.82, w * 0.5) : Math.min(w - 44, h * 0.42, 440)) / 2;
        cx = low ? w * 0.72 : w / 2;
        cy = low ? h * 0.54 : h * 0.955 - size - 8;
    }
    fit();
    addEventListener('resize', fit);
    const place = e => { a.p.x = clamp((e.clientX - cx) / size, -1, 1); a.p.y = clamp((e.clientY - cy) / size, -1, 1); };
    let finger = null;
    el.addEventListener('pointerdown', e => {
        if (e.target.closest('button') || finger !== null) return;
        finger = e.pointerId;
        try { el.setPointerCapture(finger); } catch (err) { /* already released */ }
        place(e);
        a.down = true;
        if (state === 'play' && game.tap) game.tap((e.clientX - cx) / size, (e.clientY - cy) / size);
    });
    el.addEventListener('pointermove', e => { if (e.pointerId === finger || (finger === null && e.pointerType === 'mouse')) place(e); });
    for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, e => { if (e.pointerId === finger) { finger = null; a.down = false; } });
    // Keyboard: arrows move, space taps or holds
    function key(e) {
        if (!['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code) || e.target.tagName === 'BUTTON') return;
        e.preventDefault();
        e.stopPropagation();
        const press = e.type === 'keydown';
        if (e.code === 'Space') { if (press && !e.repeat) { a.down = true; if (state === 'play' && game.tap) game.tap(a.p.x, a.p.y); } if (!press) a.down = false; return; }
        if (!press) return;
        const [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
        a.p.x = clamp(a.p.x + x * 0.12, -1, 1); a.p.y = clamp(a.p.y + y * 0.12, -1, 1);
        if (['rfk', 'mlk'].includes(id) && x && !e.repeat && state === 'play') game.tap(x, 0);
    }
    addEventListener('keydown', key, true);
    addEventListener('keyup', key, true);
    el.querySelector('.hc-quit').addEventListener('click', () => close(false));
    fresh();

    return {
        get state() { return state; }, get a() { return a; }, get game() { return game; },
        step(dt) {
            if (state === 'ready' && (wait -= dt) <= 0) state = 'play';
            a.flash -= dt; a.sting -= dt;
            if (state === 'play') game.step(dt);
            const d = canvas.width / innerWidth;
            g.setTransform(d, 0, 0, d, 0, 0);
            g.clearRect(0, 0, innerWidth, innerHeight);
            // The board: dark baize in a brass frame
            const x0 = cx - size - 10, y0 = cy - size - 10, wide = size * 2 + 20, sting = a.sting > 0 && !rules.calm;
            const slab = (out, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x0 - out, y0 - out, wide + out * 2, wide + out * 2, r); else g.rect(x0 - out, y0 - out, wide + out * 2, wide + out * 2); };
            const cloth = g.createRadialGradient(cx, cy - size * 0.3, size * 0.2, cx, cy, size * 1.5);
            cloth.addColorStop(0, sting ? 'rgba(124,30,24,0.9)' : 'rgba(52,40,34,0.9)'); cloth.addColorStop(1, sting ? 'rgba(50,8,8,0.95)' : 'rgba(12,8,8,0.95)');
            slab(0, 6); g.fillStyle = cloth; g.fill();
            const brass = g.createLinearGradient(x0, y0, x0 + wide, y0 + wide);
            [[0, '#fbe6b0'], [0.3, '#a87a36'], [0.55, '#f1cd86'], [1, '#7a5222']].forEach(([at, c]) => brass.addColorStop(at, a.flash > 0 ? GREEN : c));
            slab(2, 8); g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 7; g.stroke();
            g.strokeStyle = brass; g.lineWidth = 4; g.stroke();
            g.save();
            g.beginPath(); g.rect(cx - size - 9, cy - size - 9, size * 2 + 18, size * 2 + 18); g.clip();
            g.translate(cx, cy);
            g.scale(size, size);
            if (state === 'ready') g.globalAlpha = 0.35;
            game.draw(b, g);
            g.restore();
            // Points along the top edge, chances at the right
            const top = cy - size - 22;
            if (rules.need > 1) for (let i = 0; i < rules.need; i++) { g.fillStyle = i < a.score ? GOLD : DIM; g.beginPath(); g.arc(cx - size + i * Math.min(15, (size * 1.5) / rules.need), top, 4, 0, TAU); g.fill(); }
            if (!rules.calm) for (let i = 0; i < LIVES; i++) { g.fillStyle = i < a.lives ? RED : DIM; g.beginPath(); g.arc(cx + size - i * 18, top, 6, 0, TAU); g.fill(); }
        }
    };
}
