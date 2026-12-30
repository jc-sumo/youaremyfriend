// The way in. After the music has looped twice (about a minute), a figure in a hat starts to
// flicker on screen, closer and closer to a small door. The door leads to game.js.
// To skip the wait while testing, add &lbj to a card's link.
(() => {
    const LOOPS_BEFORE_GHOST = 2;
    const GHOST_EVERY_MS = 3000;   // time between sightings, until the door is out
    const HINT_EVERY_MS = 9000;    // after that he just points now and then
    const BASE = new URL('.', document.currentScript.src).href;

    const CSS = `
    .hc-ghost { position: fixed; z-index: 60; width: clamp(110px, 24vw, 200px); pointer-events: none; opacity: 0;
        filter: drop-shadow(0 0 14px #b8ffe0); }
    .hc-door { position: fixed; left: 14px; bottom: 12px; z-index: 61; width: 64px; height: 100px; padding: 0; border: 0;
        background: none; cursor: pointer; opacity: 0; transition: opacity 2s; filter: drop-shadow(0 0 12px rgba(255, 205, 120, 0.8)); }
    .hc-door.out { opacity: 1; }
    .hc-door:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
    .hc-door svg { width: 100%; height: 100%; display: block; overflow: visible; }
    .hc-door .leaf { transform-origin: 8px 50px; transition: transform 0.9s; transform: scaleX(0.86); }
    .hc-door:hover .leaf, .hc-door.open .leaf { transform: scaleX(0.25); }
    .hc-ask { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; padding: 20px; background: rgba(4, 6, 10, 0.72); }
    .hc-ask div { width: min(360px, 100%); padding: 26px 22px; text-align: center; color: #f6ead0; background: #17120c;
        border: 1px solid #c79a52; border-radius: 4px; font-family: 'Cinzel', Georgia, serif; }
    .hc-ask p { font-size: 1.35rem; line-height: 1.4; margin-bottom: 20px; }
    .hc-ask button { min-height: 48px; margin: 4px; padding: 10px 22px; font: inherit; font-size: 1rem; cursor: pointer;
        color: #17120c; background: #e9bd6c; border: 1px solid #e9bd6c; border-radius: 3px; }
    .hc-ask button + button { color: #f6ead0; background: none; border-color: #8d7a5a; }
    .hc-ask button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    #hillCountry { position: fixed; inset: 0; z-index: 80; background: #e9b27c; }`;

    // A tall man in a Stetson, pointing down and to the left
    const GHOST = `<svg viewBox="0 0 200 300" aria-hidden="true"><g fill="#d9ffee">
        <path d="M58 52C80 60 128 60 152 50C146 60 136 64 128 65C130 78 128 92 120 102C112 110 98 110 92 102C84 92 82 78 83 65C74 64 64 60 58 52Z"/>
        <path d="M82 52C82 32 88 22 96 26C102 20 110 20 114 26C124 22 128 34 128 52C114 57 96 57 82 52Z"/>
        <path d="M83 74C76 70 74 84 80 92C83 92 85 88 85 84ZM127 74C135 70 137 84 131 92C128 92 126 88 126 84Z"/>
        <path d="M92 106C104 114 112 112 120 106C140 112 152 122 154 146L158 214L142 216L140 172L142 296H112L107 214L102 296H72L74 168L34 214L24 204L60 142C64 120 76 110 92 106Z"/>
        <path d="M34 214L14 236L10 232L20 214L8 222L6 218L24 204Z"/></g>
        <path d="M100 112L107 122L113 112L110 128L114 168L107 178L101 168L104 128Z" fill="#5f9c86"/></svg>`;

    const DOOR = `<svg viewBox="0 0 64 100" aria-hidden="true"><defs>
        <linearGradient id="hcSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb0c8"/><stop offset="0.5" stop-color="#ffd28a"/></linearGradient></defs>
        <path d="M2 98V32A30 30 0 0 1 62 32V98Z" fill="#8a6a43"/>
        <path d="M8 98V33A24 24 0 0 1 56 33V98Z" fill="url(#hcSky)"/>
        <circle cx="38" cy="45" r="6" fill="#fff3c4"/>
        <path d="M8 60C18 50 28 58 36 53C44 49 50 54 56 51V98H8Z" fill="#6f8a55"/>
        <path d="M30 60C40 66 24 74 34 82C40 88 36 94 34 98H50C52 88 48 82 42 76C36 70 44 64 34 60Z" fill="#a9d3cf"/>
        <g class="leaf"><path d="M8 98V33A24 24 0 0 1 56 33V98Z" fill="#5b3b21"/>
        <path d="M14 58V36A18 18 0 0 1 50 36V58ZM14 64H50V92H14Z" fill="#6f4a2b"/><circle cx="50" cy="62" r="2.6" fill="#ffd36b"/></g></svg>`;

    let door = null, ghost = null, sightings = 0, busy = false;

    function see(x, y, ms) {
        ghost.style.left = x + 'px';
        ghost.style.top = y + 'px';
        ghost.animate([{ opacity: 0.85 }, { opacity: 0.55 }], { duration: ms });
    }

    // Each sighting is a little nearer the door, and a little longer
    function haunt() {
        if (busy || document.hidden) return setTimeout(haunt, GHOST_EVERY_MS);
        const n = sightings++;
        const w = ghost.offsetWidth, h = w * 1.5;
        const near = Math.min(n / 4, 1);
        const x = (innerWidth - w) * (1 - near) * 0.95 + 62 * near;
        const y = (innerHeight - h) * (0.1 + 0.5 * near) - 60 * near;
        see(x, Math.max(0, y), 90 + 35 * Math.min(n, 5));
        if (n === 2) door.classList.add('out');
        setTimeout(haunt, n < 5 ? GHOST_EVERY_MS : HINT_EVERY_MS);
    }

    function appear() {
        if (door) return;
        document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
        ghost = Object.assign(document.createElement('div'), { className: 'hc-ghost', innerHTML: GHOST });
        door = Object.assign(document.createElement('button'), { className: 'hc-door', type: 'button', innerHTML: DOOR });
        door.setAttribute('aria-label', 'A small door');
        door.addEventListener('click', ask);
        document.body.append(ghost, door);
        haunt();
    }

    function ask() {
        if (busy || !door.classList.contains('out')) return;
        busy = true;
        door.classList.add('open');
        const loading = import(BASE + 'game.js'); // starts downloading while they decide
        loading.catch(() => {});
        const box = document.createElement('div');
        box.className = 'hc-ask';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', 'An invitation');
        box.innerHTML = '<div><p>Are you interested in a game?</p><button type="button">I am</button><button type="button">Not today</button></div>';
        const [yes, no] = box.querySelectorAll('button');
        const close = () => { box.remove(); busy = false; door.classList.remove('open'); door.focus(); };
        no.addEventListener('click', close);
        box.addEventListener('keydown', e => {
            if (e.key === 'Escape') close();
            if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === yes ? no : yes).focus(); }
        });
        yes.addEventListener('click', () => {
            // Phones only allow sound that starts inside a tap, so both are unlocked right here
            const voice = new Audio(BASE + 'voice/vista.mp3');
            voice.muted = true;
            voice.play().then(() => { if (voice.muted) voice.pause(); voice.currentTime = 0; }).catch(() => {});
            const Ctx = window.AudioContext || window.webkitAudioContext;
            const audio = Ctx ? new Ctx() : null;
            if (audio) audio.resume();
            yes.disabled = no.disabled = true;
            box.querySelector('p').textContent = 'The hinges are old. One moment.';
            loading.then(game => enter(game, box, voice, audio)).catch(err => {
                console.log('Hill Country could not start:', err);
                box.querySelector('p').textContent = 'The door turns out to be painted on. This device may not support 3D.';
                yes.remove();
                no.disabled = false;
                no.textContent = 'Go back';
            });
        });
        document.body.append(box);
        yes.focus();
    }

    function enter(game, box, voice, audio) {
        const root = document.createElement('div');
        root.id = 'hillCountry';
        const from = door.getBoundingClientRect();
        const shape = (t, r, b, l, round) => `inset(${t}px ${r}px ${b}px ${l}px round ${round}px ${round}px 0 0)`;
        const start = shape(from.top, innerWidth - from.right, innerHeight - from.bottom, from.left, 32);
        root.style.clipPath = start;
        document.body.append(root);

        const raf = window.requestAnimationFrame.bind(window);
        const world = game.start({ root, voice, audio, base: BASE, raf, wake: () => location.reload() });
        box.remove();

        // Stop the card's own animations so the phone can spend everything on the river
        const lastTimer = setTimeout(() => {}, 0);
        for (let i = 0; i <= lastTimer; i++) clearTimeout(i);
        window.requestAnimationFrame = () => 0;
        const music = document.getElementById('bgMusic');
        const fade = setInterval(() => {
            if (music.volume > 0.05) music.volume -= 0.05;
            else { music.pause(); clearInterval(fade); }
        }, 120);

        const grow = root.animate([{ clipPath: start }, { clipPath: shape(0, 0, 0, 0, 0) }],
            { duration: 2600, easing: 'cubic-bezier(0.6, 0, 0.2, 1)', fill: 'forwards' });
        grow.onfinish = () => {
            grow.cancel();
            root.style.clipPath = '';
            for (const el of [...document.body.children]) {
                if (el !== root && el !== music && el.tagName !== 'SCRIPT') el.remove();
            }
            document.body.className = '';
            world.arrive();
        };
    }

    // Called when a card starts playing
    window.watchForDoor = music => {
        if (new URLSearchParams(location.search).has('lbj')) return setTimeout(appear, 1500);
        let loops = 0, last = 0;
        const count = () => { if (++loops === LOOPS_BEFORE_GHOST) appear(); };
        music.addEventListener('timeupdate', () => {
            if (music.currentTime < last - 5) count(); // jumped back to the start
            last = music.currentTime;
        });
        // If the browser blocked the music, keep time by the clock instead
        setInterval(() => { if (music.paused && !document.hidden) count(); }, 27000);
    };
})();
