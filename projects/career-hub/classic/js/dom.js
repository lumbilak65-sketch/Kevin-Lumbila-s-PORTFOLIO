// Small DOM helpers. Text always goes in as text, never as HTML, because job postings come from outside.
export const $ = (s, root = document) => root.querySelector(s);

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (k in el && !k.includes('-') && k !== 'list' && k !== 'form') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(k => k != null && k !== false && k !== ''));
  return el;
}

let timer;
export function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 3500);
}

export async function copy(text, said = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(said); }
  catch { toast('Copying is blocked here. Select the text and copy it by hand.'); }
}

export function save(name, blob) {
  const url = URL.createObjectURL(blob), a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}

let finish = null;
/** Open the shared dialog. Resolves with whatever close(value) is given, or undefined when dismissed. */
export function ask(title, build) {
  const d = $('#dialog');
  finish?.();
  return new Promise(resolve => {
    // The browser fires "close" a moment late, so ignore it if another dialog has already opened.
    const onClose = () => { if (!d.open) done(); };
    const done = v => {
      if (finish !== done) return;
      finish = null; d.removeEventListener('close', onClose);
      if (d.open) d.close();
      d.replaceChildren(); resolve(v);
    };
    finish = done;
    d.replaceChildren(h('div', { class: 'dialog-head' }, h('h2', { id: 'dialog-title' }, title), h('button', { class: 'text-button', type: 'button', onclick: () => done() }, 'Close')), ...[build(done)].flat());
    d.addEventListener('close', onClose);
    d.showModal();
    $('input,textarea,select,.primary', d)?.focus();
  });
}

export const confirmAsk = (title, text, yes, danger) => ask(title, close => [
  h('p', null, text),
  h('div', { class: 'actions' }, h('button', { class: danger ? 'danger' : 'primary', type: 'button', onclick: () => close(true) }, yes), h('button', { class: 'plain', type: 'button', onclick: () => close(false) }, 'Cancel')),
]);
