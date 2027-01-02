import { $, h, toast, copy, save, ask, confirmAsk } from './dom.js';
import { loadFeed, passes, week, dayKey, ago, longDate, payText, placeText, DEFAULT_FILTERS, DAY } from './feed.js';
import { matches, pieces, list, letter, unfinished, sameRole, FIELDS, DEFAULT_SKILLS, DEFAULT_LETTER } from './words.js';
import { vault } from './vault.js';

const main = $('#main');
const wide = matchMedia('(min-width: 1000px)');
let feed = null, feedError = null, hasVault = false;

const remember = (k, v) => { try { localStorage.setItem('career-studio:' + k, JSON.stringify(v)); } catch { /* private browsing */ } };
const recall = k => { try { return JSON.parse(localStorage.getItem('career-studio:' + k)); } catch { return null; } };
const filters = { ...DEFAULT_FILTERS, ...recall('filters') };
let pickedDay = null;

const skills = () => vault.state?.skills || DEFAULT_SKILLS;
const appFor = job => vault.state?.apps.find(a => a.status !== 'withdrawn' && sameRole(a.job, job));
const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };
const mark = (text, on = skills()) => pieces(text, on).map(p => p.hit ? h('mark', null, p.text) : p.text);
const link = (href, text, props) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', ...props }, text);
const persist = () => vault.save().catch(e => toast(e.message));
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/* ---------- Jobs ---------- */

function jobsView(id) {
  if (feedError) return page('Jobs', h('p', { class: 'lead' }, "The job list couldn't be loaded. Check your connection, then try again."), h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: start }, 'Try again')));
  if (!feed) return main.replaceChildren(h('p', { class: 'loading' }, "Loading this week's openings…"));

  const chosen = id && feed.jobs.find(j => j.id === id);
  if (id && !chosen) return page('This job has left the board', h('p', { class: 'lead' }, 'Postings are removed after seven days. If you started an application, your copy of the posting is still in Applications.'), h('div', { class: 'actions' }, h('a', { class: 'button primary', href: '#jobs' }, "See this week's jobs"), h('a', { class: 'button plain', href: '#applications' }, 'Open Applications')));
  if (chosen && !wide.matches) {
    main.className = 'single';
    main.replaceChildren(h('a', { class: 'back', href: '#jobs' }, 'Back to all jobs'), detail(chosen));
    return;
  }

  main.className = 'jobs';
  const strip = h('div', { class: 'week', role: 'group', 'aria-label': 'Openings by day posted' });
  const title = h('h1', { tabIndex: -1 }), sub = h('p', { class: 'sub' }), rows = h('div', { class: 'rows' }), side = h('div', { class: 'side' });
  let current = chosen;

  const draw = () => {
    const days = week(), fits = feed.jobs.filter(j => passes(j, filters));
    const byDay = new Map(days.map(d => [d.key, { all: 0, fit: [] }]));
    for (const j of feed.jobs) { const d = byDay.get(dayKey(j.posted)) || byDay.get(days[0].key); d.all++; if (fits.includes(j)) d.fit.push(j); }
    if (pickedDay && !byDay.has(pickedDay)) pickedDay = null;

    title.textContent = plural(fits.length, 'opening') + ' posted this week';
    const hidden = feed.jobs.length - fits.length, ok = feed.sources.filter(s => s.ok).length;
    sub.replaceChildren(`Checked ${ago(feed.built)} across ${plural(ok, 'source')}. Jobs leave the board after seven days. `, hidden ? h('button', { class: 'text-button', onclick: () => { Object.assign(filters, DEFAULT_FILTERS, { senior: false, years: false }); pickedDay = null; remember('filters', filters); jobsView(); } }, `Show the ${hidden} hidden by filters`) : '');

    const tallest = Math.max(1, ...[...byDay.values()].map(d => d.all));
    strip.style.setProperty('--tallest', tallest);
    strip.replaceChildren(...days.map(d => {
      const n = byDay.get(d.key);
      return h('button', { type: 'button', class: 'day', 'aria-pressed': String(pickedDay === d.key), 'aria-label': `${d.name}, ${plural(n.fit.length, 'opening')}`, onclick: () => { pickedDay = pickedDay === d.key ? null : d.key; draw(); } },
        h('span', { class: 'tally', 'aria-hidden': 'true' }, Array.from({ length: n.all }, (_, i) => h('i', { class: i < n.fit.length ? 'fit' : '' }))),
        h('b', null, n.fit.length), h('span', { class: 'day-name' }, d.short));
    }));

    const groups = days.filter(d => (!pickedDay || d.key === pickedDay) && byDay.get(d.key).fit.length);
    const shown = groups.flatMap(d => byDay.get(d.key).fit);
    if (wide.matches && (!current || !shown.includes(current))) current = shown[0];
    rows.replaceChildren(...(groups.length ? groups.map(d => h('section', null,
      h('h2', null, h('span', null, d.name), h('small', null, d.date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }))),
      h('ul', null, byDay.get(d.key).fit.map(j => row(j, j === current))),
    )) : [h('div', { class: 'empty' }, h('h2', null, 'Nothing matches those filters'), h('p', null, pickedDay ? 'Try another day, or clear the filters.' : 'Try a shorter search, or allow jobs that do not state their pay.'), h('button', { class: 'plain', onclick: () => { Object.assign(filters, DEFAULT_FILTERS); pickedDay = null; remember('filters', filters); jobsView(); } }, 'Clear filters'))]));
    side.replaceChildren(...(wide.matches && current ? [detail(current)] : []));
  };

  main.replaceChildren(h('div', { class: 'masthead' }, h('div', null, title, sub), strip), filterBar(draw), h('div', { class: 'board' }, rows, side));
  draw();
  if (chosen) $('.row.on', rows)?.scrollIntoView({ block: 'nearest' });
}

function row(j, on) {
  const yours = matches(j, skills()).yours, mine = appFor(j);
  return h('li', null, h('a', { class: 'row' + (on ? ' on' : ''), href: '#jobs/' + encodeURIComponent(j.id), 'aria-current': on ? 'true' : null },
    h('span', { class: 'row-title' }, j.title), h('span', { class: 'row-pay' }, payText(j.pay) || ''),
    h('span', { class: 'row-where' }, h('b', null, j.company), h('span', null, placeText(j))),
    (yours.length || mine) ? h('span', { class: 'row-skills' }, mine ? h('span', { class: 'started' }, STATUS[statusOf(mine)].label) : null, yours.slice(0, 4).map(s => h('mark', null, s)), yours.length > 4 ? h('span', null, `and ${yours.length - 4} more`) : null) : null));
}

function filterBar(draw) {
  const changed = () => { remember('filters', filters); draw(); more.firstChild.textContent = eligibility(); };
  const pick = (key, label, options) => h('label', null, h('span', null, label), h('select', { onchange: e => { filters[key] = e.target.value; changed(); } }, options.map(([v, t]) => h('option', { value: v, selected: filters[key] === v }, t))));
  const box = (key, text) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filters[key], onchange: e => { filters[key] = e.target.checked; changed(); } }), h('span', null, text));
  const eligibility = () => { const n = ['senior', 'years', 'clearance', 'citizen'].filter(k => filters[k]).length; return n ? `Leaving out ${plural(n, 'kind')} of job` : 'Leaving nothing out'; };
  const more = h('details', { class: 'leave-out' }, h('summary', null, eligibility()), h('div', null,
    box('senior', 'Senior, staff and lead roles'), box('years', 'Jobs asking for 5 or more years'), box('clearance', 'Jobs that mention a security clearance'), box('citizen', 'Jobs limited to US citizens'),
    h('p', null, "Read from the posting's own wording, so check the details before ruling a job in or out.")));
  let t;
  const wrap = h('div', { class: 'filters', role: 'search' },
    h('label', { class: 'search' }, h('span', null, 'Search'), h('input', { type: 'search', value: filters.q, placeholder: 'Title, company or skill', oninput: e => { filters.q = e.target.value; clearTimeout(t); t = setTimeout(changed, 150); } })),
    h('button', { type: 'button', class: 'plain filters-toggle', 'aria-expanded': 'false', onclick: e => e.currentTarget.setAttribute('aria-expanded', String(wrap.classList.toggle('open'))) }, 'Filters'),
    pick('area', 'Kind of work', [['', 'All kinds'], ...[...new Set(feed.jobs.map(j => j.area))].sort().map(a => [a, a])]),
    pick('place', 'Place', [['', 'Anywhere in the US'], ['either', 'Remote, or near DC'], ['remote', 'Remote'], ['dmv', 'DC, Maryland, N. Virginia']]),
    pick('pay', 'Pay reaches', [['', 'Any, or not stated'], ['45000', '$45k a year'], ['60000', '$60k a year'], ['75000', '$75k a year'], ['90000', '$90k a year'], ['120000', '$120k a year']]),
    h('div', { class: 'leave-out-wrap' }, h('span', { 'aria-hidden': 'true' }, 'Leave out'), more));
  return wrap;
}

function prose(text, on) {
  const out = []; let ul = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('- ')) { if (!ul) out.push(ul = h('ul')); ul.append(h('li', null, mark(line.slice(2), on))); continue; }
    ul = null;
    if (line.startsWith('## ')) out.push(h('h3', null, mark(line.slice(3), on)));
    else if (line.trim()) out.push(h('p', null, mark(line, on)));
  }
  return out;
}

const facts = pairs => h('dl', { class: 'facts' }, pairs.filter(p => p?.[1]).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))));

function detail(j) {
  const { yours, others } = matches(j, skills()), mine = appFor(j);
  const leaves = new Date(Date.parse(j.posted) + feed.maxAgeDays * DAY);
  const needs = [j.years && `${j.years} or more years`, j.senior && 'Senior level', j.clearance && 'Mentions a security clearance', j.citizen && 'US citizens only'].filter(Boolean);
  return h('article', { class: 'detail' },
    h('h2', { tabIndex: -1 }, j.title), h('p', { class: 'company' }, j.company),
    h('div', { class: 'actions' },
      mine ? h('a', { class: 'button primary', href: '#applications/' + mine.id }, 'Open your application') : h('button', { class: 'primary', onclick: () => prepare(j) }, 'Prepare application'),
      link(j.url, 'Read the original posting', { class: 'button plain' })),
    facts([['Where', placeText({ ...j, places: j.places.slice(0, 2) }) + (j.places.length > 2 ? `; ${j.places.slice(2).join('; ')}` : '')], ['Pay', payText(j.pay) || 'Not stated'], ['Posted', `${longDate(j.posted)}, ${ago(j.posted)}`], ['Leaves the board', longDate(leaves)], ['Asks for', needs.join('. ')], ['Found on', link(j.url, j.source)]]),
    h('div', { class: 'skills' },
      yours.length ? h('p', null, h('b', null, `Names ${plural(yours.length, 'skill')} on your list: `), yours.map(s => [h('mark', null, s), ' '])) : h('p', null, 'Names none of the skills on your list.'),
      others.length ? h('p', null, h('b', null, 'Also asks about: '), list(others.slice(0, 12)) + '.') : null),
    h('div', { class: 'posting' }, prose(j.text)));
}

/* ---------- Applications ---------- */

const STATUS = {
  needs: { label: 'Needs an answer', group: 'Needs an answer', next: 'Something is missing before you can approve these.' },
  draft: { label: 'Draft', group: 'Drafts', next: 'Read each one through, then approve it.' },
  approved: { label: 'Ready to send', group: 'Ready to send', next: 'Approved. Nothing goes to the employer until you send it on their site.' },
  submitted: { label: 'Submitted', group: 'Submitted', next: 'You recorded a confirmation from the employer.' },
  interview: { label: 'Interview', group: 'Interviews', next: '' },
  closed: { label: 'Closed', group: 'Closed', next: '' },
};
const value = key => vault.state.profile[key]?.trim();
const missing = a => {
  const out = [];
  if (!vault.state.resumes.some(r => r.id === a.resumeId)) out.push('Choose a résumé');
  if (unfinished(a.letter)) out.push(`Finish the letter: it still has the note "${unfinished(a.letter)}"`);
  for (const q of a.questions) if (!q.a.trim()) out.push(`Answer "${q.q}"`);
  for (const k of ['first', 'last', 'email']) if (!value(k)) out.push(`Add your ${FIELDS.find(f => f[0] === k)[1].toLowerCase()} in Answers`);
  return out;
};
const statusOf = a => a.status === 'draft' && a.questions.some(q => !q.a.trim()) ? 'needs' : a.status;

async function prepare(j) {
  if (!vault.state && !(await signIn('Your answers are kept behind a passphrase. Open them to prepare this application.'))) return;
  const had = appFor(j);
  if (had) { toast('You already have an application for this job.'); return go('#applications/' + had.id); }
  const a = { id: crypto.randomUUID(), job: { id: j.id, title: j.title, company: j.company, places: j.places, remote: j.remote, pay: j.pay, url: j.url, source: j.source, form: j.form, posted: j.posted, text: j.text }, status: 'draft', created: new Date().toISOString(), changed: new Date().toISOString(), resumeId: vault.state.resumes[0]?.id || '', letter: letter(vault.state.letter, j, vault.state), leaveOut: [], questions: [], approved: null, sent: null };
  vault.state.apps.unshift(a);
  await persist(); go('#applications/' + a.id);
}

const gate = title => page(title,
  h('p', { class: 'lead' }, hasVault ? 'Enter your passphrase to open this part of Career Studio.' : 'Your résumé, answers and applications live here, encrypted in this browser. Nobody else can read them, including the owner of this site.'),
  h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: () => signIn() }, hasVault ? 'Unlock' : 'Set a passphrase'), h('button', { class: 'plain', onclick: sample }, 'Try it with a sample applicant')));

function applicationsView(id) {
  if (!vault.state) return gate('Applications');
  if (id) { const a = vault.state.apps.find(a => a.id === id); return a ? applicationView(a) : go('#applications'); }
  const apps = vault.state.apps;
  if (!apps.length) return page('Applications', h('p', { class: 'lead' }, "You haven't started any yet. Pick a job and choose “Prepare application.”"), h('div', { class: 'actions' }, h('a', { class: 'button primary', href: '#jobs' }, "See this week's jobs")));
  page(plural(apps.length, 'application'), Object.entries(STATUS).map(([key, s]) => {
    const mine = apps.filter(a => statusOf(a) === key);
    return mine.length ? h('section', { class: 'ledger' }, h('div', null, h('h2', null, s.group), s.next ? h('p', null, s.next) : null),
      h('ul', null, mine.map(a => h('li', null, h('a', { href: '#applications/' + a.id }, h('b', null, a.job.title), h('span', null, a.job.company), h('span', { class: 'when' }, a.sent ? `Sent ${new Date(a.sent.date + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : `Changed ${ago(a.changed)}`)))))) : null;
  }));
}

function applicationView(a) {
  const j = a.job, editing = a.status === 'draft';
  const touched = () => { a.changed = new Date().toISOString(); return persist(); };
  const redraw = () => applicationView(a);
  main.className = 'single application';
  main.replaceChildren(h('a', { class: 'back', href: '#applications' }, 'Back to all applications'),
    h('div', { class: 'app-head' }, h('div', null, h('h1', { tabIndex: -1 }, j.title), h('p', { class: 'company' }, `${j.company}, ${placeText(j)}`)), h('p', { class: 'status s-' + statusOf(a) }, STATUS[statusOf(a)].label)),
    ...(editing ? draftParts : approvedParts)(a, touched, redraw).filter(Boolean),
    h('details', { class: 'saved-posting' }, h('summary', null, 'Your saved copy of the posting'), h('p', null, link(j.url, `Open it on ${j.source}`)), h('div', { class: 'posting' }, prose(j.text))),
    h('div', { class: 'end' }, h('button', { class: 'text-button danger-text', onclick: async () => {
      if (!await confirmAsk('Delete this application?', `Your letter, answers and notes for ${j.title} at ${j.company} will be deleted from this browser. This can't be undone.`, 'Delete application', true)) return;
      vault.state.apps = vault.state.apps.filter(x => x !== a); await persist(); await vault.tidy(); toast('Application deleted'); go('#applications');
    } }, 'Delete application')));
}

const part = (title, note, ...kids) => h('section', { class: 'part' }, h('div', { class: 'part-head' }, h('h2', null, title), note ? h('p', null, note) : null), h('div', { class: 'part-body' }, kids));

function draftParts(a, touched, redraw) {
  const s = vault.state, todo = h('div', { class: 'todo' });
  const area = h('textarea', { rows: 14, value: a.letter, 'aria-label': 'Letter', onchange: e => { a.letter = e.target.value; touched(); check(); } });
  const check = () => {
    const left = missing(a);
    todo.replaceChildren(...(left.length ? [h('p', null, h('b', null, 'Before you can approve:')), h('ul', null, left.map(t => h('li', null, t)))] : []),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'reviewed', disabled: left.length > 0, onchange: e => { $('#approve').disabled = !e.target.checked; } }), h('span', null, `I've read this through and it's what I want ${a.job.company} to receive.`)),
      h('button', { class: 'primary', id: 'approve', disabled: true, onclick: async () => {
        a.letter = area.value; if (missing(a).length) return check();
        const answers = Object.fromEntries(FIELDS.map(([k]) => [k, value(k)]).filter(([k, v]) => v && !a.leaveOut.includes(k)));
        a.approved = { at: new Date().toISOString(), resume: { ...s.resumes.find(r => r.id === a.resumeId) }, letter: a.letter, answers, questions: a.questions.map(q => ({ q: q.q, a: q.a })) };
        a.status = 'approved'; await touched(); toast('Application approved'); redraw(); main.scrollIntoView();
      } }, 'Approve application'));
  };
  check();
  const question = h('input', { type: 'text', placeholder: 'Type or paste a question from their form' });
  const addQuestion = () => {
    const q = question.value.trim(); if (!q) return question.focus();
    const known = s.qa.find(x => x.q.toLowerCase().replace(/\W+/g, '') === q.toLowerCase().replace(/\W+/g, ''));
    a.questions.push({ q, a: known?.a || '' }); touched(); redraw(); toast(known ? 'Filled in from your saved answers' : 'Question added');
  };
  return [
    part('Résumé', null, s.resumes.length ? h('select', { 'aria-label': 'Résumé', onchange: e => { a.resumeId = e.target.value; touched(); check(); } }, h('option', { value: '' }, 'Choose a résumé'), s.resumes.map(r => h('option', { value: r.id, selected: r.id === a.resumeId }, r.name))) : h('p', null, 'No résumé saved yet. ', h('a', { href: '#answers' }, 'Add one in Answers'), '.')),
    part('Letter', 'Started from your template. Edit it freely.', area, h('button', { class: 'text-button', onclick: async () => {
      if (area.value !== letter(s.letter, a.job, s) && !await confirmAsk('Start the letter over?', 'Your edits to this letter will be replaced with a fresh copy of your template.', 'Start over')) return;
      a.letter = letter(s.letter, a.job, s); touched(); redraw();
    } }, 'Start over from my template')),
    part('Your details', 'Untick anything this employer does not need.', h('ul', { class: 'share' }, FIELDS.map(([k, label]) => h('li', null, value(k)
      ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !a.leaveOut.includes(k), onchange: e => { a.leaveOut = e.target.checked ? a.leaveOut.filter(x => x !== k) : [...a.leaveOut, k]; touched(); } }), h('span', null, h('small', null, label), value(k)))
      : h('p', { class: 'none' }, h('small', null, label), 'No answer saved')))), h('p', null, h('a', { href: '#answers' }, 'Edit your details in Answers'))),
    part('Their questions', "Open the employer's form and add anything it asks that isn't covered above.", a.questions.map((q, i) => h('div', { class: 'qa' }, h('label', null, h('span', null, q.q), h('textarea', { rows: 2, value: q.a, onchange: e => { q.a = e.target.value; touched(); check(); } })),
      h('div', { class: 'qa-actions' }, h('button', { class: 'text-button', onclick: () => { if (!q.a.trim()) return toast('Write an answer first'); const had = s.qa.find(x => x.q === q.q); if (had) had.a = q.a; else s.qa.push({ id: crypto.randomUUID(), q: q.q, a: q.a }); persist(); toast('Saved to your answers'); } }, 'Save for other applications'), h('button', { class: 'text-button danger-text', onclick: () => { a.questions.splice(i, 1); touched(); redraw(); } }, 'Remove')))),
      h('div', { class: 'add' }, question, h('button', { class: 'plain', onclick: addQuestion }, 'Add question')), h('p', null, link(a.job.url, 'Open the employer’s posting'))),
    part('Approve', 'Approving saves a fixed copy of everything above. It does not send anything.', todo),
  ];
}

function approvedParts(a, touched, redraw) {
  const p = a.approved, sent = a.status !== 'approved';
  const line = (label, text) => h('li', null, h('div', null, h('small', null, label), h('span', null, text)), h('button', { class: 'plain small', 'aria-label': `Copy ${label}`, onclick: () => copy(text, `Copied ${label.toLowerCase()}`) }, 'Copy'));
  const packet = () => JSON.stringify({ careerStudio: 1, answers: p.answers, questions: p.questions, letter: p.letter });
  const getResume = async () => { const b = await vault.resumeBlob(p.resume); b ? save(p.resume.name, b) : toast('That résumé file is no longer in this browser.'); };
  const date = h('input', { type: 'date', value: new Date().toLocaleDateString('en-CA') }), note = h('input', { type: 'text', placeholder: 'Confirmation number, or “email received”' }), seen = h('input', { type: 'checkbox' });
  return [
    sent ? part('Submission', null, facts([['Sent', longDate(a.sent.date + 'T12:00')], ['Confirmation', a.sent.note || 'Seen on screen']]),
      h('label', { class: 'field' }, h('span', null, 'Where it stands'), h('select', { onchange: e => { a.status = e.target.value; touched(); redraw(); } }, [['submitted', 'Submitted, waiting to hear'], ['interview', 'Interview'], ['closed', 'Closed']].map(([v, t]) => h('option', { value: v, selected: a.status === v }, t)))),
      h('label', { class: 'field' }, h('span', null, 'Notes'), h('textarea', { rows: 4, value: a.notes || '', onchange: e => { a.notes = e.target.value; touched(); } })))
    : part('Send it', 'You press submit, on the employer’s own site.', h('div', { class: 'actions' }, link(a.job.url, 'Open the employer’s form', { class: 'button primary' }), h('button', { class: 'plain', onclick: getResume }, 'Download résumé'), h('button', { class: 'plain', onclick: () => copy(packet(), 'Copied. Now run the fill helper on their form.') }, 'Copy answers for the fill helper')),
      h('p', null, 'The fill helper is a bookmark that types these answers into the form for you. ', h('a', { href: '#answers' }, 'Set it up in Answers'), ', or copy each answer below.')),
    part('What you approved', `Saved ${longDate(p.at)}.`, h('ul', { class: 'lines' }, FIELDS.filter(([k]) => p.answers[k]).map(([k, label]) => line(label, p.answers[k])), p.questions.map(q => line(q.q, q.a))),
      h('div', { class: 'letter' }, h('div', { class: 'letter-head' }, h('h3', null, 'Letter'), h('button', { class: 'plain small', onclick: () => copy(p.letter, 'Copied letter') }, 'Copy')), h('p', { class: 'letter-text' }, p.letter)),
      h('p', null, 'Résumé: ', h('button', { class: 'text-button', onclick: getResume }, p.resume.name)),
      sent ? null : h('button', { class: 'text-button', onclick: async () => { a.status = 'draft'; a.approved = null; await touched(); await vault.tidy(); redraw(); } }, 'Make changes and approve again')),
    sent ? null : part('Record it', 'Only once the employer has confirmed they have it.', h('label', { class: 'field' }, h('span', null, 'Date sent'), date), h('label', { class: 'field' }, h('span', null, 'Confirmation'), note), h('label', { class: 'check' }, seen, h('span', null, 'I saw or received a confirmation from the employer.')),
      h('button', { class: 'primary', onclick: async () => {
        if (!seen.checked) { toast('Tick the box once you have their confirmation.'); return seen.focus(); }
        if (!date.value) return date.focus();
        a.sent = { date: date.value, note: note.value.trim() }; a.status = 'submitted'; await touched(); toast('Submission recorded'); redraw();
      } }, 'Record submission')),
  ];
}

/* ---------- Answers ---------- */

let helper;
async function answersView() {
  if (!vault.state) return gate('Answers');
  const s = vault.state;
  helper ||= await fetch('js/fill.js').then(r => r.text()).then(t => 'javascript:' + encodeURIComponent(t.replace(/^\/\/.*$/gm, '').trim())).catch(() => null);
  if (!vault.state) return;
  const file = h('input', { type: 'file', accept: '.pdf,.doc,.docx,.txt,.rtf', class: 'file', onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 10e6) return toast('That file is over 10 MB. Employers rarely accept one that large.');
    toast(await vault.addResume(f) ? 'Résumé added' : 'You already have that file'); answersView();
  } });
  const skill = h('input', { type: 'text', placeholder: 'Add a skill' });
  const addSkill = () => { const v = skill.value.trim(); if (!v) return; if (!s.skills.some(x => x.toLowerCase() === v.toLowerCase())) s.skills.push(v); persist(); answersView(); };
  page('Answers', h('p', { class: 'lead' }, 'Fill these in once. Every application starts from here.'),
    part('Your details', 'Leave a field empty and it is left out.', h('div', { class: 'grid' }, FIELDS.map(([k, label, auto, type]) => h('label', { class: 'field' }, h('span', null, label), h('input', { type: type || 'text', autocomplete: auto, value: s.profile[k] || '', onchange: e => { s.profile[k] = e.target.value.trim(); persist(); } }))))),
    part('Résumés', 'PDF or Word, up to 10 MB each.', s.resumes.length ? h('ul', { class: 'lines' }, s.resumes.map(r => h('li', null, h('div', null, h('span', null, r.name), h('small', null, `${Math.max(1, Math.round(r.size / 1024))} KB, added ${longDate(r.added)}`)), h('span', { class: 'pair' }, h('button', { class: 'plain small', onclick: async () => save(r.name, await vault.resumeBlob(r)) }, 'Download'), h('button', { class: 'plain small', onclick: async () => { if (await confirmAsk('Remove this résumé?', `${r.name} will no longer be offered for new applications. Applications you've already approved keep their copy.`, 'Remove résumé', true)) { await vault.removeResume(r.id); answersView(); } } }, 'Remove'))))) : null, h('label', { class: 'button plain' }, 'Add a résumé', file)),
    part('Skills', 'These are highlighted in every posting, and are the only skills your letter will claim.', h('ul', { class: 'skill-list' }, s.skills.map(x => h('li', null, h('mark', null, x), h('button', { class: 'text-button', 'aria-label': `Remove ${x}`, onclick: () => { s.skills = s.skills.filter(y => y !== x); persist(); answersView(); } }, 'Remove')))), h('form', { class: 'add', onsubmit: e => { e.preventDefault(); addSkill(); } }, skill, h('button', { class: 'plain' }, 'Add skill'))),
    part('Letter template', '{company}, {role}, {skills} and {name} are filled in for each job. Text in [square brackets] is a reminder to yourself: an application can’t be approved while one is left.', h('textarea', { rows: 13, value: s.letter, 'aria-label': 'Letter template', onchange: e => { s.letter = e.target.value || DEFAULT_LETTER; persist(); } })),
    part('Saved questions', 'Answers you chose to keep from earlier applications.', s.qa.length ? s.qa.map(q => h('div', { class: 'qa' }, h('label', null, h('span', null, q.q), h('textarea', { rows: 2, value: q.a, onchange: e => { q.a = e.target.value; persist(); } })), h('div', { class: 'qa-actions' }, h('button', { class: 'text-button danger-text', onclick: () => { s.qa = s.qa.filter(x => x !== q); persist(); answersView(); } }, 'Remove')))) : h('p', null, 'None yet. When an employer asks something new, answer it in the application and choose “Save for other applications.”')),
    part('Fill helper', 'A bookmark that types your approved answers into an employer’s form. It never presses submit.', helper ? [h('ol', null, h('li', null, 'On a computer, drag this to your bookmarks bar: ', h('a', { class: 'button plain small', href: helper, onclick: e => { e.preventDefault(); toast('Drag this to your bookmarks bar. Clicking it here does nothing.'); } }, 'Fill my application')), h('li', null, 'In an approved application, choose “Copy answers for the fill helper.”'), h('li', null, 'Open the employer’s form and click the bookmark.')),
      h('p', null, 'On a phone, save any page as a bookmark, then edit it and paste this in place of the address. ', h('button', { class: 'text-button', onclick: () => copy(helper, 'Copied the helper') }, 'Copy the helper'))] : h('p', null, 'The helper could not be loaded. Reload the page to try again.')),
    vault.sample ? null : part('Backup and privacy', 'Your data exists only in this browser. Clearing site data deletes it, and Safari can clear it if you stay away for a week or more.', facts([['Last backup', s.backedUp ? longDate(s.backedUp) : 'Never']]),
      h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: async () => { save(`career-studio-backup-${new Date().toLocaleDateString('en-CA')}.json`, await vault.backup()); answersView(); } }, 'Download backup'), h('button', { class: 'plain', onclick: restore }, 'Restore a backup'),
        h('button', { class: 'text-button danger-text', onclick: async () => { if (await confirmAsk('Delete everything?', 'Your résumés, answers and applications will be deleted from this browser. Only a backup file can bring them back.', 'Delete everything', true)) { await vault.erase(); hasVault = false; bar(); toast('Everything deleted'); answersView(); } } }, 'Delete everything')),
      h('p', null, 'The backup is encrypted with your passphrase. Use it to move to another device. If you forget the passphrase, nobody can recover what it protects.')));
}

/* ---------- Passphrase ---------- */

const settled = () => { bar(); route(); };
async function sample() { if ($('#dialog').open) $('#dialog').close(); await vault.useSample(); settled(); toast('Using a sample applicant'); }

async function signIn(why) {
  hasVault = await vault.exists().catch(() => false);
  if (!crypto.subtle) { toast('Your browser needs a secure (https) connection for this.'); return false; }
  const fresh = !hasVault;
  const ok = await ask(fresh ? 'Set a passphrase' : 'Unlock Career Studio', close => {
    const pass = h('input', { type: 'password', autocomplete: fresh ? 'new-password' : 'current-password', required: true, minLength: fresh ? 10 : 1 });
    const again = fresh && h('input', { type: 'password', autocomplete: 'new-password', required: true });
    const error = h('p', { class: 'error', role: 'alert' }), button = h('button', { class: 'primary' }, fresh ? 'Set passphrase' : 'Unlock');
    return h('form', { onsubmit: async e => {
      e.preventDefault(); error.textContent = '';
      if (fresh && pass.value !== again.value) { error.textContent = "The two passphrases don't match."; return again.focus(); }
      button.disabled = true; button.textContent = 'Working…';
      try {
        if (fresh) await vault.create(pass.value);
        else if (!await vault.unlock(pass.value)) { error.textContent = "That passphrase doesn't match. Try again."; pass.select(); return; }
        close(true);
      } catch (err) { error.textContent = `This browser couldn't open its storage (${err?.name || 'error'}). Private windows often block it.`; }
      finally { button.disabled = false; button.textContent = fresh ? 'Set passphrase' : 'Unlock'; }
    } }, h('p', null, why || (fresh ? 'It encrypts your résumé and answers in this browser. There is no account and no reset, so pick something you will remember.' : 'Your answers are encrypted in this browser.')),
      h('label', { class: 'field' }, h('span', null, fresh ? 'Passphrase, at least 10 characters' : 'Passphrase'), pass), again && h('label', { class: 'field' }, h('span', null, 'Type it again'), again), error,
      h('div', { class: 'actions' }, button, fresh && h('button', { class: 'plain', type: 'button', onclick: restore }, 'Restore a backup'), h('button', { class: 'text-button', type: 'button', onclick: async () => { await vault.useSample(); close(true); toast('Using a sample applicant'); } }, 'Use a sample applicant instead')));
  });
  if (ok) { hasVault = await vault.exists(); settled(); }
  return !!ok;
}

async function restore() {
  const ok = await ask('Restore a backup', close => {
    const file = h('input', { type: 'file', accept: '.json,application/json', required: true }), pass = h('input', { type: 'password', required: true, autocomplete: 'current-password' }), error = h('p', { class: 'error', role: 'alert' });
    return h('form', { onsubmit: async e => { e.preventDefault(); error.textContent = ''; try { await vault.restore(await file.files[0].text(), pass.value); close(true); } catch (err) { error.textContent = err.message; } } },
      h('p', null, hasVault ? 'This replaces everything saved in this browser with what is in the backup.' : 'Choose the file you downloaded from Career Studio.'),
      h('label', { class: 'field' }, h('span', null, 'Backup file'), file), h('label', { class: 'field' }, h('span', null, 'Passphrase for that backup'), pass), error, h('div', { class: 'actions' }, h('button', { class: 'primary' }, 'Restore backup')));
  });
  if (ok) { hasVault = true; settled(); toast('Backup restored'); }
}

function bar() {
  $('#lock').textContent = vault.state && !vault.sample ? 'Lock' : 'Unlock';
  $('#lock').hidden = vault.sample || (!vault.state && !hasVault);
  $('#sample-bar').hidden = !vault.sample;
}

/* ---------- How it works ---------- */

function aboutView() {
  page('How it works', h('p', { class: 'lead' }, 'Career Studio finds recent IT openings and keeps each application in order. It runs entirely on GitHub’s free tier, with no AI service, no paid API and no server to look after.'),
    part('Finding jobs', null, h('ol', { class: 'steps' },
      h('li', null, h('b', null, 'Every hour, '), 'a GitHub Actions job asks employer job boards and public job sites for new postings.'),
      h('li', null, h('b', null, 'It keeps the relevant ones: '), 'US jobs in support, systems, cloud and web, first posted within seven days. A posting with no date is left out.'),
      h('li', null, h('b', null, 'It reads the requirements: '), 'pay, place, years of experience, clearance and citizenship, using plain text rules.'),
      h('li', null, h('b', null, 'It publishes the list '), 'to this repository, where this page picks it up.'))),
    part('Applying', null, h('p', null, 'You approve each application yourself. Approving saves a fixed copy of the résumé, letter and answers, so you can always see what an employer received. A bookmark can type those answers into the employer’s form, but only you can submit it, and it counts as submitted only when you record their confirmation.')),
    part('Privacy', null, h('p', null, 'The job list is public. Everything about you is encrypted in your own browser with AES-256 and a key made from your passphrase. The page is only allowed to connect to GitHub, and it only ever reads from there.')),
    part('Sources', feed ? `Last checked ${ago(feed.built)}.` : null, feed ? h('div', { class: 'table' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Source'), h('th', null, 'Jobs on the board'), h('th', null, 'Last check'))), h('tbody', null, feed.sources.map(s => h('tr', null, h('td', null, SITES[s.name] ? link(SITES[s.name], s.name) : s.name), h('td', null, s.count), h('td', null, s.ok ? (s.note || 'Answered') : 'No answer; showing earlier results')))))) : h('p', null, 'The job list has not loaded.'),
      h('p', null, 'Each job links back to the site it came from. When the same job appears twice, the employer’s own board is used.')));
}
const SITES = { Greenhouse: 'https://www.greenhouse.com', Lever: 'https://www.lever.co', Ashby: 'https://www.ashbyhq.com', Himalayas: 'https://himalayas.app', Jobicy: 'https://jobicy.com', Remotive: 'https://remotive.com', 'Remote OK': 'https://remoteok.com', USAJOBS: 'https://www.usajobs.gov' };

/* ---------- Shell ---------- */

function page(title, ...kids) { main.className = 'single'; main.replaceChildren(h('h1', { tabIndex: -1 }, title), ...kids.flat(Infinity).filter(Boolean)); }

let lastTab = null, listScroll = 0;
function route() {
  const [tab, id] = location.hash.slice(1).split('/').map(decodeURIComponent);
  const now = ['applications', 'answers', 'about'].includes(tab) ? tab : 'jobs';
  for (const a of document.querySelectorAll('nav [data-tab]')) a.toggleAttribute('data-on', a.dataset.tab === now), a.dataset.tab === now ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  ({ jobs: jobsView, applications: applicationsView, answers: answersView, about: aboutView })[now](id);
  document.title = `${{ jobs: 'Jobs', applications: 'Applications', answers: 'Answers', about: 'How it works' }[now]} | Career Studio`;
  return now;
}
addEventListener('hashchange', e => {
  const old = new URL(e.oldURL).hash, onList = /^#?(jobs)?$/;
  if (onList.test(old)) listScroll = scrollY;
  const keep = wide.matches && location.hash.startsWith('#jobs') && (old.startsWith('#jobs') || !old), y = scrollY;
  lastTab = route();
  if (keep) return scrollTo(0, y);
  scrollTo(0, onList.test(location.hash) && old.startsWith('#jobs/') ? listScroll : 0);
  if (!onList.test(location.hash) || !old.startsWith('#jobs/')) $('h1,h2', main)?.focus({ preventScroll: true });
});
wide.addEventListener('change', () => { if (lastTab === 'jobs') route(); });
$('#lock').onclick = async () => { if (vault.state) { await vault.queue.catch(() => {}); vault.lock(); settled(); toast('Locked'); } else signIn(); };
$('#sample-end').onclick = () => { vault.lock(); settled(); };

async function start() {
  feedError = null; lastTab = route();
  try { feed = await loadFeed(); } catch (e) { feedError = e; }
  if (['jobs', 'about'].includes(lastTab)) route();
}
hasVault = await vault.exists().catch(() => false);
bar(); start();
