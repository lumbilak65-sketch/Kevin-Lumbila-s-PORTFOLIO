import type { Answers, Question } from '../src/core/types.ts';
export interface FillInput { answers: Answers; questions: Question[]; letter: string }
export interface FillResult { filled: string[]; missing: string[] }

/**
 * Runs inside the employer's page. It types saved answers into fields it recognises and lists every required
 * field it can't answer. It never guesses, never ticks an agreement, and leaves demographic questions alone.
 */
export async function fillPage(input: FillInput): Promise<FillResult> {
  const a = input.answers, pause = (n: number) => new Promise(f => setTimeout(f, n));
  const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const personal = /\b(gender|sex|race|ethnic\w*|hispanic|latin[oax]|veteran|disab\w*|pronouns?|orientation|transgender|date of birth|age|social security)\b/i;
  const work = /(authori[sz]ed|eligible|legally|right) .{0,30}work|work authori[sz]ation/i, sponsor = /sponsor/i;
  const answerFor = (label: string): string | undefined => {
    const l = flat(label), own = input.questions.find(q => q.a && (flat(q.q) === l || (flat(q.q).length > 14 && l.includes(flat(q.q)))));
    if (own) return own.a;
    // "Authorized to work without sponsorship?" mixes two questions, and other countries need their own answer.
    if (work.test(label) && sponsor.test(label)) return undefined;
    if ((work.test(label) || sponsor.test(label)) && /\b(canada|uk|united kingdom|europe|eu|india|australia|mexico)\b/i.test(label)) return undefined;
    const rules: [RegExp, string | undefined][] = [
      [/preferred (first )?name/i, undefined], [/first name|given name/i, a.first], [/last name|family name|surname/i, a.last], [/^(your |full |legal |full legal )?name\b/i, [a.first, a.last].filter(Boolean).join(' ')],
      [/e-?mail/i, a.email], [/\bphone|mobile number/i, a.phone], [/linked ?in/i, a.linkedin], [/git ?hub/i, a.github], [/website|portfolio|personal site/i, a.website], [/^(current |your )?(location|city)\b/i, a.city],
      [sponsor, a.sponsor], [work, a.authorized], [/start date|when (can|could) you start|available to start|earliest.*start/i, a.start], [/(salary|pay|compensation).*(expect|desire|require|target)|(expect|desire)\w* (salary|pay|compensation)/i, a.pay], [/cover letter/i, input.letter],
    ];
    return rules.find(([re]) => re.test(label))?.[1] || undefined;
  };
  const box = (el: Element) => el.closest('.application-question,.field,.field-wrapper,fieldset,[class*=fieldEntry],[data-field]');
  const raw = (el: Element & { labels?: NodeListOf<HTMLLabelElement> | null }) => {
    const by = (el.getAttribute('aria-labelledby') || '').split(/\s+/).map(i => i && document.getElementById(i)?.textContent).filter(Boolean).join(' ');
    return el.labels?.[0]?.textContent || by || el.getAttribute('aria-label') || box(el)?.querySelector('label,legend,.application-label')?.textContent || el.getAttribute('placeholder') || el.getAttribute('name') || '';
  };
  const label = (s: string) => s.replace(/[*✱]|\(required\)|required$/gi, ' ').replace(/\s+/g, ' ').trim();
  const shown = (el: HTMLElement) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const put = (el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, v: string) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, v);
    for (const e of ['input', 'change', 'blur']) el.dispatchEvent(new Event(e, { bubbles: true }));
  };
  const same = (option: string, v: string) => { const o = flat(option), w = flat(v); return !!o && (o === w || o.startsWith(w + ' ')); };
  const filled: string[] = [], missing = new Set<string>(), groups = new Set<string>();

  for (const el of Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input,textarea,select'))) {
    if (el.disabled || /^(hidden|submit|button|reset|image|password|search)$/.test(el.type) || (!shown(el) && !/^(file|radio|checkbox)$/.test(el.type))) continue;
    if (/radio|checkbox/.test(el.type)) {
      const group = Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="${CSS.escape(el.name)}"]`)), key = el.name || raw(el);
      if (groups.has(key)) continue; groups.add(key);
      const q = group.length > 1 ? el.closest('fieldset,[role=radiogroup],.application-question,[class*=fieldEntry],.field')?.querySelector('legend,.application-label,label:not(:has(input))')?.textContent || raw(el) : raw(el), text = label(q);
      const need = group.some(g => g.required || g.getAttribute('aria-required') === 'true') || /[*✱]/.test(q);
      if (group.some(g => (g as HTMLInputElement).checked)) continue;
      const v = el.type === 'radio' && !personal.test(text) ? answerFor(text) : undefined, hit = v && group.find(g => same(g.labels?.[0]?.textContent || g.value, v));
      if (hit) { (hit as HTMLInputElement).click(); filled.push(text); } else if (need) missing.add(text || 'A required choice');
      continue;
    }
    const q = raw(el), text = label(q), need = el.required || el.getAttribute('aria-required') === 'true' || /[*✱]/.test(q);
    if (el.type === 'file') { if (need && !(el as HTMLInputElement).files?.length && !/résumé|resume|\bcv\b/i.test(text) ) missing.add(text || 'A file'); continue; }
    if (el.value.trim()) continue;
    const combo = el.getAttribute('role') === 'combobox';
    if (combo && box(el)?.querySelector('[class*=single-value],[class*=singleValue]')?.textContent?.trim()) continue;
    const v = personal.test(text) ? undefined : answerFor(text);
    if (v && el instanceof HTMLSelectElement) { const o = Array.from(el.options).find(x => x.value && same(x.textContent || '', v)); if (o) { put(el, o.value); filled.push(text); continue; } }
    else if (v && combo) {
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); el.focus(); put(el, v.split(',')[0]); el.dispatchEvent(new Event('input', { bubbles: true })); await pause(900);
      const list = document.getElementById(el.getAttribute('aria-controls') || '') ?? document, o = Array.from(list.querySelectorAll<HTMLElement>('[role=option]')).find(x => same(x.textContent || '', v) || same(x.textContent || '', v.split(',')[0]));
      if (o) { o.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); o.click(); filled.push(text); await pause(150); continue; } put(el, '');
    } else if (v) { put(el, v); filled.push(text); continue; }
    if (need) missing.add(text || 'A required field');
  }
  return { filled, missing: [...missing].map(s => s.slice(0, 140)) };
}
