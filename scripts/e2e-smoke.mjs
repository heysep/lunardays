import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const PORT = 4723;
const BASE = `http://127.0.0.1:${PORT}`;
const ALLOWED = [/ReactNativeWebView is not available/, /Failed to load resource/];
let passed = 0;
const ok = (c, l) => { if (!c) throw new Error('FAIL: ' + l); passed++; console.log('  ok - ' + l); };
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const setInput = (page, i, v) => page.evaluate(({ idx, val }) => {
  const el = [...document.querySelectorAll('.field-input')][idx];
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, val);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, { idx: i, val: v });
const clickBtn = (page, name) => page.evaluate((n) => {
  [...document.querySelectorAll('button')].find((t) => t.innerText.includes(n))?.click();
}, name);
const text = (page) => page.evaluate(() => document.body.innerText);
const noBad = async (page, label) => {
  const t = await text(page);
  for (const bad of ['NaN', 'undefined', 'Infinity', '[object']) ok(!t.includes(bad), `노출 없음(${label}): ${bad}`);
};
let browser;
try {
  let up = false;
  for (let i = 0; i < 40 && !up; i++) { try { up = (await fetch(BASE)).ok; } catch { await wait(250); } }
  ok(up, 'preview 기동');
  browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' && !ALLOWED.some((re) => re.test(m.text()))) errs.push(m.text()); });
  page.on('pageerror', (e) => { if (!ALLOWED.some((re) => re.test(e.message))) errs.push(e.message); });
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  ok((await text(page)).includes('음력 달력'), '홈 타이틀');
  // 양력→음력: 2026-02-17 = 음력 2026년 1월 1일 (설날)
  await setInput(page, 0, '2026'); await setInput(page, 1, '2'); await setInput(page, 2, '17'); await wait(150);
  ok((await text(page)).includes('음력 2026년 1월 1일'), '양력→음력 (2026 설날)');
  // 음력→양력: 음력 2025-08-15 → 2025-10-06 (추석)
  await clickBtn(page, '음력 → 양력'); await wait(150);
  await setInput(page, 0, '2025'); await setInput(page, 1, '8'); await setInput(page, 2, '15'); await wait(150);
  ok((await text(page)).includes('2025년 10월 6일'), '음력→양력 (2025 추석)');
  // 윤달: 음력 2025 윤6월 1일 존재
  await setInput(page, 1, '6'); await setInput(page, 2, '1'); await clickBtn(page, '윤달이에요'); await wait(150);
  ok((await text(page)).includes('윤6월'), '윤달 표기');
  // 잘못된 날짜 방어
  await setInput(page, 0, '2026'); await wait(150);
  ok((await text(page)).includes('윤6월이 없'), '윤달 없는 해 안내');
  await noBad(page, '변환');
  // 기념일 추가 + D-day
  await clickBtn(page, '기념일'); await wait(150);
  await setInput(page, 0, '어머니 생신'); await setInput(page, 1, '8'); await setInput(page, 2, '15'); await wait(100);
  await clickBtn(page, '기념일 추가'); await wait(200);
  let t = await text(page);
  ok(t.includes('어머니 생신') && /D-(DAY|\d+)/.test(t), '기념일 추가 + D-day 표시');
  await noBad(page, '기념일');
  // 영속성: 리로드 후 유지
  await page.reload({ waitUntil: 'networkidle0' }); await clickBtn(page, '기념일'); await wait(200);
  ok((await text(page)).includes('어머니 생신'), '리로드 영속성');
  // 손상 localStorage 내성
  await page.evaluate(() => localStorage.setItem('lunardays.annivs', '{{{broken'));
  await page.reload({ waitUntil: 'networkidle0' }); await clickBtn(page, '기념일'); await wait(200);
  t = await text(page);
  ok(t.includes('아직 저장된 기념일이 없어요'), '손상 localStorage → 초기 상태 복구');
  await noBad(page, '복구 후');
  ok(errs.length === 0, '콘솔 에러 0건' + (errs.length ? ' — ' + errs[0] : ''));
  console.log(`\nE2E SMOKE PASS — ${passed} assertions`);
} finally { await browser?.close(); server.kill(); }
