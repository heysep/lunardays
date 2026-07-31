/**
 * 스토어 스크린샷 636×1048 (318×524 @2x) 3장.
 * 사용법: npm run vite:build && node scripts/store-shots.mjs
 */
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const PORT = 4724;
const BASE = `http://127.0.0.1:${PORT}`;
mkdirSync('store-assets', { recursive: true });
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
const COPY = {
  shot1: '양력 날짜, 음력으로 바로',
  shot2: '음력 제사·생신도 양력으로',
  shot3: '음력 기념일 D-day 자동 계산',
};
const banner = (page, msg) => page.evaluate((m) => {
  let el = document.getElementById('shot-copy');
  if (!el) {
    el = document.createElement('div');
    el.id = 'shot-copy';
    el.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#7A3EDB;color:#fff;font-weight:800;font-size:17px;text-align:center;padding:14px 8px;z-index:99;font-family:Pretendard,sans-serif;word-break:keep-all';
    document.body.prepend(el);
    document.querySelector('.app').style.paddingTop = '76px';
  }
  el.textContent = m;
}, msg);
let browser;
try {
  let up = false;
  for (let i = 0; i < 40 && !up; i++) { try { up = (await fetch(BASE)).ok; } catch { await wait(250); } }
  if (!up) throw new Error('preview server did not start');
  browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 318, height: 524, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('lunardays.annivs', JSON.stringify([
      { id: 'a', name: '어머니 생신', month: 8, day: 15, isLeap: false, type: 'birthday' },
      { id: 'b', name: '할아버지 제사', month: 3, day: 9, isLeap: false, type: 'memorial' },
      { id: 'c', name: '아버지 생신', month: 11, day: 21, isLeap: false, type: 'birthday' },
    ]));
  });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await wait(300);
  // shot1: 양력→음력 (설날)
  await setInput(page, 0, '2026'); await setInput(page, 1, '2'); await setInput(page, 2, '17'); await wait(200);
  await banner(page, COPY.shot1); await wait(150);
  await page.screenshot({ path: 'store-assets/shot1.png' });
  // shot2: 음력→양력 (추석)
  await clickBtn(page, '음력 → 양력'); await wait(150);
  await setInput(page, 0, '2026'); await setInput(page, 1, '8'); await setInput(page, 2, '15'); await wait(200);
  await banner(page, COPY.shot2); await wait(150);
  await page.screenshot({ path: 'store-assets/shot2.png' });
  // shot3: 기념일 목록
  await clickBtn(page, '기념일'); await wait(250);
  await banner(page, COPY.shot3); await wait(150);
  await page.evaluate(() => document.querySelector('.anniv-list')?.scrollIntoView({ block: 'end' })); await wait(200);
  await page.screenshot({ path: 'store-assets/shot3.png' });
  console.log('shots done');
} finally { await browser?.close(); server.kill(); }
