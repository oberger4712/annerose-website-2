// Gallery editor frontend. Edits public/paintings.json through the small API in
// ../server.js. Every visible string is German; the code is not.

const SAVE_DELAY = 3000;   // autosave while typing
const POLL_DELAY = 3000;   // pick up images newly copied into public/images

const state = {
  data: [],      // all works, newest first
  images: [],
};

const panelWork = new WeakMap();   // panel element -> its work

let saveTimer = null;
let saving = false;
let saveQueued = false;
let dirty = false;
let saveFailed = false;
let busy = false;   // a pull or an upload is running

const worksEl    = document.getElementById('works');
const statusEl   = document.getElementById('status');
const publishEl  = document.getElementById('publish');
const pullEl     = document.getElementById('pull');
const warningEl  = document.getElementById('publish-warning');

// --- helpers ---------------------------------------------------------------

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function fileName(imagePath) {
  return imagePath.replace(/^.*\//, '');
}

function thumbUrl(imagePath) {
  const base = fileName(imagePath).replace(/\.[^.]+$/, '');
  return `images/thumbs/${base}-800.webp`;
}

// Newest first, like the website. Stable, so works of the same day keep their order.
function sortWorks() {
  state.data.sort((a, b) => (b.added ?? '').localeCompare(a.added ?? ''));
}

// Local date as YYYY-MM-DD (toISOString would be UTC, i.e. yesterday after midnight).
function today() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function missingEntries() {
  const available = new Set(state.images);
  return state.data.filter((work) => !available.has(work.image));
}

// Images used by an entry other than `self`. The entry's own image is not
// "taken" — it should stay in the normal list while she is editing it.
function usedImages(self) {
  const used = new Set();
  for (const work of state.data) {
    if (work !== self && work.image) used.add(work.image);
  }
  return used;
}

function allValues(key) {
  const values = new Set(state.data.map((work) => work[key]).filter(Boolean));
  return [...values].sort((a, b) => a.localeCompare(b, 'de'));
}

// "30 × 40 cm" -> { width: "30", height: "40" }
const DIMENSIONS = /^\s*(\d+(?:[.,]\d+)?)\s*[×xX*]\s*(\d+(?:[.,]\d+)?)\s*(?:cm)?\s*$/;

function parseDimensions(value) {
  if (!value) return { width: '', height: '' };
  const match = DIMENSIONS.exec(value);
  if (!match) return null;
  return { width: match[1].replace(',', '.'), height: match[2].replace(',', '.') };
}

function formatDimensions(width, height) {
  const w = String(width).trim();
  const h = String(height).trim();
  return w && h ? `${w} × ${h} cm` : '';
}

// --- saving ----------------------------------------------------------------

function setStatus(text, kind) {
  statusEl.textContent = text;
  statusEl.dataset.kind = kind;
}

function scheduleSave() {
  dirty = true;
  setStatus('Nicht gespeicherte Änderungen …', 'pending');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, SAVE_DELAY);
}

function saveNow() {
  clearTimeout(saveTimer);
  return save();
}

async function save() {
  if (saving) {
    saveQueued = true;
    return;
  }
  saving = true;
  setStatus('Wird gespeichert …', 'saving');
  try {
    const response = await fetch('/api/paintings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state.data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.error) throw new Error(body.error ?? 'Unbekannter Fehler');
    dirty = false;
    saveFailed = false;
    setStatus('Alle Änderungen gespeichert', 'ok');
  } catch (error) {
    saveFailed = true;
    setStatus(`Konnte nicht gespeichert werden: ${error.message}`, 'error');
  } finally {
    saving = false;
    updateHeader();
    if (saveQueued) {
      saveQueued = false;
      save();
    }
  }
}

// --- rendering -------------------------------------------------------------

function fillImageOptions(select, work) {
  const current = work.image;
  const used = usedImages(work);

  select.textContent = '';
  const empty = el('option', null, '— Bitte ein Bild auswählen —');
  empty.value = '';
  select.append(empty);

  if (current && !state.images.includes(current)) {
    const gone = el('option', null, `⚠ fehlt: ${fileName(current)}`);
    gone.value = current;
    select.append(gone);
  }

  // Unused images first, so the ones she most likely wants are at the top.
  const append = (label, images) => {
    if (!images.length) return;
    const optgroup = el('optgroup');
    optgroup.label = label;
    for (const image of images) {
      const option = el('option', null, fileName(image));
      option.value = image;
      optgroup.append(option);
    }
    select.append(optgroup);
  };

  append('Neu', state.images.filter((i) => !used.has(i)));
  append('Schon in der Gallerie', state.images.filter((i) => used.has(i)));

  select.value = current ?? '';
}

// Choosing an image changes what counts as "already used" everywhere else.
function refreshImageOptions() {
  for (const panel of worksEl.querySelectorAll('.panel')) {
    const work = panelWork.get(panel);
    if (work) fillImageOptions(panel.querySelector('.image-select'), work);
  }
}

function textField(label, value, onInput, { wide = false, type = 'text', attrs = {} } = {}) {
  const wrap = el('label', 'field' + (wide ? ' field--wide' : ''));
  wrap.append(el('span', 'field__label', label));
  const input = type === 'textarea' ? el('textarea') : el('input');
  if (type !== 'textarea') input.type = type;
  for (const [name, attrValue] of Object.entries(attrs)) input.setAttribute(name, attrValue);
  input.value = value ?? '';
  input.addEventListener('input', () => onInput(input.value));
  wrap.append(input);
  return wrap;
}

function dimensionsField(work) {
  const wrap = el('div', 'field field--dimensions');
  wrap.append(el('span', 'field__label', 'Maße'));
  const parsed = parseDimensions(work.dimensions);

  // Values that do not follow "Breite × Höhe cm" keep a plain text box, so
  // nothing gets lost silently.
  if (parsed === null) {
    const input = el('input');
    input.type = 'text';
    input.value = work.dimensions ?? '';
    input.addEventListener('input', () => {
      work.dimensions = input.value;
      scheduleSave();
    });
    wrap.append(input);
    return wrap;
  }

  const row = el('div', 'dimensions');
  const width = el('input');
  const height = el('input');
  for (const input of [width, height]) {
    input.type = 'number';
    input.min = '1';
    input.step = 'any';
    input.className = 'dimensions__number';
  }
  width.value = parsed.width;
  height.value = parsed.height;
  width.setAttribute('aria-label', 'Breite in Zentimetern');
  height.setAttribute('aria-label', 'Höhe in Zentimetern');

  const update = () => {
    work.dimensions = formatDimensions(width.value, height.value);
    scheduleSave();
  };
  width.addEventListener('input', update);
  height.addEventListener('input', update);

  row.append(width, el('span', 'dimensions__times', '×'), height, el('span', 'dimensions__unit', 'cm'));
  wrap.append(row);
  return wrap;
}

function saleField(work) {
  const wrap = el('label', 'field');
  wrap.append(el('span', 'field__label', 'Verkäuflich?'));
  const select = el('select');
  for (const [value, label] of [
    ['', '— noch nicht festgelegt —'],
    ['true', 'Verkäuflich'],
    ['false', 'Unverkäuflich'],
  ]) {
    const option = el('option', null, label);
    option.value = value;
    select.append(option);
  }
  select.value = typeof work.forSale === 'boolean' ? String(work.forSale) : '';
  select.addEventListener('change', () => {
    if (select.value) work.forSale = select.value === 'true';
    else delete work.forSale;
    scheduleSave();
  });
  wrap.append(select);
  return wrap;
}

// Decides the position in the gallery. The list is only re-sorted when she
// leaves the field — a panel that jumps away while typing would be confusing.
function addedField(work) {
  const wrap = el('label', 'field');
  wrap.append(el('span', 'field__label', 'Hinzugefügt am (neueste stehen oben)'));
  const input = el('input');
  input.type = 'date';
  input.value = work.added ?? '';
  input.addEventListener('blur', () => {
    if (input.value === (work.added ?? '')) return;
    // Emptied or incomplete: keep the previous date.
    if (!input.value) { input.value = work.added ?? ''; return; }
    work.added = input.value;
    sortWorks();
    // Wait for the click or Tab that caused the blur to finish.
    setTimeout(() => movePanel(work), 200);
    scheduleSave();
  });
  wrap.append(input);
  return wrap;
}

function hiddenField(work, panel) {
  const wrap = el('label', 'field field--wide field--checkbox');
  const input = el('input');
  input.type = 'checkbox';
  input.checked = work.hidden === true;
  input.addEventListener('change', () => {
    if (input.checked) work.hidden = true;
    else delete work.hidden;
    panel.classList.toggle('panel--hidden', input.checked);
    scheduleSave();
  });
  wrap.append(input, el('span', 'field__label', 'Nicht in der Galerie zeigen (nur über andere Stellen der Seite erreichbar)'));
  panel.classList.toggle('panel--hidden', input.checked);
  return wrap;
}

function iconButton(label, title, onClick, { disabled = false, className = '' } = {}) {
  const button = el('button', `icon-button ${className}`.trim(), label);
  button.type = 'button';
  button.title = title;
  button.setAttribute('aria-label', title);
  button.disabled = disabled;
  button.addEventListener('click', onClick);
  return button;
}

function panelOf(work) {
  return [...worksEl.querySelectorAll('.panel')].find((panel) => panelWork.get(panel) === work);
}

// Puts a panel where its work now is in the list. Moves only this one element,
// so whatever she has started typing elsewhere is left alone.
function movePanel(work) {
  const panel = panelOf(work);
  if (!panel) return;
  const next = panelOf(state.data[state.data.indexOf(work) + 1]) ?? null;
  if (panel.nextElementSibling === next) return;
  const focused = document.activeElement;
  panel.parentElement.insertBefore(panel, next);
  if (panel.contains(focused)) focused.focus({ preventScroll: true });
  panel.scrollIntoView({ block: 'center' });
}

function createPanel(work) {
  const panel = el('article', 'panel');
  panelWork.set(panel, work);

  const thumb = el('div', 'panel__thumb');
  const img = el('img');
  img.alt = '';
  img.loading = 'lazy';
  thumb.append(img);

  const fields = el('div', 'panel__fields');
  const error = el('p', 'panel__error');
  error.hidden = true;

  const imageWrap = el('label', 'field field--wide');
  imageWrap.append(el('span', 'field__label', 'Bild'));
  const select = el('select', 'image-select');
  fillImageOptions(select, work);
  select.addEventListener('change', () => {
    work.image = select.value;
    updatePanelState(panel);
    refreshImageOptions();
    updateHeader();
    saveNow();
  });
  imageWrap.append(select);

  fields.append(
    error,
    imageWrap,
    textField('Titel', work.title, (value) => { work.title = value; scheduleSave(); }, { wide: true }),
    textField('Jahr', work.year, (value) => { work.year = value; scheduleSave(); }, {
      type: 'number',
      attrs: { min: '1900', max: '2100', step: '1' },
    }),
    dimensionsField(work),
    textField('Technik (zum Sortieren, z. B. Acryl)', work.technique, (value) => { work.technique = value; scheduleSave(); }, {
      attrs: { list: 'techniques' },
    }),
    textField('Technik und Malgrund (wird angezeigt)', work.medium, (value) => { work.medium = value; scheduleSave(); }, {
      attrs: { list: 'mediums' },
    }),
    saleField(work),
    addedField(work),
    textField('Notiz (wird in der Detailansicht gezeigt)', work.note, (value) => {
      work.note = value;
      scheduleSave();
    }, { wide: true, type: 'textarea' }),
    hiddenField(work, panel),
  );

  const side = el('div', 'panel__side');
  side.append(
    iconButton('✕', 'Diesen Eintrag löschen', () => deleteWork(work), {
      className: 'icon-button--danger',
    }),
  );

  panel.append(thumb, fields, side);
  updatePanelState(panel);
  return panel;
}

function updatePanelState(panel) {
  const work = panelWork.get(panel);
  if (!work) return;

  const error = panel.querySelector('.panel__error');
  const img = panel.querySelector('.panel__thumb img');
  const exists = state.images.includes(work.image);

  panel.classList.toggle('panel--error', !exists);
  if (!work.image) {
    error.textContent = 'Für diesen Eintrag ist noch kein Bild ausgewählt.';
    error.hidden = false;
  } else if (!exists) {
    error.textContent = `Die Bilddatei „${fileName(work.image)}" gibt es nicht (mehr). `
      + 'Bitte ein anderes Bild auswählen.';
    error.hidden = false;
  } else {
    error.hidden = true;
  }

  const wanted = exists ? thumbUrl(work.image) : '';
  if (img.dataset.for !== work.image) {
    img.dataset.for = work.image;
    if (wanted) {
      img.hidden = false;
      // The thumbnail may not exist yet for a freshly added photo — fall back
      // to the original, exactly like the website does.
      img.onerror = () => { img.onerror = null; img.src = work.image; };
      img.src = wanted;
    } else {
      img.hidden = true;
      img.removeAttribute('src');
    }
  }
}

function datalist(id, values) {
  const list = el('datalist');
  list.id = id;
  for (const value of values) {
    const option = el('option');
    option.value = value;
    list.append(option);
  }
  return list;
}

function render() {
  const add = el('button', 'button', '+ Neues Bild hinzufügen');
  add.type = 'button';
  add.addEventListener('click', addWork);

  const list = el('div', 'works');
  list.append(...state.data.map((work) => createPanel(work)));

  worksEl.replaceChildren(
    datalist('techniques', allValues('technique')),
    datalist('mediums', allValues('medium')),
    add,
    list,
  );
  updateHeader();
}

function updateHeader() {
  const missing = missingEntries();
  publishEl.disabled = busy || missing.length > 0 || saveFailed;
  pullEl.disabled = busy;

  if (missing.length) {
    warningEl.textContent = missing.length === 1
      ? '1 Eintrag hat kein gültiges Bild — bitte zuerst korrigieren.'
      : `${missing.length} Einträge haben kein gültiges Bild — bitte zuerst korrigieren.`;
    warningEl.hidden = false;
  } else if (saveFailed) {
    warningEl.textContent = 'Die letzten Änderungen konnten nicht gespeichert werden.';
    warningEl.hidden = false;
  } else {
    warningEl.hidden = true;
  }
}

// --- editing ---------------------------------------------------------------

function deleteWork(work) {
  const name = work.title || 'dieser Eintrag';
  if (!confirm(`„${name}" wirklich aus der Galerie entfernen?\n\nDas Bild selbst bleibt erhalten.`)) return;
  state.data.splice(state.data.indexOf(work), 1);
  render();
  saveNow();
}

function addWork() {
  const previous = state.data[0];
  const work = {
    image: '',
    title: '',
    year: String(new Date().getFullYear()),
    technique: previous?.technique ?? '',
    medium: previous?.medium ?? '',
    dimensions: previous?.dimensions ?? '',
    added: today(),
  };
  state.data.unshift(work);
  sortWorks();
  render();
  saveNow();
  const panel = panelOf(work);
  panel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  panel?.querySelector('select')?.focus({ preventScroll: true });
}

// --- publishing ------------------------------------------------------------

const dialog        = document.getElementById('dialog');
const dialogTitle   = document.getElementById('dialog-title');
const dialogSteps   = document.getElementById('dialog-steps');
const dialogMessage = document.getElementById('dialog-message');
const dialogDetails = document.getElementById('dialog-details');
const dialogOutput  = document.getElementById('dialog-output');
const dialogClose   = document.getElementById('dialog-close');

dialogClose.addEventListener('click', () => { dialog.hidden = true; });

function showDialog(title, message) {
  dialog.hidden = false;
  dialogTitle.textContent = title;
  dialogSteps.textContent = '';
  dialogMessage.textContent = message ?? '';
  dialogMessage.dataset.kind = '';
  dialogDetails.hidden = true;
  dialogOutput.textContent = '';
  dialogClose.hidden = true;
}

function showResult(result) {
  dialogSteps.textContent = '';
  for (const step of result.steps ?? []) {
    dialogSteps.append(el('li', step.ok ? 'step step--ok' : 'step step--failed', step.label));
  }
  const failed = (result.steps ?? []).filter((step) => !step.ok || step.output);
  if (failed.length) {
    dialogOutput.textContent = failed.map((step) => `${step.label}\n${step.output}`).join('\n\n');
    dialogDetails.hidden = false;
  }
  dialogTitle.textContent = result.ok ? 'Fertig' : 'Es hat nicht geklappt';
  dialogMessage.textContent = result.ok ? (result.message ?? 'Fertig.') : (result.error ?? 'Unbekannter Fehler.');
  dialogMessage.dataset.kind = result.ok ? 'ok' : 'error';
  dialogClose.hidden = false;
}

publishEl.addEventListener('click', async () => {
  await saveNow();
  if (saveFailed) {
    showDialog('Es hat nicht geklappt');
    showResult({ ok: false, error: 'Die Änderungen konnten nicht gespeichert werden. Bitte kurz Bescheid geben.' });
    return;
  }
  showDialog('Wird hochgeladen …', 'Das dauert einen Moment. Bitte das Fenster offen lassen.');
  busy = true;
  updateHeader();
  try {
    const response = await fetch('/api/publish', { method: 'POST' });
    const result = await response.json().catch(() => ({ ok: false, error: 'Unerwartete Antwort vom Server.' }));
    showResult(result);
  } catch (error) {
    showResult({ ok: false, error: `Der Editor ist nicht erreichbar: ${error.message}` });
  } finally {
    busy = false;
    updateHeader();
  }
});

async function reload() {
  const response = await fetch('/api/state');
  const body = await response.json();
  if (body.error) throw new Error(body.error);
  state.data = body.data;
  sortWorks();
  state.images = body.images;
  dirty = false;
  render();
  setStatus('Alle Änderungen gespeichert', 'ok');
}

pullEl.addEventListener('click', async () => {
  await saveNow();
  busy = true;
  updateHeader();
  showDialog('Wird heruntergeladen …', 'Einen Moment bitte.');
  try {
    const response = await fetch('/api/pull', { method: 'POST' });
    const result = await response.json().catch(() => ({
      ok: false,
      error: 'Unerwartete Antwort vom Editor.',
    }));
    if (result.ok && result.changed) await reload();
    showResult(result);
  } catch (error) {
    showResult({ ok: false, error: `Der Editor ist nicht erreichbar: ${error.message}` });
  } finally {
    busy = false;
    updateHeader();
  }
});

// --- startup ---------------------------------------------------------------

async function pollImages() {
  try {
    const response = await fetch('/api/images');
    const body = await response.json();
    const images = body.images ?? [];
    if (images.join('\n') === state.images.join('\n')) return;
    state.images = images;
    for (const panel of worksEl.querySelectorAll('.panel')) {
      const work = panelWork.get(panel);
      if (!work) continue;
      fillImageOptions(panel.querySelector('.image-select'), work);
      panel.querySelector('.panel__thumb img').dataset.for = '';
      updatePanelState(panel);
    }
    updateHeader();
  } catch {
    // The server may be restarting — try again on the next tick.
  }
}

window.addEventListener('beforeunload', (event) => {
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = '';
});

async function init() {
  try {
    const response = await fetch('/api/state');
    const body = await response.json();
    if (body.error) throw new Error(body.error);
    state.data = body.data;
    sortWorks();
    state.images = body.images;
    render();
    setStatus('Alle Änderungen gespeichert', 'ok');
    setInterval(pollImages, POLL_DELAY);
  } catch (error) {
    setStatus(`Die Galerie konnte nicht geladen werden: ${error.message}`, 'error');
  }
}

init();
