const get = id => document.getElementById(id);
const tabs = document.querySelectorAll('[data-tab]');
function show(tab, scroll = false) {
  tabs.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tab === tab)));
  get('field').hidden = get('guide').hidden = tab !== 'field';
  get('market').hidden = tab !== 'market';
  if (tab !== 'field') stopCamera();
  if (scroll) get(tab).scrollIntoView({block: 'start'});
}
tabs.forEach(button => button.onclick = () => show(button.dataset.tab, true));
get('start').onclick = () => show('field', true);
get('browse').onclick = () => show('market', true);
let stream, photoUrl;
let cameraRequest = 0;
function stopCamera() {
  cameraRequest++;
  stream?.getTracks().forEach(track => track.stop());
  stream = null;
  get('video').srcObject = null;
  get('video').hidden = get('snap').hidden = true;
}
function setPhoto(file) {
  if (!file) return;
  stopCamera();
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = URL.createObjectURL(file);
  const preview = get('preview');
  preview.src = photoUrl;
  preview.hidden = false;
  get('placeholder').hidden = true;
  get('results').hidden = true;
  get('scan-status').textContent = '';
}
for (const id of ['photo', 'capture']) {
  get(id).onchange = event => {
    setPhoto(event.target.files[0]);
    event.target.value = '';
  };
}
get('camera').onclick = async () => {
  stopCamera();
  const request = cameraRequest;
  try {
    const selected = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}}, audio: false});
    if (request !== cameraRequest) {
      selected.getTracks().forEach(track => track.stop());
      return;
    }
    stream = selected;
    get('video').srcObject = stream;
    get('video').hidden = get('snap').hidden = false;
  } catch {
    if (request === cameraRequest) get('capture').click();
  }
};
get('snap').onclick = () => {
  const video = get('video');
  if (!video.videoWidth) return;
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  canvas.toBlob(setPhoto, 'image/jpeg');
};
window.addEventListener('pagehide', stopCamera);

const crops = [
  {name:'Sorghum', climate:'dry', drainage:['fast','well']},
  {name:'Cowpea', climate:'dry', drainage:['fast','well']},
  {name:'Pearl millet', climate:'dry', drainage:['fast']},
  {name:'Cassava', climate:'wet', drainage:['fast','well']},
  {name:'Okra', climate:'wet', drainage:['well']},
  {name:'Sweet potato', climate:'wet', drainage:['well','fast']},
  {name:'Irish potato', climate:'cool', drainage:['well']},
  {name:'Garden pea', climate:'cool', drainage:['well']},
  {name:'Cabbage', climate:'cool', drainage:['well']}
];
function visualClue(img) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const context = canvas.getContext('2d');
  context.drawImage(img, 0, 0, 48, 48);
  const pixels = context.getImageData(0, 0, 48, 48).data;
  let luminance = 0, vegetation = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i], pixels[i+1], pixels[i+2]];
    luminance += r * .213 + g * .715 + b * .072;
    if (g > r * 1.18 && g > b * 1.2) vegetation++;
  }
  const count = pixels.length / 4;
  if (vegetation / count > .2) return 'This image has substantial green areas. Try a closer photo of exposed soil.';
  const brightness = luminance / count;
  const tone = brightness < 80 ? 'dark' : brightness > 165 ? 'light' : 'mid-toned';
  return 'The sample appears ' + tone + ' in this photo. Lighting and surface moisture affect the reading.';
}
function element(tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
}
get('scan').onsubmit = async event => {
  event.preventDefault();
  const status = get('scan-status');
  const results = get('results');
  results.hidden = true;
  if (!photoUrl) {
    status.textContent = 'Add a soil photo to continue.';
    return;
  }
  const sampledUrl = photoUrl;
  const climate = get('climate').value;
  const drainage = get('drainage').value;
  try {
    const image = get('preview');
    await image.decode();
    if (sampledUrl !== photoUrl) return;
    const options = crops.filter(crop => crop.climate === climate && (drainage === 'unknown' || crop.drainage.includes(drainage)));
    let advice;
    if (drainage === 'slow') advice = 'Standing water can stress many crops. Check drainage and ask a local extension adviser about options for this field.';
    else if (climate === 'unknown') advice = 'Choose a climate to see crops worth investigating.';
    else if (!options.length) advice = 'No crop matches these inputs in the prototype. Ask a local extension adviser about options for your field.';
    else advice = options.map(crop => crop.name).join(', ') + '. Ask a local extension adviser about varieties and confirm suitability with a soil test.';
    results.replaceChildren(element('strong','Photo observation'), element('p',visualClue(image)), element('strong','Crops to investigate'), element('p',advice), element('small','Prototype uses basic image analysis. Crop suggestions use the climate and drainage you entered.'));
    results.hidden = false;
    status.textContent = 'Assessment ready.';
  } catch {
    if (sampledUrl === photoUrl) status.textContent = 'This image could not be read. Try a JPG, PNG or WebP.';
  }
};

const demo = [
  {crop:'Hass avocados', grower:'Highland Orchard', location:'Murang’a, Kenya', price:'KES 120 / kg', soil:'Deep, well-drained volcanic soil', rating:4.9, reviews:38},
  {crop:'Roma tomatoes', grower:'Sunridge Growers', location:'Arusha, Tanzania', price:'TZS 1,800 / kg', soil:'Well-drained loam with drip irrigation', rating:4.8, reviews:27},
  {crop:'White maize', grower:'Golden Valley Farm', location:'Kumasi, Ghana', price:'GHS 8 / kg', soil:'Moderately drained sandy loam', rating:4.7, reviews:42},
  {crop:'Orange sweet potatoes', grower:'Lakeview Produce', location:'Jinja, Uganda', price:'UGX 2,500 / kg', soil:'Loose, well-drained sandy loam', rating:4.6, reviews:19}
];
const key = 'agriafrica-listings-v1';
let localListings = [];
try {
  const saved = JSON.parse(localStorage.getItem(key) || '[]');
  if (Array.isArray(saved)) localListings = saved.filter(item => item && typeof item.crop === 'string');
} catch {}
function renderListings() {
  const query = get('query').value.trim().toLowerCase();
  const items = [...demo, ...localListings].filter(item => [item.crop,item.grower,item.location].join(' ').toLowerCase().includes(query));
  items.sort((a,b) => get('sort').value === 'name' ? a.crop.localeCompare(b.crop) : (b.rating || 0) - (a.rating || 0));
  const cards = items.map(item => {
    const card = element('article','');
    card.className = 'card';
    card.append(
      element('small', item.rating ? 'Demo · ★ ' + item.rating.toFixed(1) + ' · ' + item.reviews + ' buyer reviews' : 'Local listing · No reviews yet'),
      element('h3',item.crop),
      element('p',item.grower + ' · ' + item.location),
      element('strong',item.price),
      element('p',item.soil)
    );
    if (item.email) {
      const contact = element('a','Email seller');
      contact.href = 'mailto:' + encodeURIComponent(item.email).replace('%40','@');
      card.append(contact);
    }
    return card;
  });
  get('listings').replaceChildren(...(cards.length ? cards : [element('p','No matching produce found.')]));
}
get('query').oninput = get('sort').onchange = renderListings;
const dialog = get('listing-dialog');
get('sell').onclick = () => dialog.showModal();
get('close').onclick = () => dialog.close();
get('listing-form').onsubmit = event => {
  event.preventDefault();
  const entry = Object.fromEntries([...new FormData(event.target)].map(([key,value]) => [key,value.trim()]));
  if (Object.values(entry).some(value => !value)) return;
  const updated = [...localListings, entry];
  try {
    localStorage.setItem(key, JSON.stringify(updated));
  } catch {
    dialog.querySelector('p').textContent = 'Browser storage is unavailable. This listing could not be saved.';
    return;
  }
  localListings = updated;
  event.target.reset();
  dialog.close();
  get('query').value = '';
  renderListings();
  show('market', true);
};
renderListings();