// Visual QA for Rafale: drives a headless Chromium browser (Edge or Chrome) over the DevTools
// protocol against the interface dev server and saves one screenshot per scene.
//
// Usage (start `pnpm dev:ui` first):
//   node scripts/visual-qa.mjs [--browser <path>] [--out <dir>] [--url <url>]
//                              [--size 1440x900] [--locale en|tr|fr] [scene...]
// Scenes: training flow survival survival2 zen progress desk settings arcade onboarding
// (all of them when none is given). The browser can also be set with RAFALE_QA_BROWSER.
// Each screenshot is checked for overflow, and console errors are listed at the end.
// Reduced motion is emulated as off so the Survival effects show.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const ALL_SCENES = ['training', 'flow', 'survival', 'survival2', 'zen', 'progress', 'desk', 'settings', 'arcade', 'onboarding'];
const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];
// Edge updates may live only in versioned EdgeCore folders.
const EDGE_CORE = 'C:/Program Files (x86)/Microsoft/EdgeCore';
if (existsSync(EDGE_CORE)) {
  for (const v of readdirSync(EDGE_CORE).sort().reverse()) BROWSERS.push(`${EDGE_CORE}/${v}/msedge.exe`);
}
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const edge = opt('browser', process.env.RAFALE_QA_BROWSER || BROWSERS.find((p) => existsSync(p)));
const outDir = resolve(opt('out', 'qa-shots'));
const URL = opt('url', 'http://localhost:5173/');
const [W, H] = opt('size', '1440x900').split('x');
const LOCALE = opt('locale', 'en');
const scenes = args.length ? args : ALL_SCENES;
if (!edge) {
  console.error('No Chromium browser found; pass --browser <path>.');
  process.exit(1);
}
const width = Number(W);
const height = Number(H);
const PORT = 9338;
const profile = join(tmpdir(), `rafale-qa-${Date.now()}`);
mkdirSync(outDir, { recursive: true });

const proc = spawn(edge, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required',
  `--window-size=${width},${height}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error('no CDP target');
}
const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let nextId = 1;
const pending = new Map();
const consoleErrors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description ?? ''));
  return r.result.value;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [
  { name: 'prefers-color-scheme', value: 'dark' },
  { name: 'prefers-reduced-motion', value: 'no-preference' },
] });

const KEYBOARD = { language: 'en', layoutId: 'en-US', geometry: { enter: 'ansi', formFactor: 'laptop', platform: 'windows' } };

async function load(patch = {}, extraStorage = {}) {
  await send('Page.navigate', { url: URL });
  await sleep(1200);
  await evaluate(`(() => {
    localStorage.clear();
    const patch = ${JSON.stringify(patch)};
    const s = { locale: ${JSON.stringify(LOCALE)}, keyboard: ${JSON.stringify(KEYBOARD)}, onboardingDismissed: true, ...patch };
    localStorage.setItem('rafale:settings:v1', JSON.stringify(s));
    const extra = ${JSON.stringify(extraStorage)};
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  })()`);
  await send('Page.reload');
  await sleep(1800);
}

function keyEvent(ch) {
  if (ch === '\n') return { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' };
  if (ch === ' ') return { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' };
  const upper = ch.toUpperCase();
  const code = /[a-z]/i.test(ch) ? `Key${upper}` : '';
  return { key: ch, code, text: ch, unmodifiedText: ch, windowsVirtualKeyCode: /[a-z]/i.test(ch) ? upper.charCodeAt(0) : 0 };
}
async function typeKey(ch) {
  const e = keyEvent(ch);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...e });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: e.key, code: e.code, windowsVirtualKeyCode: e.windowsVirtualKeyCode });
}
async function press(key, code, vk) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
}
async function typeText(text, delay = 90, mistakeAt = -1) {
  for (let i = 0; i < text.length; i++) {
    if (i === mistakeAt) {
      await typeKey('x');
      await sleep(delay);
    }
    await typeKey(text[i]);
    await sleep(delay);
  }
}
async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  const file = join(outDir, `${LOCALE}-${width}-${name}.png`);
  writeFileSync(file, Buffer.from(data, 'base64'));
  const overflow = await evaluate(
    `({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, w: innerWidth, h: innerHeight })`,
  );
  console.log('saved', file, JSON.stringify(overflow));
}
const lessonText = () =>
  evaluate(`[...document.querySelectorAll('.rf-typing .rf-char')].map((s) => s.dataset.ch ?? (s.textContent === '·' ? ' ' : s.textContent)).join('')`);
const flowText = (root = '.rf-flow') =>
  evaluate(`[...document.querySelectorAll('${root} .rf-flow-char')].map((s) => s.dataset.ch ?? (s.textContent === '·' ? ' ' : s.textContent)).join('')`);

function seedHistory(lessons, courseId) {
  const now = Date.now();
  const day = 86400000;
  const sessions = [];
  let id = 0;
  for (let i = 0; i < 46; i++) {
    const t = now - (46 - i) * 0.6 * day - Math.random() * 3600000;
    const wpm = Math.round(24 + i * 0.55 + Math.sin(i / 2.3) * 4 + Math.random() * 3);
    const lesson = lessons[i % Math.min(lessons.length, 14)];
    const isTraining = i % 3 !== 2;
    sessions.push({
      id: `s${id++}`,
      mode: isTraining ? 'training' : 'flow',
      track: isTraining ? `training:en-US:${courseId}:${lesson}` : 'flow:en:time:30',
      layoutId: 'en-US',
      startedAt: t,
      durationMs: 40000 + Math.random() * 60000,
      wpm,
      accuracy: Math.round(900 + Math.random() * 95) / 10,
      chars: 150 + Math.round(Math.random() * 200),
      errors: Math.round(Math.random() * 8),
      ...(isTraining ? { stars: 1 + (i % 3), lesson: { courseId, lessonId: lesson } } : {}),
    });
  }
  const keyStats = {};
  for (const ch of 'abcdefghijklmnopqrstuvwxyz;,./') {
    const hits = 40 + Math.round(Math.random() * 300);
    const avg = 140 + Math.random() * 260 + ('qzxpy'.includes(ch) ? 160 : 0);
    keyStats[ch] = { hits, samples: hits, totalMs: Math.round(avg * hits), misses: Math.round(Math.random() * ('qzxb'.includes(ch) ? 30 : 6)) };
  }
  return {
    version: 1,
    sessions,
    keyStats: { 'en-US': keyStats },
    bests: { 'flow:en:time:30': { wpm: 52, accuracy: 97.2, at: now - day }, 'survival:en': { wpm: 61, accuracy: 96, score: 34, at: now - day } },
    ghosts: {},
  };
}

for (const scene of scenes) {
  try {
    if (scene === 'training') {
      await load({ modePrefs: { activeMode: 'training' } });
      await shot('training-idle');
      const text = await lessonText();
      await evaluate(`document.querySelector('.rf-typing')?.focus()`);
      await typeText(text.slice(0, 40), 110, 17);
      await sleep(400);
      await shot('training-typing');
      await typeText(text.slice(40), 35);
      await sleep(1400);
      await shot('training-result');
    } else if (scene === 'flow') {
      await load({ modePrefs: { activeMode: 'flow', practiceMode: 'words', practiceWordCount: 10, practiceLanguage: 'en' } });
      await sleep(600);
      await shot('flow-idle');
      const text = await flowText();
      await evaluate(`document.querySelector('.rf-flow')?.focus()`);
      await typeText(text.slice(0, 30), 90, 12);
      await shot('flow-typing');
      await typeText(text.slice(30), 40);
      await sleep(1400);
      await shot('flow-result');
    } else if (scene === 'survival') {
      await load({ modePrefs: { activeMode: 'survival', survivalLanguage: 'en' } }, { 'rafale:history:v1': seedHistory([1], 'top') });
      await sleep(800);
      await shot('survival-intro');
      await evaluate(`document.querySelector('.rf-surv')?.focus()`);
      for (let w = 0; w < 14; w++) {
        const word = await evaluate(`(() => { return [...document.querySelectorAll('.rf-surv-ch.is-word')].map((s) => s.textContent).join(''); })()`);
        if (!word) break;
        await typeText(word + ' ', 45);
      }
      await sleep(150);
      await shot('survival-hot');
      await sleep(16000);
      await shot('survival-result');
    } else if (scene === 'survival2') {
      await load({ survivalEffects: 'on', modePrefs: { activeMode: 'survival', survivalLanguage: 'en' } });
      await sleep(800);
      await evaluate(`document.querySelector('.rf-surv')?.focus()`);
      const word = () => evaluate(`[...document.querySelectorAll('.rf-surv-ch.is-word')].map((s) => s.textContent).join('')`);
      for (let w = 0; w < 18; w++) await typeText((await word()) + ' ', 38);
      await sleep(60);
      const st = await evaluate(`({ heat: getComputedStyle(document.querySelector('.rf-surv')).getPropertyValue('--heat'), lens: document.querySelector('.rf-surv').classList.contains('has-lens'), scale: document.querySelector('feDisplacementMap')?.getAttribute('scale') })`);
      console.log('survival at speed', JSON.stringify(st));
      await shot('survival-max');
      await typeKey('#');
      await sleep(250);
      const st2 = await evaluate(`({ heat: getComputedStyle(document.querySelector('.rf-surv')).getPropertyValue('--heat') })`);
      console.log('after error', JSON.stringify(st2));
      await shot('survival-after-error');
    } else if (scene === 'zen') {
      await load({ modePrefs: { activeMode: 'zen', zenLanguage: 'en' } });
      await sleep(600);
      const text = await flowText('.rf-zen');
      await evaluate(`document.querySelector('.rf-zen')?.focus()`);
      await typeText(text.slice(0, 120), 70, 30);
      await sleep(500);
      await shot('zen-typing');
      await press('Escape', 'Escape', 27);
      await sleep(700);
      await shot('zen-summary');
    } else if (scene === 'progress') {
      await load({ modePrefs: { activeMode: 'training' } });
      const info = await evaluate(`(() => {
        const sels = document.querySelectorAll('.rf-picker select, select.rf-select');
        const course = sels[0]?.value;
        const lessons = [...(sels[1]?.options ?? [])].map((o) => Number(o.value)).filter((n) => !Number.isNaN(n));
        return { course, lessons };
      })()`);
      await load({ modePrefs: { activeMode: 'training' } }, { 'rafale:history:v1': seedHistory(info.lessons.length ? info.lessons : [1], info.course ?? 'top') });
      await evaluate(`[...document.querySelectorAll('.rf-rail-item')].find((b) => b.id === 'rf-mode-progress')?.click()`);
      await sleep(1500);
      await shot('progress');
      await evaluate(`document.querySelector('.rf-main-progress')?.scrollTo(0, 9999)`);
      await sleep(300);
      await shot('progress-bottom');
    } else if (scene === 'desk') {
      await load({ modePrefs: { activeMode: 'flow' } });
      await evaluate(`(() => {
        const dt = new DataTransfer();
        dt.setData('text/plain', "# Notes on wind\\n\\nA **rafale** is a sudden gust — the kind that \\u201cpushes\\u201d you forward. It's short, sharp & over before you know it…\\n\\n- Keep your wrists light.\\n- Look at the text, not the keys.\\n\\nThe word comes from French; the gust comes from nowhere. \\u00a9 2026 \\u2603");
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
      })()`);
      await sleep(700);
      await shot('desk');
    } else if (scene === 'arcade') {
      await load({ modePrefs: { activeMode: 'arcade', arcadeDifficulty: 'normal', arcadeGameMode: 'campaign' } });
      await sleep(1500);
      await shot('arcade-menu');
    } else if (scene === 'settings') {
      await load({ modePrefs: { activeMode: 'training' } });
      await evaluate(`[...document.querySelectorAll('.rf-rail-tools button')].at(-1)?.click()`);
      await sleep(600);
      await shot('settings');
    } else if (scene === 'onboarding') {
      await load({ onboardingDismissed: false, modePrefs: { activeMode: 'training' } });
      await sleep(500);
      await shot('onboarding');
    }
  } catch (err) {
    console.log('scene failed', scene, err.message);
  }
}
if (consoleErrors.length) console.log('console errors:', consoleErrors.slice(0, 8));
ws.close();
proc.kill();
process.exit(0);
