async (page) => {
  const br = page.context().browser(), B = 'http://localhost:5201/', out = {}, errs = [];
  const c = await br.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage();
  p.on('pageerror', e => errs.push(p.url() + ' ' + e.message));
  const open = async (n, w = 1200) => { await p.goto('about:blank'); await p.goto(B + n); await p.waitForTimeout(w); };
  const t = async (k, f) => { try { out[k] = await f(); } catch (e) { out[k] = 'FAIL ' + e.message.slice(0, 160); } };
  await t('hold reversible + undo', async () => {
    await open('holdpoint/'); await p.locator('#tags button').nth(4).click(); await p.waitForTimeout(400);
    const a = await p.locator('#plate').innerText(); const go = p.locator('#plate button').first(); await go.focus(); await p.keyboard.down('Enter'); await p.waitForTimeout(1800); await p.keyboard.up('Enter'); await p.waitForTimeout(500);
    const u = await p.locator('#undo').innerText(); const b = p.locator('#undo button'); if (await b.count()) await b.first().click(); await p.waitForTimeout(300); return [a.slice(0, 90), u, 'undo hidden ' + await p.locator('#undo').isHidden()];
  });
  await t('hold keyboard irreversible', async () => {
    await open('holdpoint/'); await p.locator('#plate .opt').nth(1).click(); await p.waitForTimeout(1200);
    const go = p.locator('#plate button', { hasText: 'Hold to pay all 14' }); await go.focus(); await p.keyboard.down('Space'); await p.waitForTimeout(2600); await p.keyboard.up('Space'); await p.waitForTimeout(400); return (await p.locator('#undo').innerText()) || (await p.locator('#sheet').innerText()).slice(0, 60);
  });
  await t('record', async () => { await p.locator('nav a').nth(2).click(); await p.waitForTimeout(300); return (await p.locator('#log').innerText()).slice(0, 120); });
  await t('csv', async () => { const d = p.waitForEvent('download', { timeout: 4000 }); await p.locator('#csv').click(); return (await d).suggestedFilename(); });
  await t('sos', async () => { await open('handspoke/'); await p.locator('#help').click(); await p.locator('#sos-opts button').first().click(); const m = await p.locator('#sos-msg').innerText(); await p.keyboard.press('Escape'); return [m, 'closed ' + await p.locator('#sos').isHidden()]; });
  await t('captions only', async () => { await p.locator('#lang button').nth(3).click(); await p.locator('a[href="#room"],button:has-text("Go into")').first().click(); await p.waitForTimeout(1200); await p.screenshot({ path: '.playwright-mcp/t1.png' }); return p.url(); });
  await t('room 360', async () => { await p.setViewportSize({ width: 360, height: 800 }); await p.waitForTimeout(300); const r = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && !e.closest('svg')).slice(0, 4).map(e => e.tagName + '.' + e.className + '#' + e.id + ' ' + Math.round(e.getBoundingClientRect().right))); await p.setViewportSize({ width: 1440, height: 900 }); return r; });
  await t('grid trip', async () => { await open('reluma/'); const r = []; for (let i = 0; i < 7; i++) { const risk = p.locator('.do.risk'); if (await risk.count() && await risk.first().isVisible()) { r.push(await p.locator('.do').first().innerText()); await risk.first().click(); await p.waitForTimeout(3500); r.push(await p.locator('#log').textContent().then(x => x.slice(0, 90))); break; } const s = p.locator('.step.risk'); if (await s.count()) { await s.first().click(); await p.waitForTimeout(200); continue; } await p.locator('.do').first().click(); await p.waitForTimeout(3000); } await p.keyboard.press('F2'); await p.waitForTimeout(500); await p.screenshot({ path: '.playwright-mcp/t2.png' }); await p.keyboard.press('F3'); await p.waitForTimeout(500); await p.screenshot({ path: '.playwright-mcp/t3.png' }); return r; });
  await t('recycle', async () => { await open('afterlabel/#sort', 2500); await p.screenshot({ path: '.playwright-mcp/t4.png' }); return 1; });
  await t('pause', async () => { await open('candlelist/'); await p.getByText('Pause everything').click(); await p.waitForTimeout(500); const v = await p.locator('#rest').isVisible(); await p.locator('#wake').click(); return [v, await p.locator('#rest').isHidden()]; });
  await t('promptside hold', async () => { await open('promptside/'); await p.locator('#stop').click(); await p.keyboard.press('Space'); await p.waitForTimeout(200); return ['resumed ' + await p.locator('#held').isHidden(), await p.locator('#stand small').innerText()]; });
  await t('craquel keys', async () => { await open('craquel/', 2000); await p.locator('#lamp').focus(); const a = await p.locator('#lamp').getAttribute('style'); for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300); const b = await p.locator('#lamp').getAttribute('style'); await p.locator('#lamp').hover(); const bb = await p.locator('#lamp').boundingBox(); await p.mouse.down(); await p.mouse.move(900, 300, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400); await p.screenshot({ path: '.playwright-mcp/t5.png' }); await p.locator('#marks button').nth(3).click(); await p.waitForTimeout(2000); await p.screenshot({ path: '.playwright-mcp/t6.png' }); return a !== b; });
  await t('skip link', async () => { await open('closepass/', 5500); await p.keyboard.press('Tab'); await p.screenshot({ path: '.playwright-mcp/cover-closepass.png' }); return p.evaluate(() => document.activeElement.className); });
  await c.close();
  const r = await br.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } }), q = await r.newPage(); q.on('pageerror', e => errs.push('rm ' + e.message));
  for (const n of ['holdpoint', 'handspoke', 'afterlabel', 'reluma', 'candlelist', 'promptside', 'closepass', 'craquel']) { await q.goto(B + n + '/'); await q.waitForTimeout(900); }
  for (const n of ['craquel', 'closepass', 'index']) await t('file ' + n, async () => { await q.goto('file:///C:/Users/Dhia/Downloads/first_video/full-stack/Palettix/' + (n === 'index' ? '' : n + '/') + 'index.html'); await q.waitForTimeout(1500); if (n === 'craquel') await q.screenshot({ path: '.playwright-mcp/t7.png' }); return q.title(); });
  await r.close();
  return { errs, out };
}
