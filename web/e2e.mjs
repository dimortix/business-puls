// E2E «Бизнес.Пульс» в headless Chrome (puppeteer-core) против запущенного стека.
// Кофейня (B) на ПК: все разделы и сценарии; тот же вход на телефоне; контрольная
// группа (A); пекарня, барбершоп, фудтрак; админка. Скриншоты — в каталог из argv.
// Запуск: cd web && BASE_URL=http://localhost:8081 npm run e2e [-- out-dir]
// Код выхода 2, если хоть одна проверка не прошла.
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:8080";
const ADMIN = process.env.ADMIN_TOKEN ?? "pulse-admin";
const OUT = process.argv[2] ?? "e2e-shots";
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
mkdirSync(OUT, { recursive: true });

const results = [];
const problems = []; // ошибки консоли и неожиданные ответы сервера
let current = "init";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const record = (step, status, note) => {
  results.push({ step, status, note });
  console.log(`${status.padEnd(4)} | ${step} | ${note}`);
};

const browser = await puppeteer.launch({ executablePath: CHROME, headless: "shell", args: ["--no-first-run", "--lang=ru-RU", "-AppleLanguages", "(ru-RU)"] }); // macOS: формат дат в полях по-русски

async function newPage(ctx) {
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`[${current}] pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Failed to load resource")) problems.push(`[${current}] console: ${m.text()}`);
  });
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (!u.pathname.startsWith("/api/")) return;
    // ожидаемые: 400 на битый CSV, 401 при обновлении сессии, 409 на повтор файла
    if (r.status() >= 500 || (r.status() >= 400 && ![400, 401, 409].includes(r.status()))) problems.push(`[${current}] ${r.status()} ${u.pathname}`);
  });
  page.on("dialog", (d) => void d.accept()); // confirm() при удалении
  return page;
}

async function step(name, fn) {
  current = name;
  try {
    const note = await fn();
    if (note === "SKIP") record(name, "SKIP", "нет данных для проверки");
    else record(name, "PASS", note ?? "ok");
  } catch (e) {
    record(name, "FAIL", e.message.split("\n")[0]);
  }
}

const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const text = (page) => page.evaluate(() => document.body.innerText);
const waitText = (page, needle, timeout = 15000) =>
  page.waitForFunction((n) => document.body.innerText.includes(n), { timeout }, needle);

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
}

/** Нет горизонтального скролла; если есть — назвать виновников. */
async function checkOverflow(page) {
  const bad = await page.evaluate(() => {
    const w = innerWidth;
    if (document.documentElement.scrollWidth <= w + 1) return null;
    return [...document.querySelectorAll("body *")]
      .filter((el) => el.getBoundingClientRect().right > w + 1)
      .slice(0, 3)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`);
  });
  must(!bad, `горизонтальный скролл: ${bad?.join(", ")}`);
}

/** Переход внутри SPA без перезагрузки: используем обычное клиентское переключение разделов. */
async function go(page, path) {
  await page.evaluate((p) => {
    history.pushState({}, "", p);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);
  await page.waitForSelector("h1", { timeout: 15000 });
  await sleep(900);
}

async function checkPage(page, name, title) {
  const h1 = await page.$eval("h1", (h) => h.textContent);
  must(h1.includes(title), `заголовок «${h1}», ожидали «${title}»`);
  await checkOverflow(page);
  await shot(page, name);
}

async function login(page, phone) {
  await page.goto(BASE + "/login", { waitUntil: "networkidle0" });
  await page.type("#phone", phone);
  await page.click("form button.btn-primary");
  await page.waitForFunction(() => /код\s+\d{4}/.test(document.body.innerText), { timeout: 10000 });
  const code = await page.evaluate(() => document.body.innerText.match(/код\s+(\d{4})/)[1]);
  await page.type("#code", code);
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0", timeout: 20000 }), page.click("form button.btn-primary")]);
  await page.waitForSelector("h1", { timeout: 15000 });
  await sleep(1200);
}

const clickText = (page, selector, needle) =>
  page.evaluate((s, n) => {
    const el = [...document.querySelectorAll(s)].find((e) => e.textContent.trim().startsWith(n));
    if (!el) return false;
    el.click();
    return true;
  }, selector, needle);

// ============================================================ кофейня (B), ПК
const ctxB = await browser.createBrowserContext();
const page = await newPage(ctxB);
await page.setViewport({ width: 1440, height: 900 });

await step("B-вход", async () => {
  await login(page, "+79001234567");
  must(new URL(page.url()).pathname === "/", `после входа ${page.url()}`);
});

await step("B-обзор", async () => {
  const hero = await page.$('section[aria-label^="Индекс здоровья"]');
  must(hero, "нет блока индекса");
  const label = await hero.evaluate((s) => s.getAttribute("aria-label"));
  must(/Индекс здоровья \d+ из 100/.test(label), `aria-label: ${label}`);
  const t = await text(page);
  const balance = await page.$eval(".balance-summary", e => e.innerText);
  must(/Расчётный остаток|Остаток из выписки/.test(balance) && balance.includes("₽"), "нет суммы или источника остатка");
  for (const n of ["Деньги на 30 дней", "Ближайшие платежи", "Что сделать", "Последние операции"]) must(t.includes(n), `нет блока «${n}»`);
  must(await page.$(".recharts-surface"), "график не нарисован");
  await checkPage(page, "desk-01-overview", "Обзор");
  must(await clickText(page, ".segmented button", "Выручка"), "нет переключателя «Выручка»");
  await waitText(page, "вероятный диапазон");
  return label;
});

await step("B-фокус с клавиатуры", async () => {
  await page.reload({ waitUntil: "networkidle0" });
  await page.keyboard.press("Tab");
  const skip = await page.evaluate(() => document.activeElement?.textContent?.trim());
  must(skip === "К содержимому", `первый Tab попал в «${skip}»`);
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => {
    const el = document.activeElement;
    return { tag: el?.tagName, text: el?.textContent?.trim(), w: getComputedStyle(el).outlineWidth, s: getComputedStyle(el).outlineStyle };
  });
  must(outline.tag === "A" && outline.s !== "none" && outline.w !== "0px", `фокус не виден: ${JSON.stringify(outline)}`);
  return `${outline.text}: outline ${outline.w}`;
});

await step("B-деньги и «что если»", async () => {
  await go(page, "/money");
  await waitText(page, "Что если");
  await checkPage(page, "desk-02-money", "Деньги");
  const before = await page.$eval('[aria-live="polite"]', (e) => e.innerText);
  await page.focus("#sim-pct");
  for (let k = 0; k < 10; k++) await page.keyboard.press("ArrowLeft");
  await sleep(400);
  const out = await page.$eval('output[for="sim-pct"]', (e) => e.textContent.trim());
  must(out === "−50 %", `ползунок показывает ${out}`);
  const after = await page.$eval('[aria-live="polite"]', (e) => e.innerText);
  must(after !== before && after.includes("было"), "результат не пересчитался");
  must((await text(page)).includes("с вашими изменениями"), "нет линии с изменениями");
  await shot(page, "desk-02b-money-sim");
  await clickText(page, "button", "Сбросить");
  await sleep(300);
  const reset = await page.$eval('[aria-live="polite"]', (e) => e.innerText);
  must(reset === before, "«Сбросить» не вернул исходный расчёт");
  await page.select("#sim-shift", "0");
  await waitText(page, "после переноса");
  await checkOverflow(page);
  await clickText(page, "button", "Сбросить");
  await page.waitForFunction(() => !document.body.innerText.includes("после переноса"));
  return after.split("\n")[0];
});

await step("B-операции и фильтры", async () => {
  await go(page, "/operations");
  await waitText(page, "Найдено");
  await checkPage(page, "desk-03-operations", "Операции");
  await clickText(page, ".segmented button", "Возвраты");
  await page.waitForFunction(() => location.search.includes("type=return"));
  await waitText(page, "Найдено");
  await sleep(800);
  const kinds = await page.$$eval("[data-type]", (els) => [...new Set(els.map((e) => e.dataset.type))]);
  must(kinds.length === 1 && kinds[0] === "return", `в фильтре «Возвраты»: ${kinds.join(", ")}`);
  await clickText(page, ".segmented button", "Все");
  await page.type("#op-min", "500"); // чеки кофейни 250–600 ₽
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.search.includes("min=500"));
  await sleep(1000);
  const amounts = await page.$$eval("[data-amount]", (els) => els.map((e) => Number(e.dataset.amount)));
  must(amounts.length > 0, "под фильтр «от 500 ₽» ничего не нашлось");
  must(amounts.every((a) => a >= 500), `суммы меньше 500: ${amounts.filter((a) => a < 500).slice(0, 3)}`);
  await clickText(page, "button", "Сбросить");
  await page.waitForFunction(() => location.search === "");
  await sleep(800);
  await clickText(page, "button", "Дальше");
  await waitText(page, "Показано 51–100");
  return `возвраты ок, ${amounts.length} операций ≥ 500 ₽ на странице, страница 2`;
});

await step("B-выручка", async () => {
  await go(page, "/analytics");
  await waitText(page, "Чистая выручка");
  await checkPage(page, "desk-04-analytics", "Выручка");
  const kpi = () => page.$eval(".card .text-\\[30px\\]", (e) => e.textContent);
  const vals = {};
  for (const p of ["7 дней", "30 дней", "90 дней"]) {
    await clickText(page, ".segmented button", p);
    await sleep(500);
    vals[p] = await kpi();
  }
  must(new Set(Object.values(vals)).size === 3, `KPI не меняется: ${JSON.stringify(vals)}`);
  await clickText(page, ".segmented button", "Свой");
  await page.waitForFunction(() => location.search.includes("from="));
  await clickText(page, ".segmented button", "Таблица");
  await page.waitForSelector("table thead");
  const th = await page.$$eval("table thead th", (els) => els.map((e) => e.textContent));
  must(th.includes("Средний чек"), `колонки: ${th}`);
  return JSON.stringify(vals);
});

await step("B-расходы: добавить и удалить", async () => {
  await go(page, "/expenses");
  await waitText(page, "Регулярные платежи");
  await checkPage(page, "desk-05-expenses", "Расходы");
  await clickText(page, "button", "Добавить расход");
  await page.waitForSelector("dialog[open]");
  must(await page.evaluate(() => document.querySelector("dialog[open]").contains(document.activeElement)), "фокус не в диалоге");
  await page.keyboard.press("Escape");
  await sleep(300);
  must(!(await page.$("dialog[open]")), "Esc не закрыл диалог");
  await clickText(page, "button", "Добавить расход");
  await page.waitForSelector("dialog[open]");
  await clickText(page, "dialog .segmented button", "Разовый");
  await page.type("#ex-name", "E2E тест");
  await page.type("#ex-amount", "1234");
  await clickText(page, "dialog button.btn-primary", "Добавить");
  await waitText(page, "«E2E тест» добавлен");
  // Уведомление появляется до завершения повторной загрузки списка.
  const removeButton = 'button[aria-label="Удалить «E2E тест»"]';
  await page.waitForSelector(removeButton, { visible: true, timeout: 15000 });
  await page.click(removeButton);
  await waitText(page, "«E2E тест» удалён");
  await page.waitForFunction((selector) => !document.querySelector(selector), { timeout: 15000 }, removeButton);
});

await step("B-советы", async () => {
  await go(page, "/advice");
  await waitText(page, "Актуальные");
  await checkPage(page, "desk-06-advice", "Советы");
  const has = await page.$$eval("button", (bs) => bs.some((b) => b.textContent.includes("Сделано")));
  if (!has) return "SKIP";
  await clickText(page, "button", "Сделано");
  await waitText(page, "Отмечено как выполненное");
});

await step("B-советник", async () => {
  await go(page, "/advisor");
  await waitText(page, "Что видит советник");
  await checkPage(page, "desk-07-advisor", "Советник");
  await clickText(page, "button", "Почему у меня такой индекс");
  await waitText(page, "По правилам сервиса");
  await waitText(page, "из 100");
  await checkOverflow(page);
});

await step("B-импорт: битый файл", async () => {
  await go(page, "/import");
  await checkPage(page, "desk-08-import", "Импорт данных");
  const bad = `${process.cwd()}/${OUT}/bad.csv`;
  writeFileSync(bad, "date,amount,type\nвчера,100,income\n");
  const input = await page.$('input[type="file"]');
  await input.uploadFile(bad);
  await page.evaluate(() => document.querySelector('input[type="file"]').dispatchEvent(new Event("change", { bubbles: true })));
  await waitText(page, "строка 2");
  await shot(page, "desk-08b-import-error");
});

await step("B-настройки", async () => {
  await go(page, "/settings");
  const t = await text(page);
  must(t.includes("+79001234567") && t.includes("Как считается индекс"), "нет телефона или объяснения индекса");
  await checkPage(page, "desk-09-settings", "Настройки");
});

// ============================================================ та же сессия, телефон
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
for (const [path, title, n] of [["/", "Обзор", "01"], ["/money", "Деньги", "02"], ["/operations", "Операции", "03"], ["/analytics", "Выручка", "04"],
  ["/expenses", "Расходы", "05"], ["/advice", "Советы", "06"], ["/advisor", "Советник", "07"], ["/import", "Импорт данных", "08"], ["/settings", "Настройки", "09"]]) {
  await step(`телефон ${path}`, async () => {
    await go(page, path);
    await sleep(500);
    await checkPage(page, `mob-${n}`, title);
    const aside = await page.$eval("aside", (a) => getComputedStyle(a).display);
    must(aside === "none", "боковое меню видно на телефоне");
  });
}
await step("телефон: лист «Ещё»", async () => {
  await clickText(page, "nav button", "Ещё");
  await page.waitForSelector("dialog[open]");
  const items = await page.$$eval("dialog[open] a", (as) => as.map((a) => a.textContent.trim()));
  must(items.includes("Расходы") && items.includes("Настройки"), `в листе: ${items}`);
  await shot(page, "mob-10-more");
  await page.keyboard.press("Escape");
  return items.join(", ");
});
await ctxB.close();

// ============================================================ контрольная группа (A)
await step("A-контрольная группа", async () => {
  const ctx = await browser.createBrowserContext();
  const p = await newPage(ctx);
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await login(p, "+79007654321");
  const t = await text(p);
  must(t.includes("контрольной группе"), "нет пометки о контрольной группе");
  must(!(await p.$('section[aria-label^="Индекс здоровья"]')), "у группы A виден индекс");
  const links = await p.$$eval("nav a", (as) => as.map((a) => a.getAttribute("href")));
  must(!links.includes("/money") && !links.includes("/advice"), `у группы A есть ${links}`);
  await go(p, "/money");
  must(new URL(p.url()).pathname === "/", "группу A пустило на /money");
  await checkOverflow(p);
  await shot(p, "groupA-overview");
  await ctx.close();
});

// ============================================================ другие бизнесы
for (const [phone, name, zone] of [["+79011111111", "bakery", "Всё хорошо"], ["+79022222222", "barbershop", ""], ["+79033333333", "foodtruck", ""]]) {
  await step(`бизнес ${name}`, async () => {
    const ctx = await browser.createBrowserContext();
    const p = await newPage(ctx);
    await p.setViewport({ width: 1440, height: 900 });
    await login(p, phone);
    const label = await p.$eval('section[aria-label^="Индекс здоровья"]', (s) => s.getAttribute("aria-label"));
    if (zone) must(label.includes(zone), `${label}`);
    await checkPage(p, `biz-${name}`, "Обзор");
    await ctx.close();
    return label;
  });
}

// ============================================================ админка
await step("админка", async () => {
  const ctx = await browser.createBrowserContext();
  const p = await newPage(ctx);
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto(BASE + "/admin", { waitUntil: "networkidle0" });
  await p.type("#admin-token", ADMIN);
  await clickText(p, "button", "Подключиться");
  await waitText(p, "Демо Кофе");
  await checkOverflow(p);
  await shot(p, "admin");
  await ctx.close();
});

await browser.close();

current = "итог";
if (problems.length) record("консоль и ответы сервера", "FAIL", [...new Set(problems)].slice(0, 6).join(" || "));
else record("консоль и ответы сервера", "PASS", "без ошибок");
const failed = results.filter((r) => r.status === "FAIL");
console.log(`\nИТОГ: ${results.filter((r) => r.status === "PASS").length} PASS, ${failed.length} FAIL, ${results.filter((r) => r.status === "SKIP").length} SKIP. Скриншоты: ${OUT}/`);
process.exitCode = failed.length ? 2 : 0;
