import { $, $$, views, choice, say, esc } from './lib.js';

// ---------- the candle: twelve weeks, read from the flame down ----------
const WEEKS = [[2, 'This week', 'today'], [3, 'Letters go out', 'tell'], [5, 'Bank meets you', 'papers'], [8, 'The flat', 'family'], [12, 'Tax return', 'papers']];
function taper() {
  const wide = innerWidth > 1080;
  // vertical beside the page, lying on its side on small screens
  const pos = w => (w - 2) / 10;
  $('#taper').innerHTML = wide ? `<svg viewBox="0 0 250 640" role="img" aria-label="Week 2 of 12. ${WEEKS.map(w => `Week ${w[0]}: ${w[1]}`).join('. ')}">
    <g class="flame"><path d="M34 0c15 22 21 32 21 46a21 21 0 0 1-42 0C13 32 19 22 34 0z" fill="#ffb84d"/><path d="M34 30c7 10 10 15 10 22a10 10 0 0 1-20 0c0-7 3-12 10-22z" fill="#fff3d6"/></g>
    <path d="M34 62v18" stroke="var(--ink)" stroke-width="3"/>
    <path d="M16 84c8-5 28-5 36 0v556H16z" fill="${document.documentElement.hasAttribute('data-light') ? '#fffaf0' : '#f5e7cc'}"/>
    <path d="M52 92c8 4 7 26 4 30-3 3-4-4-4-8z" fill="${document.documentElement.hasAttribute('data-light') ? '#fffaf0' : '#f5e7cc'}"/>
    ${Array.from({ length: 11 }, (_, i) => `<path d="M16 ${112 + i * 49}h12" stroke="#b39a7d" stroke-width="2"/>`).join('')}
    ${WEEKS.map(w => { const y = 112 + pos(w[0]) * 490; return `<a href="#${w[2]}" class="wk ${w[0] === 2 ? 'now' : ''}"><rect x="62" y="${y - 24}" width="188" height="48" fill="transparent"/><path d="M60 ${y}h14" stroke="var(--line)" stroke-width="1.5"/><text x="84" y="${y - 2}">${w[1]}</text><text x="84" y="${y + 17}" style="font-weight:400;fill:var(--soft)">week ${w[0]}</text></a>`; }).join('')}</svg>`
    : `<svg viewBox="0 0 700 120" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Week 2 of 12"><g class="flame"><path d="M44 2c12 18 18 27 18 39a18 18 0 0 1-36 0C26 29 32 20 44 2z" fill="#ffb84d"/></g><path d="M44 56v12" stroke="var(--ink)" stroke-width="3"/><path d="M26 70h674v24H26z" fill="#f5e7cc"/>${Array.from({ length: 11 }, (_, i) => `<path d="M${44 + i * 63} 70v8" stroke="#8d755b" stroke-width="2"/>`).join('')}</svg>`;
}
addEventListener('resize', taper);

// ---------- today ----------
const THINGS = [
  { t: 'Ask for six copies of the death certificate', when: 'before Thursday', body: ['The registry office is open until 16:00. You can also ask online, and we have filled in the form with what you already told us.', 'Most families need about six. The bank, the pension office and the insurer each keep one.'], why: ['If it waits', 'It can wait until Thursday. After that the bank meeting has to move.'], act: 'Send the request', after: 'Requested. Six copies arrive by post on Friday.' },
  { t: 'Choose the music for Saturday', when: 'by tonight', body: ['Mr Fekete from the funeral home asked for two pieces. Tamás suggested the Schubert she used to play on Sundays.', 'You can answer with just a yes.'], why: ['If it waits', 'He will choose something simple, and that would be all right too.'], act: 'Say yes to the Schubert', after: 'Mr Fekete has your answer.' },
  { t: 'Tell the pension office', when: 'this week', body: ['One letter. It is already written, with the dates you gave us. Read it first if you would like to.'], why: ['If it waits', 'It can wait until next week. A payment that arrives after today would need to be returned.'], act: 'Read the letter', go: 'tell' },
];
let openAt = 0;
const WORDS = ['Nothing', 'One thing', 'Two things', 'Three things'];
function today() {
  const left = THINGS.filter(t => !t.done).length;
  $('#t-h').textContent = left ? `${WORDS[left]} today. The rest can wait.` : 'That is all for today.';
  $('#t-l').textContent = left ? 'There are 23 other things on the list. None of them matters this week, so they are not shown.' : 'The next thing is on Thursday. We will keep it until then.';
  $('#things').innerHTML = THINGS.map((x, i) => `<article class="thing ${x.done ? 'gone' : ''}"><button aria-expanded="${openAt === i && !x.done}" data-i="${i}" ${x.done ? 'disabled' : ''}><h2>${x.t}</h2><span class="when">${x.done || x.when}</span></button>
  ${openAt === i && !x.done ? `<div class="in"><div>${x.body.map(b => `<p>${b}</p>`).join('')}<div class="row"><button class="do" data-act="do">${x.act}</button><button class="say" data-act="give">Give it to Tamás</button><button class="say" data-act="wait">Not today</button></div></div><aside><b>${x.why[0]}</b>${x.why[1]}</aside></div>` : ''}</article>`).join('');
}
$('#things').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.i) { openAt = openAt === +b.dataset.i ? -1 : +b.dataset.i; today(); $(`#things [data-i="${b.dataset.i}"]`).focus(); return; }
  const x = THINGS[openAt], a = b.dataset.act;
  if (a === 'do' && x.go) { location.hash = x.go; return; }
  x.done = a === 'do' ? 'Done' : a === 'give' ? 'Tamás has it' : 'Moved to tomorrow';
  if (a === 'give') { TASKS.push({ t: x.t, who: 'Tamás' }); family(); }
  say(a === 'do' ? x.after || 'Done' : x.done);
  openAt = THINGS.findIndex(t => !t.done);
  today();
  ($('#things .do') || $('#t-h')).focus?.();
});

// ---------- who to tell ----------
const FACTS = { name: 'Edith Varga', born: '3 May 1941', died: '8 December 2026', you: 'Hanna Varga' };
$('#facts').innerHTML = Object.entries({ name: 'Her full name', born: 'Born', died: 'Died', you: 'Letters come from' }).map(([k, l]) => `<div><dt id="l-${k}">${l}</dt><dd contenteditable="plaintext-only" role="textbox" aria-labelledby="l-${k}" data-k="${k}">${FACTS[k]}</dd></div>`).join('');
$('#facts').addEventListener('input', e => { FACTS[e.target.dataset.k] = e.target.textContent.trim(); letter(); });
const ORGS = [
  ['Pension office', 'Payments stop. They check if you are owed anything', 'Please stop her pension payments and tell us if a survivor’s payment applies', 1],
  ['Danube Savings Bank', 'Her account is protected, not closed', 'Please protect her account and tell us what you need before our meeting', 1],
  ['Health insurer', 'Cover ends. Unused months are paid back', 'Please end her cover and return any unused premium', 1],
  ['Electricity', 'The contract moves to you until the flat is settled', 'Please move the contract to my name for now. The flat is still in use', 1],
  ['Telephone', 'You can keep the number. Her voicemail is saved first', 'Please do not end the line yet. We would like to save her voicemail greeting first', 0],
  ['City library', 'Four books are out. No fines', 'She has four books at home. We will return them this month', 0],
  ['Piano tuner, Mr Sipos', 'He comes every January', 'She will not need the January visit. Thank you for all the years you came', 0],
].map(o => ({ n: o[0], s: o[1], ask: o[2], on: !!o[3] }));
let look = 0, tone = 'plain';
function orgs() {
  $('#orgs').innerHTML = ORGS.map((o, i) => `<div class="org"><input type="checkbox" data-c="${i}" aria-label="Write to ${o.n}" ${o.on ? 'checked' : ''} ${o.sent ? 'disabled' : ''}><button data-l="${i}" aria-pressed="${i === look}"><b>${o.n}</b><span>${o.sent ? 'Sent today. No answer needed from you' : o.s}</span></button></div>`).join('');
  const n = ORGS.filter(o => o.on && !o.sent).length;
  $('#send').textContent = n ? `Send ${n} ${n === 1 ? 'letter' : 'letters'}` : 'No letters chosen';
  $('#send').disabled = !n;
  letter();
}
function letter() {
  const o = ORGS[look], f = Object.fromEntries(Object.entries(FACTS).map(([k, v]) => [k, esc(v)]));
  $('#letter').innerHTML = tone === 'plain'
    ? `To ${o.n}\n\nI am writing to tell you that ${f.name}, born ${f.born}, died on ${f.died}.\n\n${o.ask}.\n\nA copy of the death certificate will follow. Please write to me at this address and not by telephone.\n\n${f.you}`
    : `To everyone at ${o.n}\n\nMy mother, ${f.name}, died on ${f.died}. She was born on ${f.born}.\n\nThank you for looking after her affairs. ${o.ask}.\n\nA copy of the death certificate will follow. It would help me if you could write and not call.\n\nWith thanks,\n${f.you}`;
}
$('#orgs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { look = +b.dataset.l; orgs(); $(`[data-l="${look}"]`).focus(); } });
$('#orgs').addEventListener('change', e => { const i = e.target.dataset.c; ORGS[i].on = e.target.checked; look = +i; orgs(); $(`[data-c="${i}"]`).focus(); });
choice($('#tone'), v => { tone = v; letter(); });
$('#send').addEventListener('click', () => {
  const l = ORGS.filter(o => o.on && !o.sent);
  l.forEach(o => { o.sent = true; });
  const p = THINGS[2];
  if (ORGS[0].sent) { p.done = 'Done'; if (openAt === 2) openAt = -1; today(); }
  orgs();
  $('#sent').textContent = `${l.length} sent. Answers will come here, and we will only show you the ones that need you.`;
});

// ---------- papers ----------
const lines = n => Array.from({ length: n }, (_, i) => `<path d="M0 ${62 + i * 13}h${[130, 118, 130, 96, 130, 74][i % 6]}" stroke="#bca78f" stroke-width="3"/>`).join('');
const art = { seal: `<circle cx="104" cy="162" r="17" fill="#8a4b10"/>${lines(6)}`, rows: `${lines(5)}<path d="M0 140h130M0 160h130M65 128v48" stroke="#bca78f" stroke-width="2"/>`, will: `${lines(7)}<path d="M4 172c14-22 20 10 32-8s16 8 34-6" fill="none" stroke="#33261f" stroke-width="2.5"/>`, card: '<rect x="4" y="66" width="122" height="76" rx="6" fill="none" stroke="#33261f" stroke-width="2.5"/><circle cx="32" cy="98" r="13" fill="#bca78f"/><path d="M58 90h54M58 106h40M18 126h94" stroke="#bca78f" stroke-width="3"/>' };
const PAPERS = [{ n: 'Will', s: 'From 2019. Signed and witnessed', a: 'will' }, { n: 'Identity card', s: 'Both sides', a: 'card' }, { n: 'Death certificate', s: 'Six copies come on Friday', gap: 'On its way' }, { n: 'Bank statement', s: 'November', a: 'rows' }, { n: 'Marriage certificate', s: 'Budapest, 1964', a: 'seal' }, { n: 'Flat contract', s: 'Tamás thinks it is in the blue folder', gap: 'Not found yet' }];
function papers() {
  const g = PAPERS.filter(p => p.gap).length;
  $('#p-h').textContent = g ? `${PAPERS.length - g} papers here, ${g} to come` : 'Every paper is here';
  $('#papers').innerHTML = PAPERS.map((p, i) => `<li class="${p.gap ? 'gap' : ''}"><button data-i="${i}"><div class="sheet">${p.gap || `<svg viewBox="0 0 130 190" aria-hidden="true"><text y="20" font-family="Alegreya" font-size="${p.n.length > 14 ? 14 : 18}" fill="#33261f">${esc(p.n.slice(0, 22))}</text><path d="M0 34h130" stroke="#33261f"/>${art[p.a || 'seal']}</svg>`}</div><b>${esc(p.n)}</b><span>${esc(p.s)}</span></button></li>`).join('');
}
$('#papers').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const p = PAPERS[b.dataset.i];
  if (p.gap) { $('#p-msg').textContent = p.n === 'Flat contract' ? 'Asked Tamás to look in the blue folder.' : 'Nothing to do. It comes by post.'; if (p.n === 'Flat contract') { p.s = 'Tamás is looking'; papers(); } } else $('#p-msg').textContent = `${p.n}: ready to attach to a letter. The bank will need it.`;
});
$('#file').addEventListener('change', e => { for (const f of e.target.files) PAPERS.push({ n: f.name.replace(/\.[^.]+$/, ''), s: 'Added by you today', a: 'seal' }); papers(); $('#p-msg').textContent = 'Added. It stays in this browser tab.'; });

// ---------- family ----------
const WHO = [['Hanna', 'Budapest', 'Europe/Budapest'], ['Tamás', 'Toronto', 'America/Toronto'], ['Zsófia', 'Lyon', 'Europe/Paris']];
const TASKS = [{ t: 'Meet the bank on 14 January', who: 'Hanna' }, { t: 'Empty the fridge at the flat', who: 'Hanna' }, { t: 'Return four library books', who: 'Hanna' }, { t: 'Save the voicemail greeting', who: 'Tamás' }, { t: 'Water the balcony plants', who: 'Zsófia' }, { t: 'Write to her choir', who: 'Zsófia' }];
function family() {
  const c = WHO.map(w => [w[0], TASKS.filter(t => t.who === w[0]).length]).sort((a, b) => b[1] - a[1]);
  $('#f-l').textContent = c[0][1] - c[2][1] > 1 ? `${c[0][0]} is carrying ${c[0][1]} things and ${c[2][0]} ${c[2][1] || 'none'}. Moving one would even it out.` : 'It is shared evenly right now.';
  $('#people').innerHTML = WHO.map(([n, p, z]) => `<section aria-label="${n}"><header><h2>${n}</h2><p>${p}, ${new Date().toLocaleTimeString('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit' })} there</p></header><ul>${TASKS.map((t, i) => t.who === n ? `<li>${t.t}<select data-i="${i}" aria-label="Who does: ${t.t}">${WHO.map(w => `<option ${w[0] === n ? 'selected' : ''} value="${w[0]}">${w[0] === n ? n + ' has this' : 'Give to ' + w[0]}</option>`).join('')}</select></li>` : '').join('') || '<li>Nothing for now</li>'}</ul></section>`).join('');
}
$('#people').addEventListener('change', e => { const t = TASKS[e.target.dataset.i]; t.who = e.target.value; family(); say(`${t.who} has it now`); $(`#people select[data-i="${e.target.dataset.i}"]`).focus(); });

$('#light').addEventListener('click', e => { const on = document.documentElement.toggleAttribute('data-light'); e.target.textContent = on ? 'Evening' : 'Daylight'; taper(); });
$('#pause').addEventListener('click', () => $('#rest').showModal());
$('#wake').addEventListener('click', () => $('#rest').close());
taper(); today(); orgs(); papers(); family();
views();
