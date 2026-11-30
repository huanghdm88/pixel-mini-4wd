import { drawBroadcast, venueDesign } from './broadcast-designs.mjs';

const STORAGE_PREFIX = 'victorys-circuit/screens/v2/';
const LEGACY_KEY = 'victorys-circuit/screens/v1';
const MIGRATION_KEY = 'victorys-circuit/screens/migrated';
const MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']);
const byId = id => document.getElementById(id);

function canvasSurface() {
  const canvas = document.createElement('canvas');
  canvas.width = 576;
  canvas.height = 192;
  return canvas;
}

function cleanContent(value, preset) {
  return {
    title: typeof value.title === 'string' ? value.title.trim().slice(0, 32) : preset.title,
    subtitle: typeof value.subtitle === 'string' ? value.subtitle.trim().slice(0, 46) : preset.subtitle,
    color: /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : preset.color,
    image: typeof value.image === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(value.image)
      && value.image.length < 800_000 ? value.image : '',
  };
}

function readStored(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function moveLegacyToCircuit(event) {
  try {
    if (localStorage.getItem(MIGRATION_KEY)) return;
    const legacy = readStored(LEGACY_KEY);
    if (legacy) {
      const id = localStorage.getItem('victorys-circuit/event') || event.id;
      const key = STORAGE_PREFIX + id;
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(legacy));
    }
    localStorage.setItem(MIGRATION_KEY, '1');
  } catch {}
}

function decodeImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('This image could not be opened.'));
    image.src = src;
  });
}

async function uploadImage(file) {
  if (!MIME_TYPES.has(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPEG, WebP, GIF or AVIF under 12 MB.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await decodeImage(url);
    const surface = canvasSurface();
    const ctx = surface.getContext('2d');
    const scale = Math.max(surface.width / image.width, surface.height / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.fillStyle = '#101e34';
    ctx.fillRect(0, 0, surface.width, surface.height);
    ctx.drawImage(image, (surface.width - width) / 2, (surface.height - height) / 2, width, height);
    const data = surface.toDataURL('image/jpeg', 0.88);
    return { data, image: await decodeImage(data) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function setupBroadcast(initialEvent) {
  const texture = canvasSurface();
  const dialog = byId('screen-dialog');
  const summary = byId('screen-summary');
  const title = byId('screen-title');
  const subtitle = byId('screen-subtitle');
  const color = byId('screen-color');
  const file = byId('screen-file');
  const preview = byId('screen-preview');
  const save = byId('screen-save');
  const message = byId('screen-message');
  const localEdits = new Map();
  let activeEvent = initialEvent;
  let activePaint = 0;
  let editingEvent;
  let editingCount = 0;
  let draftImage;
  let draftData = '';
  let generation = 0;
  let revision = 0;

  moveLegacyToCircuit(initialEvent);

  function contentFor(event, preset = venueDesign(event)) {
    const saved = localEdits.has(event.id) ? localEdits.get(event.id) : readStored(STORAGE_PREFIX + event.id);
    return saved ? cleanContent(saved, preset) : preset;
  }

  function paintCircuit(image) {
    const request = ++activePaint;
    const event = activeEvent;
    const content = contentFor(event);
    drawBroadcast(texture, content, image, event);
    revision++;
    if (content.image && !image) {
      decodeImage(content.image).then(decoded => {
        if (request !== activePaint) return;
        drawBroadcast(texture, content, decoded, event);
        revision++;
      }).catch(() => {});
    }
  }
  paintCircuit();

  const readDraft = () => cleanContent({
    title: title.value,
    subtitle: subtitle.value,
    color: color.value,
    image: draftData,
  }, venueDesign(editingEvent));
  const paintPreview = () => drawBroadcast(preview, readDraft(), draftImage, editingEvent);
  document.fonts?.load('italic 700 62px "Chakra Petch"').then(() => {
    paintCircuit();
    if (dialog.open) paintPreview();
  }).catch(() => {});
  function loadDraft(content) {
    const request = ++generation;
    title.value = content.title;
    subtitle.value = content.subtitle;
    color.value = content.color;
    draftData = content.image;
    draftImage = undefined;
    file.value = '';
    save.disabled = false;
    message.textContent = '';
    paintPreview();
    if (draftData) {
      decodeImage(draftData).then(image => {
        if (request !== generation) return;
        draftImage = image;
        paintPreview();
      }).catch(() => {});
    }
  }

  function openEditor(event, count) {
    if (dialog.open) return;
    editingEvent = event;
    editingCount = count;
    summary.textContent = `${event.name} · Updates all ${count} circuit screens.`;
    loadDraft(contentFor(event));
    dialog.showModal();
  }
  byId('screen-cancel').addEventListener('click', () => dialog.close());
  byId('screen-reset').addEventListener('click', () => loadDraft(venueDesign(editingEvent)));
  byId('screen-remove-image').addEventListener('click', () => {
    draftData = '';
    draftImage = undefined;
    file.value = '';
    generation++;
    save.disabled = false;
    message.textContent = '';
    paintPreview();
  });
  [title, subtitle, color].forEach(input => input.addEventListener('input', paintPreview));
  file.addEventListener('change', async () => {
    const selected = file.files[0];
    if (!selected) return;
    const request = ++generation;
    save.disabled = true;
    message.textContent = 'Preparing image…';
    try {
      const { data, image } = await uploadImage(selected);
      if (request !== generation) return;
      draftData = data;
      draftImage = image;
      message.textContent = 'Image ready.';
      paintPreview();
    } catch (error) {
      if (request === generation) message.textContent = error.message;
    } finally {
      if (request === generation) save.disabled = false;
    }
  });
  dialog.addEventListener('close', () => { generation++; });
  byId('screen-form').addEventListener('submit', event => {
    event.preventDefault();
    if (save.disabled || !dialog.open) return;
    const preset = venueDesign(editingEvent);
    const content = readDraft();
    const custom = Object.keys(preset).some(key => content[key] !== preset[key]) ? content : null;
    localEdits.set(editingEvent.id, custom);
    const key = STORAGE_PREFIX + editingEvent.id;
    let feedback = `All ${editingCount} ${editingEvent.name} screens updated.`;
    try {
      if (custom) localStorage.setItem(key, JSON.stringify(custom));
      else localStorage.removeItem(key);
    } catch {
      feedback += ' Changes will last for this session.';
    }
    if (activeEvent.id === editingEvent.id) paintCircuit(draftImage);
    byId('broadcast-status').textContent = feedback;
    dialog.close();
  });

  return {
    setCircuit(event) {
      activeEvent = event;
      paintCircuit();
    },
    openEditor,
    get editing() { return dialog.open; },
    get texture() { return texture; },
    get revision() { return revision; },
  };
}
