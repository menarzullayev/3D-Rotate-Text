import { loadPrefs, savePrefs } from './storage.js';

// ── Constants ─────────────────────────────────────────────────────────────────
export const SPEEDS = [
    { label: 'Slow',   duration: '30s' },
    { label: 'Normal', duration: '18s' },
    { label: 'Fast',   duration: '8s'  },
];

const DEFAULT_TEXT  = 'JavaScript · CSS · Node.js · React · Git · Linux · Python · Bash · SCSS · Cloudflare';
const SPAN_MIN      = 10;
const SPAN_MAX      = 60;
const SPAN_STEP     = 5;
const PARALLAX_DIV  = 22;

// ── DOM ───────────────────────────────────────────────────────────────────────
const root          = document.documentElement;
const boxEl         = document.getElementById('box');
const textContainer = document.getElementById('textContainer');

// ── State ─────────────────────────────────────────────────────────────────────
const prefs = loadPrefs();
const state = {
    text:      prefs.text      ?? DEFAULT_TEXT,
    spanCount: Number(prefs.spanCount) || 30,
    speed:     SPEEDS.find(s => s.duration === prefs.speed) ?? SPEEDS[1],
    gradient:  prefs.gradient !== false,
    isPaused:  false,
};

// ── Parallax ──────────────────────────────────────────────────────────────────
let curX = 0, curY = 0, tarX = 0, tarY = 0, rafParallax = null;

function lerp(a, b, t) { return a + (b - a) * t; }

function animateParallax() {
    curX = lerp(curX, tarX, 0.07);
    curY = lerp(curY, tarY, 0.07);
    boxEl.style.transform = `perspective(1000px) rotateY(${curX}deg) rotateX(${curY}deg)`;
    rafParallax = requestAnimationFrame(animateParallax);
}

function bindParallax() {
    document.addEventListener('mousemove', e => {
        if (e.target.closest('.controls, input, button')) return;
        tarX =  (e.clientX - window.innerWidth  / 2) / PARALLAX_DIV;
        tarY = -(e.clientY - window.innerHeight / 2) / PARALLAX_DIV;
    });
    document.addEventListener('touchmove', e => {
        const t = e.touches[0];
        tarX =  (t.clientX - window.innerWidth  / 2) / PARALLAX_DIV;
        tarY = -(t.clientY - window.innerHeight / 2) / PARALLAX_DIV;
    }, { passive: true });
    rafParallax = requestAnimationFrame(animateParallax);
}

export function resetParallax() {
    tarX = 0; tarY = 0;
}

// ── Cylinder builder ──────────────────────────────────────────────────────────
function buildCylinder() {
    const n     = state.spanCount;
    const angle = 360 / n;
    const texts = state.text.split('·').map(s => s.trim()).filter(Boolean);
    if (!texts.length) texts.push('');

    root.style.setProperty('--span-angle', `${angle}deg`);

    let html = '';
    for (let i = 1; i <= n; i++) {
        const label = texts[(i - 1) % texts.length];
        const hue   = Math.round(((i - 1) / n) * 360);
        const color = state.gradient
            ? `hsl(${hue}, 72%, 65%)`
            : 'rgba(255,255,255,0.88)';
        const shadow = state.gradient
            ? `0 0 .15em hsl(${hue}, 72%, 65%), 0 0 .5em hsl(${hue}, 72%, 45%)`
            : '0 0 .15em rgba(255,255,255,.5), 0 0 .5em rgba(255,255,255,.25)';
        html += `<span style="--i:${i};">` +
            `<i style="color:${color};text-shadow:${shadow};">${label}</i>` +
            `</span>`;
    }
    textContainer.innerHTML = html;
}

// ── Apply functions ───────────────────────────────────────────────────────────
export function applySpeed(speed) {
    state.speed = speed;
    root.style.setProperty('--anim-duration', speed.duration);
    savePrefs({ speed: speed.duration });
    document.querySelectorAll('.speed-btn').forEach(btn =>
        btn.classList.toggle('speed-btn--active', btn.dataset.duration === speed.duration));
}

export function toggleGradient() {
    state.gradient = !state.gradient;
    savePrefs({ gradient: state.gradient });
    buildCylinder();
    const btn = document.getElementById('gradientBtn');
    if (btn) {
        btn.textContent = state.gradient ? 'Gradient: ON' : 'Gradient: OFF';
        btn.classList.toggle('btn--active', state.gradient);
    }
}

export function setPaused(paused) {
    state.isPaused = paused;
    root.style.setProperty('--play-state', paused ? 'paused' : 'running');
    const btn = document.getElementById('pauseBtn');
    if (btn) {
        btn.textContent = paused ? 'Play' : 'Pause';
        btn.setAttribute('aria-pressed', String(paused));
    }
}

// ── Debounce ──────────────────────────────────────────────────────────────────
function debounce(fn, ms) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// ── Keyboard ──────────────────────────────────────────────────────────────────
function bindKeyboard() {
    document.addEventListener('keydown', e => {
        if (e.target.matches('input, textarea')) return;
        const si = SPEEDS.indexOf(state.speed);
        switch (e.key) {
            case ' ':         e.preventDefault(); setPaused(!state.isPaused);                         break;
            case 'ArrowRight':e.preventDefault(); if (si < SPEEDS.length-1) applySpeed(SPEEDS[si+1]); break;
            case 'ArrowLeft': e.preventDefault(); if (si > 0) applySpeed(SPEEDS[si-1]);               break;
            case 'g': case 'G': toggleGradient();                                                     break;
            case 'r': case 'R': resetParallax();                                                      break;
            case '?':           toggleHelp();                                                         break;
            case 'Escape':      closeHelp();                                                          break;
        }
    });
}

// ── Help modal ────────────────────────────────────────────────────────────────
function buildHelpModal() {
    const modal = document.createElement('div');
    modal.id = 'helpModal';
    modal.className = 'help-modal hidden';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', 'Keyboard shortcuts');
    modal.innerHTML = `
        <div class="help-modal__box">
            <button class="help-modal__close" id="helpClose" aria-label="Close">&#x2715;</button>
            <h2>Keyboard Shortcuts</h2>
            <table>
                <tr><td><kbd>Space</kbd></td><td>Pause / Play</td></tr>
                <tr><td><kbd>&#x2190;</kbd> <kbd>&#x2192;</kbd></td><td>Speed</td></tr>
                <tr><td><kbd>G</kbd></td><td>Toggle gradient</td></tr>
                <tr><td><kbd>R</kbd></td><td>Reset rotation</td></tr>
                <tr><td><kbd>?</kbd></td><td>Toggle this help</td></tr>
                <tr><td><kbd>Esc</kbd></td><td>Close help</td></tr>
                <tr><td>Mouse / touch</td><td>Tilt the cylinder</td></tr>
            </table>
        </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) closeHelp(); });
    document.getElementById('helpClose').addEventListener('click', closeHelp);
}

function toggleHelp() { document.getElementById('helpModal')?.classList.toggle('hidden'); }
function closeHelp()   { document.getElementById('helpModal')?.classList.add('hidden');  }

// ── Controls builder ──────────────────────────────────────────────────────────
function buildControls() {
    const nav = document.getElementById('controls');
    if (!nav) return;

    const row = document.createElement('div');
    row.className = 'controls__row';

    // Brand
    const brand = document.createElement('div');
    brand.className = 'controls__brand';
    brand.innerHTML = `
        <a href="https://github.com/menarzullayev" target="_blank" rel="noopener noreferrer">menarzullayev</a>
        <strong>3D Rotate Text</strong>
    `;

    // Pause
    const pauseBtn = document.createElement('button');
    pauseBtn.id = 'pauseBtn';
    pauseBtn.type = 'button';
    pauseBtn.className = 'btn btn--primary';
    pauseBtn.textContent = 'Pause';
    pauseBtn.setAttribute('aria-pressed', 'false');
    pauseBtn.addEventListener('click', () => setPaused(!state.isPaused));

    // Speed
    const speedGroup = document.createElement('div');
    speedGroup.className = 'ctrl-group';
    speedGroup.setAttribute('aria-label', 'Animation speed');
    SPEEDS.forEach(speed => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn speed-btn';
        btn.dataset.duration = speed.duration;
        btn.textContent = speed.label;
        btn.addEventListener('click', () => applySpeed(speed));
        speedGroup.appendChild(btn);
    });

    // Gradient toggle
    const gradientBtn = document.createElement('button');
    gradientBtn.id = 'gradientBtn';
    gradientBtn.type = 'button';
    gradientBtn.className = 'btn' + (state.gradient ? ' btn--active' : '');
    gradientBtn.textContent = state.gradient ? 'Gradient: ON' : 'Gradient: OFF';
    gradientBtn.addEventListener('click', toggleGradient);

    // Text input
    const textWrap = document.createElement('label');
    textWrap.className = 'text-input-wrap';
    textWrap.setAttribute('aria-label', 'Cylinder text (separate items with ·)');
    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.className = 'text-input';
    textInput.value = state.text;
    textInput.placeholder = 'Text · items · here';
    textInput.maxLength = 300;
    textInput.setAttribute('aria-label', 'Cylinder text');
    const onTextChange = debounce(() => {
        state.text = textInput.value || DEFAULT_TEXT;
        savePrefs({ text: state.text });
        buildCylinder();
    }, 350);
    textInput.addEventListener('input', onTextChange);
    textWrap.appendChild(textInput);

    // Right group: span slider + reset + help
    const rightGroup = document.createElement('div');
    rightGroup.className = 'ctrl-group ctrl-group--right';

    const sliderWrap = document.createElement('label');
    sliderWrap.className = 'slider-wrap';
    const sliderLabel = document.createElement('span');
    sliderLabel.textContent = 'Spans';
    const slider = document.createElement('input');
    slider.type  = 'range';
    slider.min   = SPAN_MIN;
    slider.max   = SPAN_MAX;
    slider.step  = SPAN_STEP;
    slider.value = state.spanCount;
    slider.className = 'size-slider';
    slider.setAttribute('aria-label', 'Number of spans');
    const countBadge = document.createElement('span');
    countBadge.className = 'slider-badge';
    countBadge.textContent = state.spanCount;
    slider.addEventListener('input', () => {
        state.spanCount = Number(slider.value);
        countBadge.textContent = state.spanCount;
        savePrefs({ spanCount: state.spanCount });
        buildCylinder();
    });
    sliderWrap.appendChild(sliderLabel);
    sliderWrap.appendChild(slider);
    sliderWrap.appendChild(countBadge);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn--icon';
    resetBtn.title = 'Reset rotation (R)';
    resetBtn.setAttribute('aria-label', 'Reset rotation');
    resetBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 12a9 9 0 1 0 9-9"/><polyline points="3 3 3 9 9 9"/></svg>`;
    resetBtn.addEventListener('click', resetParallax);

    const helpBtn = document.createElement('button');
    helpBtn.type = 'button';
    helpBtn.className = 'btn btn--icon';
    helpBtn.title = 'Keyboard shortcuts (?)';
    helpBtn.setAttribute('aria-label', 'Keyboard shortcuts');
    helpBtn.textContent = '?';
    helpBtn.addEventListener('click', toggleHelp);

    rightGroup.appendChild(sliderWrap);
    rightGroup.appendChild(resetBtn);
    rightGroup.appendChild(helpBtn);

    row.appendChild(brand);
    row.appendChild(pauseBtn);
    row.appendChild(speedGroup);
    row.appendChild(gradientBtn);
    row.appendChild(textWrap);
    row.appendChild(rightGroup);
    nav.appendChild(row);
}

// ── Init ──────────────────────────────────────────────────────────────────────
function init() {
    buildCylinder();
    buildControls();
    buildHelpModal();
    bindParallax();
    bindKeyboard();
    applySpeed(state.speed);
}

init();
