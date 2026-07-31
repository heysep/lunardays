/** assets/icon-600.png (정확히 600×600) 생성 */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
mkdirSync('assets', { recursive: true });
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 600, height: 600, deviceScaleFactor: 1 });
await page.goto(pathToFileURL('scripts/icon.html').href);
await page.screenshot({ path: 'assets/icon-600.png' });
await browser.close();
console.log('icon done');
