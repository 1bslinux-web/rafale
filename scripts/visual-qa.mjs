// Visual QA for Rafale: drives a headless Chromium browser (Edge or Chrome) over the DevTools
// protocol against the interface dev server and saves one screenshot per scene.
//
// Usage (start `pnpm dev:ui` first):
//   node scripts/visual-qa.mjs [--browser <path>] [--out <dir>] [--url <url>]
//                              [--size 1440x900] [--locale en|tr|fr] [--port 9338]
//                              [--theme ultraviolet|daylight|high-contrast]
//                              [--scale 1] [--lesson course:number] [scene...]
// Scenes: training flow survival survival2 zen progress desk settings arcade arcade2 onboarding
// (all of them when none is given). "reel" records a stretch of Arcade as numbered frames with
// their timing in frames.txt, for ffmpeg (concat) to turn into the README animation. The browser can also be set with RAFALE_QA_BROWSER.
// Each screenshot is checked for overflow, and console errors are listed at the end.
// Reduced motion is emulated as off so the Survival effects show.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const ALL_SCENES = ['training', 'flow', 'survival', 'survival2', 'zen', 'progress', 'desk', 'settings', 'arcade', 'arcade2', 'onboarding'];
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
const THEME = opt('theme', 'ultraviolet');
const SCALE = Number(opt('scale', '1'));
const LESSON = opt('lesson', '');
// A port of its own lets several runs (one per group of scenes) work side by side.
const PORT = Number(opt('port', '9338'));
const scenes = args.length ? args : ALL_SCENES;
if (!edge) {
  console.error('No Chromium browser found; pass --browser <path>.');
  process.exit(1);
}
const width = Number(W);
const height = Number(H);
const profile = join(tmpdir(), `rafale-qa-${PORT}-${Date.now()}`);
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
const reel = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === 'Page.screencastFrame') {
    const { data, metadata, sessionId } = msg.params;
    ws.send(JSON.stringify({ id: nextId++, method: 'Page.screencastFrameAck', params: { sessionId } }));
    reel.push({ data, at: metadata.timestamp });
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
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: SCALE, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [
  { name: 'prefers-color-scheme', value: 'dark' },
  { name: 'prefers-reduced-motion', value: 'no-preference' },
] });

const KEYBOARD = { language: 'en', layoutId: 'en-US', geometry: { enter: 'ansi', formFactor: 'laptop', platform: 'windows' } };

// The first visit can be slow (Vite compiles on demand), so wait for the interface itself.
async function appReady() {
  for (let i = 0; i < 150; i++) {
    try {
      if (await evaluate(`document.querySelector('.rf-app') !== null`)) return;
    } catch {}
    await sleep(100);
  }
  throw new Error('the interface did not render');
}

/** Modes load on first use; waits until one is on screen. */
async function waitFor(selector) {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(`document.querySelector(${JSON.stringify(selector)}) !== null`)) return sleep(300);
    await sleep(100);
  }
  throw new Error(`${selector} did not appear`);
}

async function load(patch = {}, extraStorage = {}) {
  await send('Page.navigate', { url: URL });
  await sleep(200);
  await appReady();
  await evaluate(`(() => {
    localStorage.clear();
    const patch = ${JSON.stringify(patch)};
    const s = { locale: ${JSON.stringify(LOCALE)}, theme: ${JSON.stringify(THEME)}, keyboard: ${JSON.stringify(KEYBOARD)}, onboardingDismissed: true, ...patch };
    localStorage.setItem('rafale:settings:v1', JSON.stringify(s));
    const extra = ${JSON.stringify(extraStorage)};
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  })()`);
  await send('Page.reload');
  await sleep(300);
  await appReady();
  await sleep(700);
}

function keyEvent(ch) {
  if (ch === '\n') return { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' };
  if (ch === ' ') return { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' };
  const upper = ch.toUpperCase();
  const code = /[a-z]/i.test(ch) ? `Key${upper}` : '';
  // The app reads the physical key plus its modifiers, so capitals need Shift.
  const modifiers = /[A-Z]/.test(ch) ? 8 : 0;
  return { key: ch, code, modifiers, text: ch, unmodifiedText: ch, windowsVirtualKeyCode: /[a-z]/i.test(ch) ? upper.charCodeAt(0) : 0 };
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
  const bests = {
    'flow:en:time:30': { wpm: 52, accuracy: 97.2, at: now - day },
    'survival:en': { wpm: 61, accuracy: 96, score: 34, at: now - day },
  };
  lessons.forEach((lesson, i) => {
    bests[`training:en-US:${courseId}:${lesson}`] = { wpm: 40 + i, accuracy: 96, stars: i < 5 ? 3 : 2, at: now - day };
  });
  for (let i = 1; i <= 4; i++) bests[`training:en-US:top:${i}`] ??= { wpm: 38, accuracy: 95, stars: 4 - Math.min(3, i), at: now - day };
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
    bests,
    ghosts: {},
  };
}

// The words of the arcade live on a canvas, so the bot reads the engine from the React tree.
const arcade = (expression) =>
  evaluate(`(() => {
    const root = document.querySelector('.rf-arcade');
    const key = Object.keys(root ?? {}).find((k) => k.startsWith('__reactFiber$'));
    for (let f = root?.[key]; f; f = f.return) {
      for (let h = f.memoizedState; h && typeof h === 'object' && 'next' in h; h = h.next) {
        const e = Array.isArray(h.memoizedState) ? h.memoizedState[0] : null;
        if (e && typeof e.pressChar === 'function') return (${expression});
      }
    }
    return null;
  })()`);
/** Types the right character for the locked or lowest target until `done` or the time limit. */
async function playArcade(done, delay, limitMs = 45000) {
  const end = Date.now() + limitMs;
  while (Date.now() < end && !(await done())) {
    const ch = await arcade(`(() => {
      const s = e.snapshot();
      const low = [...s.enemies].sort((a, b) => b.y - a.y)[0];
      return s.expectedChar ?? low?.word[low.typed] ?? null;
    })()`);
    if (ch) await typeKey(ch);
    await sleep(ch ? delay : 60);
  }
}

for (const scene of scenes) {
  try {
    if (scene === 'training') {
      const [course, lesson] = LESSON.split(':');
      await load({ modePrefs: { activeMode: 'training', ...(LESSON ? { lastCourseId: course, lastLessonId: Number(lesson) } : {}) } });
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
      await load({ modePrefs: { activeMode: 'flow', practiceMode: 'words', practiceWords: 25, practiceLanguage: 'en' } });
      await waitFor('.rf-flow .rf-flow-char');
      await shot('flow-idle');
      const text = await flowText();
      await evaluate(`document.querySelector('.rf-flow')?.focus()`);
      await typeText(text.slice(0, 64), 80, 12);
      await shot('flow-typing');
      await typeText(text.slice(64), 40);
      await sleep(1400);
      await shot('flow-result');
    } else if (scene === 'survival') {
      await load({ modePrefs: { activeMode: 'survival', survivalLanguage: 'en' } }, { 'rafale:history:v1': seedHistory([1], 'top') });
      await waitFor('.rf-surv-ch.is-word');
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
      await waitFor('.rf-surv-ch.is-word');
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
      await waitFor('.rf-zen .rf-flow-char');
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
      await waitFor('.rf-arcade');
      await sleep(6000); // the demo behind the menu needs a moment to fill the sky
      await shot('arcade-menu');
      await press('Enter', 'Enter', 13);
      await sleep(900);
      await shot('arcade-banner');
      await playArcade(() => arcade('e.snapshot().kills >= 4'), 90);
      await sleep(1500);
      await typeKey(await arcade('[...e.snapshot().enemies].sort((a, b) => b.y - a.y)[0]?.word[0] ?? "a"'));
      await sleep(120);
      await shot('arcade-wave1');
      await playArcade(() => arcade('e.currentStatus !== "playing"'), 40);
      await sleep(900);
      await typeKey((await arcade('e.snapshot().offers[1]?.word[0]')) ?? 'a');
      await sleep(200);
      await shot('arcade-clear');
    } else if (scene === 'arcade2') {
      // Straight to the boss wave: the first four are marked as done.
      await load({ modePrefs: { activeMode: 'arcade', arcadeDifficulty: 'normal', arcadeGameMode: 'campaign' } });
      await waitFor('.rf-arcade');
      await press('Enter', 'Enter', 13);
      await sleep(300);
      await arcade('(e.wave = 4, e.nextSpawnIndex = 1e9, e.enemies = [], e.waveCorrectKeys = 90, 1)');
      await sleep(300);
      await press('Enter', 'Enter', 13);
      await sleep(300);
      await arcade('(e.combo = 11, e.nextSpawnIndex = e.wavePlan.enemies.length - 7, e.spawnClockMs = e.wavePlan.enemies.at(-7).spawnAtMs, e.score = 8400, 1)');
      await playArcade(() => arcade('e.snapshot().enemies.some((x) => x.variant === "boss" && x.y > 60)'), 260);
      await shot('arcade-boss');
      await playArcade(() => arcade('e.currentStatus !== "playing"'), 40);
      await sleep(1200);
      await shot('arcade-end');
    } else if (scene === 'reel') {
      await load({ modePrefs: { activeMode: 'arcade', arcadeDifficulty: 'normal', arcadeGameMode: 'campaign' } }, { 'rafale:arcade:best:v1': { 'campaign:normal': 14200 } });
      await waitFor('.rf-arcade');
      await press('Enter', 'Enter', 13);
      await sleep(300);
      // Join the fourth wave while it is busy.
      await arcade('(e.wave = 3, e.nextSpawnIndex = 1e9, e.enemies = [], e.score = 5180, 1)');
      await sleep(300);
      await press('Enter', 'Enter', 13);
      await sleep(200);
      await arcade('(e.combo = 5, e.nextSpawnIndex = Math.max(0, e.wavePlan.enemies.length - 16), e.spawnClockMs = e.wavePlan.enemies.at(e.nextSpawnIndex + 3).spawnAtMs, e.empCharge = 100, 1)');
      await sleep(900);
      await send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 2 });
      await sleep(400);
      await playArcade(() => arcade('e.currentStatus !== "playing"'), 88, 20000);
      await sleep(1100);
      const word = await arcade('e.snapshot().offers[1]?.word ?? ""');
      if (word) await typeText(word, 130);
      await sleep(1000);
      await send('Page.stopScreencast');
      const frames = join(outDir, 'reel');
      mkdirSync(frames, { recursive: true });
      const list = reel.map((f, i) => {
        const name = `${String(i).padStart(4, '0')}.jpg`;
        writeFileSync(join(frames, name), Buffer.from(f.data, 'base64'));
        return `file '${name}'\nduration ${Math.max(0.001, (reel[i + 1]?.at ?? f.at + 0.04) - f.at).toFixed(4)}`;
      });
      writeFileSync(join(frames, 'frames.txt'), `${list.join('\n')}\n`);
      console.log('saved', frames, reel.length, 'frames', (reel.at(-1).at - reel[0].at).toFixed(1), 's');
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
