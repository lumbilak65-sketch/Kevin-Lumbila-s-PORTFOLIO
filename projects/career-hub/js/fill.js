// The fill helper. Saved as a bookmark and run on an employer's own form, it types in the answers you
// approved. It never presses a button, never submits, and leaves voluntary demographic questions alone.
(async () => {
  const say = (title, lines = []) => {
    document.getElementById('career-studio-fill')?.remove();
    const box = document.createElement('div'); box.id = 'career-studio-fill'; box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:340px;max-height:60vh;overflow:auto;background:#fff;color:#000;border:2px solid #000;padding:16px 18px;font:15px/1.45 system-ui,sans-serif;text-align:left';
    const b = document.createElement('b'); b.textContent = title; box.append(b);
    for (const l of lines) { const p = document.createElement('p'); p.style.margin = '8px 0 0'; p.textContent = l; box.append(p); }
    const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Close'; x.style.cssText = 'margin-top:12px;padding:6px 12px;border:1px solid #000;background:#fff;color:#000;font:inherit;cursor:pointer'; x.onclick = () => box.remove();
    box.append(document.createElement('br'), x); document.body.append(box);
  };
  const parse = t => { try { const p = JSON.parse(t); return p.careerStudio === 1 ? p : null; } catch { return null; } };
  let packet = null;
  try { packet = parse(await navigator.clipboard.readText()); } catch { /* asked for below */ }
  packet ||= parse(prompt('Paste the answers you copied from Career Studio:') || '');
  if (!packet) return say('No answers found', ['In Career Studio, open an approved application and choose "Copy answers for the fill helper". Then come back and run this again.']);

  const a = packet.answers, name = [a.first, a.last].filter(Boolean).join(' ');
  const rules = [
    [/first name|given name/i, a.first], [/last name|family name|surname/i, a.last], [/^(your |full |legal |full legal )?name\b/i, name],
    [/e-?mail/i, a.email], [/phone|mobile number/i, a.phone], [/linked ?in/i, a.linkedin], [/github/i, a.github], [/website|portfolio|personal site/i, a.website],
    [/^(current |your )?(location|city)\b/i, a.city], [/sponsor/i, a.sponsor], [/(authori[sz]ed|eligible|right) to work|work authori[sz]ation/i, a.authorized],
    [/start date|when (can|could) you start|available to start|earliest.*start/i, a.start], [/(salary|pay|compensation).*(expect|desire|require|target)|(expect|desire)\w* (salary|pay|compensation)/i, a.pay],
    [/cover letter/i, packet.letter],
  ];
  const flat = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const personal = /gender|\bsex\b|race|ethnic|hispanic|latin[oax]|veteran|disab|pronoun|orientation|date of birth|social security/i;
  const labelOf = el => {
    const by = (el.getAttribute('aria-labelledby') || '').split(/\s+/).map(i => i && document.getElementById(i)?.textContent).filter(Boolean).join(' ');
    return (el.labels?.[0]?.textContent || by || el.getAttribute('aria-label') || el.closest('.application-question,.field,fieldset,[class*=fieldEntry]')?.querySelector('label,legend,.application-label')?.textContent || el.placeholder || el.name || '').replace(/[*✱]|\(required\)/gi, ' ').replace(/\s+/g, ' ').trim();
  };
  const answerFor = label => {
    const l = flat(label);
    const own = packet.questions.find(q => q.a && l && (flat(q.q) === l || (flat(q.q).length > 14 && l.includes(flat(q.q)))));
    return own ? own.a : rules.find(([re, v]) => v && re.test(label))?.[1];
  };
  const put = (el, v) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, v);
    for (const e of ['input', 'change', 'blur']) el.dispatchEvent(new Event(e, { bubbles: true }));
  };
  const fields = [...document.querySelectorAll('input,textarea,select')].filter(el => !el.disabled && !el.readOnly && !/^(hidden|submit|button|reset|image|password|search)$/.test(el.type) && (el.offsetParent || el.type === 'file'));
  let filled = 0; const left = new Set();
  for (const el of fields) {
    const label = labelOf(el);
    if (!label || personal.test(label)) continue;
    const needed = el.required || el.getAttribute('aria-required') === 'true' || /[*✱]/.test(el.labels?.[0]?.textContent || '');
    const typed = !/^(checkbox|radio|file)$/.test(el.type) && el.getAttribute('role') !== 'combobox';
    if (typed && el.value.trim()) continue;
    let v = typed && answerFor(label);
    if (v && el instanceof HTMLSelectElement) v = [...el.options].find(o => o.value && (flat(o.textContent) === flat(v) || flat(o.textContent).startsWith(flat(v) + ' ')))?.value;
    if (v) { put(el, v); el.style.outline = '3px solid #ffe83d'; filled++; }
    else if (el.type === 'file') { if (!el.files.length) left.add(/resume|cv/i.test(label) || !label ? 'Attach your résumé' : label); }
    else if (needed && !(/checkbox|radio/.test(el.type) && el.name && document.querySelector(`input[name="${CSS.escape(el.name)}"]:checked`))) { el.style.outline = '3px solid #c7331e'; left.add(label.slice(0, 120)); }
  }
  if (!fields.length) return say('No form on this page', ["If the form sits inside the company's own site, open it in its own tab and run this there."]);
  say(filled === 1 ? 'Filled 1 field' : `Filled ${filled} fields`, [...(left.size ? ['Still needs you:', ...left] : []), 'Read every answer before you submit.']);
})();
