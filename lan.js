// The LAN party, for ?lanfriend and ?lanfriends.
// Grown men at their desks along the bottom of the screen, and a closet full of toys that has seen things.
// Tap a man, or the closet. Everyone here is made up.

const LINES = [
    'Escort the payload. No, the PIZZA payload.',
    'Is anyone else lagging? We are all in the same room.',
    'No scary games. The kids might join.',
    'That was the chair.',
    'That was also the chair.',
    'Still updating. Should be playing by midnight.',
    'One more game. (It is 3:41 a.m.)',
    'I threw my back out lifting a mouse.',
    'Crack a window. Oh right. Basement.',
    '{name} has been lagging since the second slice.',
    'Nobody open the closet.',
    'Our healer is in the bathroom. He has been in the bathroom.',
    'I can\'t carry this team. I pulled something.',
    'Does the pizza have dairy in it? Too late. Never mind.',
    'That wasn\'t a callout. That was {name}.',
    'I have to be at soccer in four hours.',
    'Who brought their own chair? Respect.',
    'I\'m not tired, I\'m just resting my eyes between spawns.'
];
const AFTER = ['Boss down.', 'GG.', 'It was the dog. We don\'t have the dog.', 'That one had a cooldown.', 'First blood.', 'Friendly fire!', 'He\'s been charging that.', 'My eyes. My actual eyes.', '{name}, was that you?', 'Area denied.'];
const NOISES = ['PRRRT', 'BRRAAAP!', 'FWEEEP', 'BLORP', 'PFFFFT', 'BRAP', 'THPPPT', 'pip'];
const TOYS = ['🧸', '🦖', '🚂', '🪀', '🏎️', '🦆', '🧩', '🎳', '🥁', '🪁'];

const pick = list => list[Math.floor(Math.random() * list.length)];
const between = (a, b) => a + Math.random() * (b - a);

const CSS = `
.lan { position: fixed; left: 0; right: 0; bottom: 0; height: var(--lan-tall); z-index: 39; pointer-events: none; transform: translateY(105%); transition: transform 0.9s cubic-bezier(0.2, 1.3, 0.4, 1); }
.lan.here { transform: none; }
.lan button { padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.lan button:focus-visible { outline: 3px solid #fff; outline-offset: -3px; }
.lan svg { display: block; height: 100%; width: auto; overflow: visible; }
.lan-row { position: absolute; left: 0; bottom: 0; right: calc(var(--lan-tall) * 0.62); height: 100%; display: flex; justify-content: space-around; align-items: flex-end; }
.lan-row.back { height: 74%; bottom: 33%; filter: brightness(0.62) saturate(0.85); }
.lan-row button { flex: none; height: 100%; }
.lan-row.back button { pointer-events: none; }
.lan-closet { position: absolute; right: 0; bottom: 0; height: 104%; }
.lan .bob { animation: lanBob var(--beat, 2.4s) ease-in-out infinite; transform-origin: 80px 190px; }
@keyframes lanBob { 50% { transform: translateY(3px) rotate(1.2deg); } }
.lan .gone { display: none; }
.lan .ripping .calm, .lan .strain { display: none; }
.lan .ripping .strain { display: inline; }
.lan .ripping .bob { animation: lanLean 0.9s ease-in-out; }
@keyframes lanLean { 20%, 75% { transform: rotate(-9deg) translateY(-7px); } 30%, 50%, 70% { transform: rotate(-8deg) translateY(-4px); } 40%, 60% { transform: rotate(-10deg) translateY(-7px); } }
.lan .toy { animation: lanPeek 5s ease-in-out infinite; }
.lan .toy.two { animation-delay: -2.2s; }
@keyframes lanPeek { 0%, 100% { transform: translateX(9px); } 50% { transform: translateX(-3px); } }
.lan .horror .toy { animation: lanShiver 0.09s linear infinite; }
@keyframes lanShiver { 50% { transform: translate(3px, 1px); } }
.lan .sweat { opacity: 0; }
.lan .horror .sweat { opacity: 1; }
.lan .led { animation: lanLed 3s linear infinite; }
@keyframes lanLed { to { filter: hue-rotate(360deg); } }
.lan-cloud { position: fixed; left: 0; top: 0; z-index: 45; width: clamp(96px, 26vw, 170px); pointer-events: none; }
.lan-cloud svg { display: block; width: 100%; height: auto; overflow: visible; }
.lan-toy { position: fixed; left: 0; top: 0; z-index: 44; font-size: clamp(1.8rem, 6vw, 3rem); pointer-events: none; }
.lan-bubble { position: fixed; z-index: 46; max-width: min(270px, 74vw); padding: 9px 15px 7px; background: #fff; color: #111; border: 3px solid #111; border-radius: 26px; font: 400 clamp(1.05rem, 2.2vw, 1.35rem)/1.12 'Bangers', 'Comic Sans MS', cursive; letter-spacing: 0.6px; text-align: center; overflow-wrap: anywhere; pointer-events: none; opacity: 0; transform: scale(0.7); transition: opacity 0.18s, transform 0.25s cubic-bezier(0.2, 1.8, 0.5, 1); }
.lan-bubble.said { opacity: 1; transform: none; }
.lan-bubble::before, .lan-bubble::after { content: ''; position: absolute; left: var(--tail); top: 100%; margin-left: -10px; border: solid transparent; border-width: 18px 6px 0 14px; border-top-color: #111; }
.lan-bubble::after { margin-left: -6px; top: calc(100% - 1px); border-width: 11px 3px 0 9px; border-top-color: #fff; }
`;

// ===== The guys =====
const INK = 'stroke="#111" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
const GUYS = [
    { skin: '#f0b98f', shirt: '#2f6b4a', hair: '#5a3420', style: 'short', specs: true, mood: 'smirk', eats: true },
    { skin: '#e8a77c', shirt: '#30323c', hair: '#3a241a', style: 'bald', beard: true, mood: 'laugh' },
    { skin: '#f3c39d', shirt: '#4aa3d8', hair: '#7a4a28', style: 'cap', hat: '#2f6fd0', lip: true, mood: 'smirk' },
    { skin: '#8a5a3c', shirt: '#d9772b', hair: '#1c1412', style: 'short', beard: true, mood: 'stare', eats: true },
    { skin: '#f0b98f', shirt: '#7a3fa0', hair: '#c0632c', style: 'long', beard: true, mood: 'laugh' },
    { skin: '#e2ab7f', shirt: '#8c6a43', hair: '#6b4226', style: 'cap', hat: '#c9a27a', mood: 'stare', plaid: true },
    { skin: '#c98d62', shirt: '#1f2a38', hair: '#20160f', style: 'bun', beard: true, mood: 'laugh', tank: true },
    { skin: '#f6cfb0', shirt: '#80868f', hair: '#b9b4ac', style: 'short', specs: true, lip: true, mood: 'stare' }
];

function guy(o) {
    const { skin, shirt, hair, style } = o, behind = {
        long: `<path d="M46 62C40 24 120 24 114 62C116 88 124 104 118 120H42C36 104 44 88 46 62Z" fill="${hair}" ${INK}/>`,
        bun: `<circle cx="80" cy="17" r="12" fill="${hair}" ${INK}/>`
    }[style] || '';
    const top = {
        short: `<path d="M50 60C44 26 66 24 80 26C100 22 116 32 110 60C104 48 100 46 90 44C78 48 62 44 50 60Z" fill="${hair}" ${INK}/>`,
        long: `<path d="M49 62C46 28 78 24 80 28C84 24 114 28 111 62C106 46 92 40 80 36C68 40 54 46 49 62Z" fill="${hair}" ${INK}/>`,
        bun: `<path d="M50 58C48 30 66 25 80 25C94 25 112 30 110 58C104 42 92 38 80 38C68 38 56 42 50 58Z" fill="${hair}" ${INK}/>`,
        cap: `<path d="M48 52C48 22 112 22 112 52Z" fill="${o.hat}" ${INK}/><path d="M42 53C60 44 100 44 124 56C102 59 66 60 42 53Z" fill="${o.hat}" ${INK}/><path d="M60 32C68 27 76 27 82 28" stroke="#fff" stroke-opacity="0.5" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
        bald: '<path d="M62 38C68 33 76 32 82 33" stroke="#fff" stroke-opacity="0.7" stroke-width="4" fill="none" stroke-linecap="round"/>'
    }[style];
    const shut = '<path d="M59 66Q66 58 73 66M87 66Q94 58 101 66" fill="none" stroke="#111" stroke-width="3.5" stroke-linecap="round"/>';
    const eyes = side => `<ellipse cx="67" cy="65" rx="7" ry="6" fill="#fff" stroke="#111" stroke-width="2.5"/><ellipse cx="94" cy="65" rx="7" ry="6" fill="#fff" stroke="#111" stroke-width="2.5"/><circle cx="${67 + side}" cy="65" r="3" fill="#111"/><circle cx="${94 + side}" cy="65" r="3" fill="#111"/><path d="M59 55L74 57M102 55L87 57" stroke="#111" stroke-width="3.5" stroke-linecap="round"/>`;
    const mouth = {
        laugh: '<path d="M64 84Q80 90 97 83Q95 105 80 105Q66 104 64 84Z" fill="#6e1620" stroke="#111" stroke-width="3"/><path d="M66 86Q80 91 95 85L94 90Q80 95 67 91Z" fill="#fff"/>',
        smirk: '<path d="M70 93Q84 97 95 87" fill="none" stroke="#111" stroke-width="3.5" stroke-linecap="round"/>',
        stare: '<path d="M71 93H90" fill="none" stroke="#111" stroke-width="3.5" stroke-linecap="round"/>'
    }[o.mood];
    return `<svg viewBox="0 0 160 200" aria-hidden="true">
        <path d="M34 200V118Q34 96 56 96H104Q126 96 126 118V200Z" fill="#23232c" ${INK}/>
        <g class="bob">
            ${behind}
            <path d="M22 200C22 150 34 126 66 122H94C126 126 138 150 138 200Z" fill="${o.tank ? skin : shirt}" ${INK}/>
            ${o.tank ? `<path d="M50 200V150C54 142 56 134 57 124H66Q80 142 94 124H103C104 134 106 142 110 150V200Z" fill="${shirt}" ${INK}/>` : ''}
            ${o.plaid ? '<path d="M48 134V200M66 128V200M94 128V200M112 134V200M30 150H130M25 172H135" stroke="#5a3d20" stroke-width="3" opacity="0.6"/>' : ''}
            <path d="M22 200C22 150 34 126 66 122C48 140 46 170 48 200Z" fill="url(#lanDots)"/>
            <path d="M68 104H92V124Q80 136 68 124Z" fill="${skin}" ${INK}/>
            <path d="M50 58C48 28 112 28 110 58C112 92 100 114 80 114C60 114 48 92 50 58Z" fill="${skin}" ${INK}/>
            <path d="M50 58C48 92 60 114 80 114C66 104 58 86 60 44C52 46 50 52 50 58Z" fill="url(#lanDots)"/>
            ${o.beard ? `<path d="M50 70C56 82 62 80 68 80Q80 74 92 80C98 80 104 82 110 70C114 104 100 124 80 124C60 124 46 104 50 70Z" fill="${hair}" ${INK}/>` : ''}
            ${top}
            <path d="M80 66Q75 78 81 79" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round"/>
            <g class="calm">${o.mood === 'laugh' ? shut : eyes(o.mood === 'smirk' ? 3 : -1)}${o.beard && o.mood !== 'laugh' ? mouth.replaceAll('#111', '#f6d9c4') : mouth}</g>
            <g class="strain"><path d="M59 60L72 66L59 71M102 60L89 66L102 71" fill="none" stroke="#111" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M66 88H95V97H66Z" fill="#fff" stroke="#111" stroke-width="3"/><path d="M73 88V97M80 88V97M88 88V97M66 92.5H95" stroke="#111" stroke-width="1.6"/><ellipse cx="58" cy="82" rx="7" ry="5" fill="#f0604a" opacity="0.6"/><ellipse cx="103" cy="82" rx="7" ry="5" fill="#f0604a" opacity="0.6"/></g>
            ${o.lip ? `<path d="M64 86Q72 78 80 83Q88 78 97 86Q88 90 80 87Q72 90 64 86Z" fill="${hair}" ${INK}/>` : ''}
            ${o.specs ? '<g fill="#bfe6ff" fill-opacity="0.25" stroke="#111" stroke-width="4"><rect x="55" y="55" width="23" height="19" rx="4"/><rect x="84" y="55" width="23" height="19" rx="4"/><path d="M78 62H84"/></g>' : ''}
            <path d="M46 66C40 16 120 16 114 66" fill="none" stroke="#111" stroke-width="9"/><path d="M47 60C44 22 116 22 113 60" fill="none" stroke="#4a4a58" stroke-width="3"/>
            <rect x="37" y="54" width="16" height="32" rx="7" fill="#2b2b36" ${INK}/><rect x="107" y="54" width="16" height="32" rx="7" fill="#2b2b36" ${INK}/>
            <g class="led"><circle cx="45" cy="70" r="4" fill="#e23cff"/><circle cx="115" cy="70" r="4" fill="#e23cff"/></g>
            ${o.eats ? `<path d="M128 172C124 150 118 140 112 132" fill="none" stroke="#111" stroke-width="21" stroke-linecap="round"/><path d="M128 172C124 150 118 140 112 132" fill="none" stroke="${skin}" stroke-width="14" stroke-linecap="round"/>
            <path d="M88 116L128 108L122 138Z" fill="#ffc93c" ${INK}/><path d="M124 104L134 107L127 142L117 139Z" fill="#c98034" ${INK}/><circle cx="106" cy="117" r="4.5" fill="#c8281e"/><circle cx="115" cy="127" r="4" fill="#c8281e"/><path d="M96 118V128M104 124V137" stroke="#ffc93c" stroke-width="4" stroke-linecap="round"/>` : ''}
        </g>
        <path d="M-6 172H166V206H-6Z" fill="#d9c3a0" ${INK}/><path d="M-6 183H166V206H-6Z" fill="#a98a62"/>
        <g class="led"><path d="M44 162H112L118 175H38Z" fill="#17171f" ${INK}/><path d="M48 166H109M46 170.5H112" stroke="#38e0ff" stroke-width="2.6" stroke-dasharray="5 2.5"/></g>
        ${o.eats ? '' : '<path d="M126 148H144V175H126Z" fill="#d62f2f" stroke="#111" stroke-width="3"/><path d="M126 153H144" stroke="#eee" stroke-width="3"/><path d="M131 158V170" stroke="#fff" stroke-opacity="0.6" stroke-width="3"/>'}
        <path d="M4 134H32V175H4Z" fill="#1b1b25" ${INK}/><g class="led" fill="none" stroke-width="3.5"><circle cx="18" cy="145" r="6.5" stroke="#ff3ca6"/><circle cx="18" cy="163" r="6.5" stroke="#7a5cff"/></g>
    </svg>`;
}

// ===== The closet: too many toys, and two that were awake for all of it =====
const CLOSET = `<svg viewBox="0 0 130 210" aria-hidden="true">
    <rect x="2" y="2" width="140" height="212" fill="#efe6da" ${INK}/>
    <rect x="16" y="14" width="98" height="200" fill="#17121c" ${INK}/>
    <g stroke="#111" stroke-width="3" stroke-linejoin="round">
        <ellipse cx="50" cy="32" rx="30" ry="15" fill="#6474a8"/><ellipse cx="92" cy="30" rx="22" ry="16" fill="#e8b9ae"/>
        <path d="M18 48H112V54H18Z" fill="#3a3a44"/>
        <rect x="22" y="152" width="40" height="24" fill="#f4f4f4"/><rect x="22" y="178" width="40" height="30" fill="#dfe6ea"/><path d="M28 170h8v-6h8v6h10" fill="none" stroke="#c98034"/>
        <ellipse cx="86" cy="196" rx="26" ry="9" fill="#2a5cc0"/><ellipse cx="86" cy="182" rx="26" ry="9" fill="#c5dc2c"/><path d="M80 176V150H92V176" fill="#22b8a8"/>
    </g>
    <g class="toy">
        <path d="M66 60C58 40 56 26 61 18C70 22 76 38 77 54ZM82 56C82 38 86 24 94 18C101 28 98 46 92 62Z" fill="#8ed62f" ${INK}/><path d="M68 48C64 38 63 32 64 28M88 48C88 38 91 32 93 28" fill="none" stroke="#5a9a16" stroke-width="4" stroke-linecap="round"/>
        <path d="M60 160C46 146 50 120 60 106C56 74 62 54 80 54C98 54 108 72 105 96C112 118 112 146 104 160Z" fill="#8ed62f" ${INK}/>
        <path d="M58 72C40 70 28 80 28 92C28 106 42 112 56 110C70 108 76 98 74 88C72 78 66 73 58 72Z" fill="#a9e64c" ${INK}/>
        <path d="M60 110C54 126 54 146 64 160H76C64 142 64 124 72 104Z" fill="url(#lanDots)"/>
        <circle cx="66" cy="70" r="10" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="87" cy="71" r="10" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="63" cy="71" r="2.6" fill="#111"/><circle cx="84" cy="72" r="2.6" fill="#111"/>
        <path d="M36 101Q42 95 47 101Q52 95 58 101" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round"/><circle cx="37" cy="86" r="2.4" fill="#111"/><circle cx="46" cy="84" r="2.4" fill="#111"/>
        <path class="sweat" d="M106 62q7 10 0 13q-7-3 0-13Z" fill="#6fd0ff" stroke="#111" stroke-width="2"/>
    </g>
    <g class="toy two">
        <path d="M112 172C96 178 66 180 40 160C24 150 20 138 26 134C44 122 58 118 70 106C78 112 80 118 80 122C96 128 108 140 112 150Z" fill="#8793a0" ${INK}/>
        <path d="M30 142C44 150 58 152 70 150C66 164 48 164 38 156Z" fill="#5a1020" ${INK}/><path d="M34 144l5 7 5-5 5 7 5-5 5 6 5-5 4 5" fill="none" stroke="#e4f03c" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="58" cy="132" r="9" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="56" cy="132" r="2.6" fill="#111"/><circle cx="76" cy="134" r="8" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="74" cy="134" r="2.4" fill="#111"/>
        <path class="sweat" d="M92 112q7 10 0 13q-7-3 0-13Z" fill="#6fd0ff" stroke="#111" stroke-width="2"/>
    </g>
    <path d="M96 14L142 4V214H96Z" fill="#fbf5ec" ${INK}/><path d="M106 28L134 22V94L106 96ZM106 112L134 111V196L106 192Z" fill="#efe6da" stroke="#111" stroke-width="2"/><circle cx="101" cy="112" r="4" fill="#b88a3a" stroke="#111" stroke-width="2.5"/>
    <path d="M2 2H16V214H2Z" fill="#fbf5ec" ${INK}/>
</svg>`;

const cloud = word => `<svg viewBox="0 0 200 120" aria-hidden="true">
    <path d="M36 92C10 94 2 66 24 56C16 30 48 18 64 32C78 8 116 8 126 28C150 14 178 30 170 52C200 58 196 92 168 90C158 112 128 110 118 98C100 116 74 112 66 98C56 106 42 102 36 92Z" fill="#a8e02c" stroke="#2c4a08" stroke-width="4" stroke-linejoin="round"/>
    <path d="M36 92C10 94 2 66 24 56C22 74 40 86 66 82C90 98 130 92 168 90C158 112 128 110 118 98C100 116 74 112 66 98C56 106 42 102 36 92Z" fill="#6fae14" opacity="0.7"/>
    <path d="M48 44Q58 32 70 42M130 38Q144 30 152 44" fill="none" stroke="#e6ff8a" stroke-width="5" stroke-linecap="round"/>
    <text x="98" y="76" text-anchor="middle" transform="rotate(-7 98 66)" font-family="Bangers, 'Comic Sans MS', cursive" font-size="${word.length > 6 ? 38 : 44}" fill="#111" stroke="#f4ffc8" stroke-width="6" paint-order="stroke" stroke-linejoin="round">${word}</text>
</svg>`;

// ===== The instrument =====
function toot(audio, strength) {
    if (!audio) return;
    audio.resume?.().catch(() => {});
    if (audio.state !== 'running') return;
    const t = audio.currentTime, long = between(0.25, 0.5) + strength * 0.5, pitch = between(55, 110) * (strength < 0.2 ? 2.4 : 1);
    const reed = audio.createOscillator(), flap = audio.createOscillator(), deep = audio.createGain(), tone = audio.createBiquadFilter(), out = audio.createGain();
    reed.type = 'sawtooth';
    reed.frequency.setValueAtTime(pitch * 1.25, t);
    for (let k = 1; k <= 5; k++) reed.frequency.linearRampToValueAtTime(pitch * between(0.75, 1.25), t + long * k / 5);
    flap.type = 'square';
    flap.frequency.setValueAtTime(between(24, 40), t);
    flap.frequency.linearRampToValueAtTime(between(11, 20), t + long);
    deep.gain.value = 0.5;
    tone.type = 'lowpass'; tone.frequency.value = 620; tone.Q.value = 4;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.16, t + 0.02);
    out.gain.setValueAtTime(0.16, t + long * 0.8);
    out.gain.linearRampToValueAtTime(0, t + long);
    const gate = audio.createGain();
    gate.gain.value = 0.5;
    flap.connect(deep).connect(gate.gain);
    reed.connect(tone).connect(gate).connect(out).connect(audio.destination);
    reed.start(t); flap.start(t); reed.stop(t + long); flap.stop(t + long);
}

// quiet: Boxing Day, when his lordship has the floor. Only the clouds get in.
// more: extra lines from another hobby
export function startLan({ name, audio, quiet = false, more = [] }) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    const root = document.createElement('div');
    root.className = 'lan';
    root.innerHTML = '<svg width="0" height="0" style="position:absolute;width:0;height:0" aria-hidden="true"><defs><pattern id="lanDots" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><circle cx="3.5" cy="3.5" r="2" fill="#30103a" fill-opacity="0.5"/></pattern></defs></svg>';
    document.body.append(root);
    const live = () => root.isConnected; // false once the hidden door has been taken

    function puff(x, y, word) {
        const el = document.createElement('div');
        el.className = 'lan-cloud';
        el.innerHTML = cloud(word);
        document.body.append(el);
        const w = el.offsetWidth, side = between(-40, 40), at = (dx, dy, s, r) => `translate(${Math.max(-w * 0.1, Math.min(innerWidth - w * 0.9, x - w / 2 + dx))}px, ${y - w * 0.3 + dy}px) scale(${s}) rotate(${r}deg)`;
        el.animate([
            { transform: at(0, 20, 0.1, -20), opacity: 1 },
            { transform: at(side * 0.3, -14, 1.1, 6), opacity: 1, offset: 0.12 },
            { transform: at(side * 0.6, -40, 1, -4), opacity: 0.95, offset: 0.55 },
            { transform: at(side * 2, -innerHeight * 0.3, 1.7, 14), opacity: 0 }
        ], { duration: 3000, easing: 'ease-out' }).onfinish = () => el.remove();
    }

    if (quiet) {
        const seep = () => { if (!live()) return; puff(between(0.15, 0.85) * innerWidth, innerHeight * 0.93, pick(NOISES)); setTimeout(seep, between(4500, 8000)); };
        setTimeout(seep, 2500);
        return;
    }

    const back = Object.assign(document.createElement('div'), { className: 'lan-row back' });
    const front = Object.assign(document.createElement('div'), { className: 'lan-row' });
    back.setAttribute('aria-hidden', 'true');
    const closet = Object.assign(document.createElement('button'), { type: 'button', className: 'lan-closet', innerHTML: CLOSET });
    closet.setAttribute('aria-label', 'Open the closet');
    const crew = GUYS.map((o, i) => {
        const el = Object.assign(document.createElement('button'), { type: 'button', innerHTML: guy(o) });
        el.setAttribute('aria-label', 'Blame him');
        el.style.setProperty('--beat', 1.9 + (i * 7 % 5) * 0.25 + 's');
        el.addEventListener('click', () => rip(el, true));
        return el;
    });
    const rear = [4, 6, 2, 7, 1, 5, 3, 0, 4, 6].map(i => Object.assign(document.createElement('button'), { type: 'button', tabIndex: -1, innerHTML: guy({ ...GUYS[i], shirt: GUYS[(i + 3) % 8].shirt, eats: false }) }));
    front.append(...crew);
    back.append(...rear);
    root.append(back, front, closet);

    // As many men as fit, whichever way the phone is held
    function seat() {
        const tall = root.offsetHeight, room = innerWidth - tall * 0.62, fit = Math.max(1, Math.floor(room / (tall * 0.8) + 0.15));
        crew.forEach((el, i) => el.classList.toggle('gone', i >= fit));
        rear.forEach((el, i) => el.classList.toggle('gone', i >= Math.max(2, Math.round(room / (tall * 0.5)))));
    }
    seat();
    addEventListener('resize', () => { if (live()) seat(); });
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('here')));

    const bubble = Object.assign(document.createElement('div'), { className: 'lan-bubble' });
    bubble.setAttribute('aria-live', 'polite');
    document.body.append(bubble);
    const seated = () => crew.filter(el => !el.classList.contains('gone'));
    let hush = 0;
    function say(el, line) {
        clearTimeout(hush);
        bubble.classList.remove('said');
        bubble.textContent = line.replaceAll('{name}', name);
        const him = el.getBoundingClientRect(), w = bubble.offsetWidth, x = him.left + him.width / 2, left = Math.max(8, Math.min(innerWidth - w - 8, x - w * 0.4));
        bubble.style.left = left + 'px';
        bubble.style.bottom = root.offsetHeight * 0.93 + 10 + 'px';
        bubble.style.setProperty('--tail', Math.max(24, Math.min(w - 28, x - left)) + 'px');
        requestAnimationFrame(() => bubble.classList.add('said'));
        hush = setTimeout(() => bubble.classList.remove('said'), 3300);
    }

    let calm = 0;
    function rip(el, asked) {
        if (el.classList.contains('ripping')) return;
        const word = pick(NOISES), him = el.getBoundingClientRect();
        el.classList.add('ripping');
        setTimeout(() => el.classList.remove('ripping'), 900);
        toot(audio, word === 'pip' ? 0 : word.length / 9);
        puff(him.left + him.width * 0.5, him.top + him.height * 0.62, word);
        closet.classList.add('horror');
        clearTimeout(calm);
        calm = setTimeout(() => closet.classList.remove('horror'), 2600);
        if (asked || Math.random() < 0.5) {
            const others = seated().filter(q => q !== el);
            setTimeout(() => { if (live()) say(others.length ? pick(others) : el, pick(AFTER)); }, 950);
        }
    }

    closet.addEventListener('click', () => {
        const at = closet.getBoundingClientRect();
        closet.classList.add('horror');
        clearTimeout(calm);
        calm = setTimeout(() => closet.classList.remove('horror'), 2000);
        for (let i = 0; i < 9; i++) {
            const toy = Object.assign(document.createElement('div'), { className: 'lan-toy', textContent: pick(TOYS) });
            document.body.append(toy);
            const x = at.left + at.width * 0.3, y = at.top + at.height * between(0.2, 0.6), far = between(0.15, 0.9) * Math.min(innerWidth, 700), up = between(60, 260), turn = between(-700, 700);
            toy.animate([
                { transform: `translate(${x}px, ${y}px) scale(0.4)`, easing: 'ease-out' },
                { transform: `translate(${x - far * 0.5}px, ${y - up}px) rotate(${turn * 0.5}deg)`, offset: 0.4, easing: 'ease-in' },
                { transform: `translate(${x - far}px, ${innerHeight + 60}px) rotate(${turn}deg)` }
            ], { duration: between(1100, 1900), delay: i * 45, fill: 'backwards' }).onfinish = () => toy.remove();
        }
        say(pick(seated()), pick(['I said NOBODY open the closet.', 'It took me an hour to close that.', 'Shut it! Shut it! The kids will hear!', 'Lean on the door. Use your hips.']));
    });

    // Talk, talk, incident
    const lines = [...LINES, ...more].sort(() => Math.random() - 0.5);
    let n = 0;
    (function next() {
        if (!live()) return;
        if (n % 3 === 2) rip(pick(seated()), false);
        else say(pick(seated()), lines[(n - Math.floor(n / 3)) % lines.length]);
        n++;
        setTimeout(next, 4200);
    })();
}
