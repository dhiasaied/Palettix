async (page) => {
  const c = await page.context().browser().newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage(), errs = [], over = [], low = {}, small = {}, names = [], B = 'http://localhost:5201/';
  p.on('pageerror', e => errs.push(p.url() + ' ' + e.message));
  const V = { '': [''], holdpoint: 0, handspoke: 0, afterlabel: 0, reluma: 0, candlelist: 0, promptside: 0, closepass: 0, craquel: 0 };
  for (const n in V) {
    await p.setViewportSize({ width: 1440, height: 900 }); await p.goto(B + (n && n + '/')); await p.waitForTimeout(900);
    const views = await p.evaluate(() => [...document.querySelectorAll('[data-view]')].map(s => s.dataset.view));
    for (const v of views.length ? views : ['']) {
      if (v) await p.evaluate(x => { location.hash = x; }, v);
      for (const w of [1440, 1024, 820, 360]) {
        await p.setViewportSize({ width: w, height: w < 500 ? 800 : 900 }); await p.waitForTimeout(350);
        const r = await p.evaluate(() => {
          const lum = c => { const f = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
          const rgb = s => { const m = s.match(/[\d.]+/g).map(Number); return m.length > 3 ? m : [...m, 1]; };
          const low = [], small = [], noname = [];
          for (const e of document.querySelectorAll('body *')) {
            if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('svg,[aria-hidden=true],.sr')) continue;
            const cs = getComputedStyle(e);
            if (e.matches('button,a,select,input:not([type=hidden])')) { const b = e.getBoundingClientRect(); if (b.width && (b.height < 24 || b.width < 24) && cs.display !== 'inline') small.push((e.innerText || e.id).slice(0, 24) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); if (!(e.innerText?.trim() || e.ariaLabel || e.labels?.length || e.getAttribute('aria-labelledby') || e.querySelector('img[alt]'))) noname.push(e.outerHTML.slice(0, 80)); }
            if (![...e.childNodes].some(t => t.nodeType === 3 && t.data.trim())) continue;
            if (e.disabled || e.closest(':disabled')) continue;
            let b = e, bg = null; while (b) { const k = rgb(getComputedStyle(b).backgroundColor); if (k[3] > .9) { bg = k; break; } b = b.parentElement; }
            if (!bg) bg = [255, 255, 255];
            const a = lum(rgb(cs.color)), d = lum(bg), cr = (Math.max(a, d) + .05) / (Math.min(a, d) + .05), px = parseFloat(cs.fontSize), big = px >= 24 || (px >= 18.6 && cs.fontWeight >= 700);
            if (cr < (big ? 3 : 4.5)) low.push(`${e.innerText.slice(0, 22)} ${cr.toFixed(1)}`);
          }
          return { sw: document.documentElement.scrollWidth - document.documentElement.clientWidth, low: [...new Set(low)].slice(0, 6), small: [...new Set(small)].slice(0, 5), noname };
        });
        if (r.sw > 0) over.push(`${n}#${v}@${w}: +${r.sw}`);
        if (r.low.length) low[`${n}#${v}`] = r.low; if (r.small.length) small[`${n}#${v}@${w}`] = r.small; names.push(...r.noname);
      }
      await p.setViewportSize({ width: 1440, height: 900 });
    }
  }
  await c.close(); return { errs, over, low, small, names: [...new Set(names)] };
}
