import assert from 'node:assert/strict';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
async function products(keyword) {
  const params = new URLSearchParams({ keyword, pageSize: '100' });
  const response = await fetch(base + '/api/san-pham?' + params);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.items.length, data.totalCount, 'Bộ dữ liệu kiểm thử vượt một trang');
  return data.items;
}
const ids = rows => new Set(rows.map(row => row.maSanPham));
const rice = await products('Bánh tráng');
const chicken = await products('Khô gà');
assert.ok(rice.length && chicken.length);
assert.deepEqual(ids(await products('Bánh tráng OR Khô gà')), new Set([...ids(rice), ...ids(chicken)]));
console.log('PASS TK-OR', rice.length, chicken.length);
const affordable = rice.filter(row => row.giaBan < 30000);
assert.ok(affordable.length);
assert.deepEqual(ids(await products('Bánh tráng AND < 30000')), ids(affordable));
console.log('PASS TK-AND', affordable.length);
const denied = await fetch(base + '/api/bao-cao/tong-quan-dieu-hanh');
assert.equal(denied.status, 401);
console.log('PASS QUYEN', denied.status);

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || path.join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
  headless: true
});
try {
  const page = await browser.newPage();
  await page.goto(base + '/san-pham?q=' + encodeURIComponent('Bánh tráng'), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(count => document.querySelectorAll('.snack-card').length === count, {}, rice.length);
  console.log('PASS UI-TIM', rice.length);
  await page.goto(base + '/san-pham?q=QA_KHONG_CO_52B7', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.body.innerText.includes('Chưa tìm thấy món ăn vặt phù hợp!'));
  await page.click('.ant-card button');
  await page.waitForSelector('.snack-card');
  console.log('PASS UI-RONG', await page.$$eval('.snack-card', cards => cards.length));
} finally {
  await browser.close();
}
