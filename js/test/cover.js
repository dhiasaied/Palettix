async (page) => {
  const c = await page.context().browser().newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  for (const n of ['holdpoint', 'handspoke', 'afterlabel', 'reluma', 'candlelist', 'promptside', 'closepass', 'craquel']) {
    await p.goto(`http://localhost:5201/${n}/`); await p.addStyleTag({ content: 'html{scrollbar-width:none!important}' }); await p.mouse.move(1400, 890); await p.waitForTimeout(n === 'closepass' ? 5500 : 2200);
    if (n === 'promptside') { for (let i = 0; i < 6; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(150); await p.waitForFunction(() => !document.querySelector('#go').disabled); if (i < 5) await p.keyboard.press('Space'); await p.waitForTimeout(200); } await p.waitForTimeout(1500); }
    await p.screenshot({ path: `.playwright-mcp/cover-${n}.png` });
  }
  await c.close(); return errs;
}
