// usage: node grade-pages.js <outdir> <page.html>...
const { chromium } = require('/home/user/skillslibrary/node_modules/playwright');
const AxeBuilder = require('/home/user/skillslibrary/node_modules/@axe-core/playwright').default;
const path = require('path'); const fs = require('fs');
(async () => {
  const [out, ...pages] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const results = {};
  for (const p of pages) {
    const name = path.basename(path.dirname(p));
    const r = (results[name] = {});
    for (const vp of [{ w: 1440, h: 900, tag: 'desktop' }, { w: 390, h: 844, tag: 'mobile' }]) {
      const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto('file://' + path.resolve(p), { waitUntil: 'load' }).catch(e => errors.push(String(e)));
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${out}/${name}-${vp.tag}.png`, fullPage: true });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      r[vp.tag] = { overflowPx: overflow, errors };
      if (vp.tag === 'desktop') {
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        r.axe = axe.violations.map((v) => `${v.id}(${v.impact})x${v.nodes.length}`);
        // Billing toggle by pointer: radio/switch/button/tab named annual or yearly
        const has = async () => { const t = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ''); return /9\.60/.test(t) && /23\.20/.test(t); };
        const cands = [page.getByRole('radio', { name: /annual|yearly/i }), page.getByRole('button', { name: /annual|yearly/i }), page.getByRole('tab', { name: /annual|yearly/i }), page.getByRole('switch'), page.getByLabel(/annual|yearly/i)];
        r.toggle = 'no accessible annual control';
        for (const c of cands) { if (await c.count()) { try { await c.first().click({ timeout: 2000, force: true }); await page.waitForTimeout(400); r.toggle = (await has()) ? 'annual prices shown' : 'clicked, annual prices not shown'; } catch (e) { r.toggle = 'click failed'; } break; } }
        // Keyboard: Tab to the billing control, then ArrowRight / Space / Enter
        await page.reload(); await page.waitForTimeout(300);
        r.keyboardToggle = 'billing control not reached by Tab';
        for (let i = 0; i < 30; i++) {
          await page.keyboard.press('Tab');
          const info = await page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return ''; return [a.getAttribute('role') || a.type || a.tagName, a.innerText || '', a.getAttribute('aria-label') || '', a.labels && a.labels[0] ? a.labels[0].innerText : ''].join('|'); });
          if (/monthly|annual|yearly|billing/i.test(info)) {
            for (const k of ['ArrowRight', 'Space', 'Enter']) { await page.keyboard.press(k); await page.waitForTimeout(300); if (await has()) { r.keyboardToggle = 'works by keyboard (' + k + ')'; break; } }
            if (r.keyboardToggle.startsWith('works')) break;
            r.keyboardToggle = 'reached, did not switch';
          }
        }
      }
      await ctx.close();
    }
  }
  await browser.close();
  fs.writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
})();
