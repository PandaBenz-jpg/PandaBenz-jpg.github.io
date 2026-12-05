'use strict';
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('ko-KR') + '원';
const pct = n => n.toLocaleString('ko-KR', {maximumFractionDigits:2}) + '%';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).normalize('NFKC').toLowerCase().trim();
const compact = s => norm(s).replace(/\s+/g,'');
const brandOf = car => /^Mercedes-AMG\s/i.test(car.name) ? 'amg' :
  /^Mercedes-Maybach\s/i.test(car.name) ? 'maybach' : 'benz';
const classOrder = ['A','CLA','C','CLE','E','S','GLA','GLB','GLC','GLE','GLS','G','V','EQA','EQB','EQC','EQE','EQS','SL','GT'];
const classOf = car => {
  const name = car.name.trim().replace(/^Mercedes-(?:AMG|Maybach)\s+/i,'');
  return name.match(/^[A-Z]+(?=\s|[-\d]|$)/i)?.[0].toUpperCase() || '기타';
};
const classLabel = code => /^[ACESGV]$/.test(code) ? code + ' 클래스' : code;
const orderedClasses = brand => Array.from(new Set(cars.filter(c => brandOf(c) === brand).map(classOf)))
  .sort((a,b) => (classOrder.includes(a) ? classOrder.indexOf(a) : 100) -
    (classOrder.includes(b) ? classOrder.indexOf(b) : 100) || a.localeCompare(b));
let cars = [], limit = 12, brand = 'benz', rates = [], localRates = [], publicJC = [], localJC = [], rateMode = 'unset', rateInfo = '';

function matches(name, value) {
  const q = compact(value), n = norm(name);
  if (!q) return true;
  if (/^[a-z]+\d/.test(q)) {
    return Array.from(n.matchAll(/\b[a-z]/g)).some(m => compact(n.slice(m.index)).startsWith(q));
  }
  return compact(n).includes(q);
}

function render() {
  const query = $('search').value, year = $('year').value, type = $('type').value;
  const modelClass = $('modelClass').value;
  const list = cars.filter(c =>
    brandOf(c) === brand && (!modelClass || classOf(c) === modelClass) &&
    matches(c.name, query) && (!year || c.year === year) &&
    (!type || c.spec[0].includes(type)));
  const showAll = Boolean(modelClass) || /^(gle|gls)(?:\s*\d.*)?$/i.test(query.trim());
  $('count').textContent = list.length + '개 모델';
  $('modelsList').innerHTML = (showAll ? list : list.slice(0,limit)).map(c => `<article class="model"><small class="eyebrow">MY${esc(c.year.slice(2))}</small><h3>${esc(c.name)}</h3><strong>${c.price.toLocaleString('ko-KR')}만원</strong><p>${esc(c.spec.slice(0,3).join(' · '))}</p><details><summary>상세 제원</summary><p>${c.spec.slice(3).map((v,i)=>esc(['배기량','최고출력','최대토크','배터리 셀','배터리 용량','변속기'][i]||'')+' '+esc(v)).join('<br>')}</p></details><button class="btn" type="button" data-car="${cars.indexOf(c)}">견적 계산 ↗</button></article>`).join('') || '<p>조건에 맞는 모델이 없습니다.</p>';
  $('more').hidden = Boolean(showAll) || list.length <= limit;
}

function number(id,max) {
  const raw = $(id).value.trim();
  if (!raw) return null;
  const x = Number(raw);
  return Number.isFinite(x) && x >= 0 && x <= max ? x : null;
}
function selectedCar() { return $('car').value === '' ? undefined : cars[Number($('car').value)]; }
const loanTerms = {loan:[12,24,36,48,60], 'mbm-jc':[24,36,48,60,72]};
function setTerms() {
  const values = loanTerms[$('pay').value];
  if (!values) return;
  const current = Number($('months').value);
  $('months').innerHTML = values.map(n => `<option value="${n}">${n}개월</option>`).join('');
  $('months').value = String(values.includes(current) ? current : 60);
}
function validDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(text+'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10) === text;
}
function validRate(r) {
  const percent = x => Number.isFinite(x) && x >= 0 && x <= 100;
  return r && ['loan','mbm-jc'].includes(r.program) && ['standard','retention'].includes(r.customer) &&
    /^(20)\d{2}$/.test(String(r.year)) && typeof r.model === 'string' && r.model.trim() &&
    loanTerms[r.program].includes(r.months) && percent(r.annualRate) &&
    typeof r.label === 'string' && !!r.label.trim() && r.label.length <= 140 &&
    validDate(r.startDate) && validDate(r.endDate) && r.startDate <= r.endDate &&
    percent(r.minDownPct) && percent(r.maxDownPct) && r.minDownPct <= r.maxDownPct &&
    percent(r.minDiscountPct) && percent(r.maxDiscountPct) && r.minDiscountPct <= r.maxDiscountPct;
}
const seoulDate = () => new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Seoul'});
function validJC(r) {
  return r && /^20\d{2}$/.test(String(r.year)) && typeof r.model === 'string' &&
    !!r.model.trim() && r.model.length <= 160 && validDate(r.startDate) &&
    validDate(r.endDate) && r.startDate <= r.endDate;
}
function canUseJC() {
  const c = selectedCar(), today = seoulDate();
  return !!c && [...publicJC,...localJC].some(r => validJC(r) && String(r.year) === c.year &&
    compact(r.model) === compact(c.name) && r.startDate <= today && today <= r.endDate);
}
const jcMenuOption = $('optionJC');
function refreshJC() {
  const allowed = canUseJC();
  if (allowed) {
    jcMenuOption.hidden = jcMenuOption.disabled = false;
    if (!jcMenuOption.parentNode) $('pay').appendChild(jcMenuOption);
  }
  if (!allowed && $('pay').value === 'mbm-jc') {
    $('pay').value = 'cash';
    $('rate').value = '';
    rateMode = 'unset';
    rateInfo = '';
  }
  if (!allowed && jcMenuOption.parentNode) jcMenuOption.remove();
  $('jcStatus').textContent = allowed ? 'MBM JC 대상 차종입니다. 적용 금리는 기간 및 조건별로 다릅니다.' :
    (publicJC.length || localJC.length) ? '이 연식·모델에는 현재 확인된 MBM JC 조건이 없습니다.' :
    'MBM JC는 확인된 조건표 대상 차량만 선택할 수 있습니다.';
}
function currentRate() {
  const car = selectedCar(), down = number('down',100), discount = number('discount',100);
  const program = $('pay').value, customer = program === 'mbm-jc' ? $('jcCustomer').value : 'standard';
  const months = Number($('months').value), today = new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Seoul'});
  if (!car || down === null || discount === null || (program === 'mbm-jc' && !canUseJC())) return {mode:'unset'};
  const match = r => validRate(r) && r.program === program && r.customer === customer &&
    String(r.year) === car.year && compact(r.model) === compact(car.name) && r.months === months &&
    r.startDate <= today && today <= r.endDate && down >= r.minDownPct && down <= r.maxDownPct &&
    discount >= r.minDiscountPct && discount <= r.maxDiscountPct;
  const local = localRates.filter(match);
  const eligible = local.length ? local : rates.filter(match);
  return eligible.length === 1 ? {mode:local.length ? 'local' : 'published', row:eligible[0]} :
    {mode:eligible.length ? 'ambiguous' : 'unset'};
}
function syncRate(resetManual = false) {
  if (rateMode === 'manual' && !resetManual) return;
  const {mode,row} = currentRate();
  $('rate').value = row ? String(row.annualRate) : '';
  rateMode = mode;
  rateInfo = row ? row.label : '';
}
const autoRate = () => rateMode === 'published' || rateMode === 'local';
const purchaseLabel = () => ({cash:'현금',loan:'일반 할부','mbm-jc':'벤츠 파이낸셜 저금리 (MBM JC)'}[$('pay').value] || '');
function color(key) {
  const mode = $(key).value;
  $(key+'OtherField').hidden = mode !== 'custom';
  return mode === 'custom' ? $(key+'Other').value.trim().slice(0,60) : mode;
}
function clearColors() {
  clearQuotePhotos();
  for (const k of ['exterior','interior']) { $(k).value = ''; $(k+'Other').value = ''; }
}
const photos = {
  exterior:{version:0,url:null,pending:false},
  interior:{version:0,url:null,pending:false}
};
const photoTypes = ['image/jpeg','image/png','image/webp'];
function photoState() {
  const state = Object.values(photos);
  $('quotePhotos').hidden = !state.some(p => p.url && !p.pending);
  $('print').disabled = state.some(p => p.pending);
}
function clearPhoto(key) {
  const p = photos[key];
  ++p.version;
  if (p.url) URL.revokeObjectURL(p.url);
  p.url = null;
  p.pending = false;
  $(key+'QuotePhoto').removeAttribute('src');
  $(key+'PhotoFigure').hidden = true;
  $(key+'PhotoRemove').hidden = true;
  $(key+'PhotoFile').value = '';
  $(key+'PhotoStatus').textContent = '';
  photoState();
}
function clearQuotePhotos() { Object.keys(photos).forEach(clearPhoto); }
function updatePhotoCaptions(exterior,interior) {
  $('exteriorPhotoCaption').textContent = exterior ? '외관 · '+exterior : '외관';
  $('interiorPhotoCaption').textContent = interior ? '시트 · '+interior : '시트';
}
for (const key of Object.keys(photos)) {
  $(key+'PhotoRemove').onclick = () => clearPhoto(key);
  $(key+'PhotoFile').addEventListener('change',async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const status = $(key+'PhotoStatus');
    if (!photoTypes.includes(file.type) || file.size === 0 || file.size > 10_000_000) {
      status.textContent = 'JPG·PNG·WebP (10MB 이하)만 사용할 수 있습니다.';
      e.target.value = '';
      return;
    }
    clearPhoto(key);
    const p = photos[key], version = p.version;
    const img = $(key+'QuotePhoto');
    p.url = URL.createObjectURL(file);
    p.pending = true;
    $(key+'PhotoRemove').hidden = false;
    status.textContent = '사진을 불러오는 중…';
    photoState();
    img.src = p.url;
    try {
      await img.decode();
      if (version !== p.version) return;
      p.pending = false;
      $(key+'PhotoFigure').hidden = false;
      status.textContent = '첨부됨 · 인쇄 및 PDF에 포함됩니다.';
      photoState();
    } catch {
      if (version !== p.version) return;
      clearPhoto(key);
      status.textContent = '사진을 읽을 수 없습니다. 파일을 다시 선택해 주세요.';
    }
  });
}
function calc() {
  refreshJC();
  const car = selectedCar();
  const loan = $('pay').value !== 'cash';
  $('jcCustomerField').hidden = $('pay').value !== 'mbm-jc';
  $('jcCustomerField').style.display = $('jcCustomerField').hidden ? 'none' : '';
  $('loanFields').hidden = !loan;
  if (!car) return;
  const exterior = color('exterior'), interior = color('interior');
  updatePhotoCaptions(exterior,interior);
  $('quoteConfig').innerHTML = `<h3>${esc(car.year)}년형 ${esc(car.name)}</h3><p>구매 방식: ${esc(purchaseLabel())}<br>희망 외장: ${esc(exterior || '미선택')}<br>희망 시트: ${esc(interior || '미선택')}</p>`;
  const discount = number('discount',100), downPct = number('down',100);
  const rate = number('rate',100), months = Number($('months').value);
  const price = car.price*10000;
  if (discount === null) {
    $('net').textContent = '—';
    $('details').textContent = '할인율을 0~100% 사이로 입력해 주세요.';
    return;
  }
  const net = price*(1-discount/100);
  $('net').textContent = fmt(net);
  let details = `<p>정상 차량가 ${fmt(price)}<br>가정 할인액 ${fmt(price-net)}</p>`;
  if (loan) {
    $('rateHint').textContent = autoRate() ? (rateMode === 'local' ? '상담용 금리표에서 자동 적용: ' : '공개 금리표에서 자동 적용: ') + rateInfo :
      rateMode === 'ambiguous' ? '같은 조건의 금리가 여러 개입니다. 확인한 연 금리를 직접 입력해 주세요.' :
      rateMode === 'manual' ? '직접 입력한 금리로 계산합니다.' :
      '선택한 조건에 확인된 금리가 없습니다. 기간별 금리표를 불러오거나 연 금리를 입력해 주세요.';
    if (rate === null || downPct === null || !Number.isInteger(months) || months <= 0) {
      details += '<p>적용 연 금리: ' + (rate === null ? '미입력 또는 확인 필요' : pct(rate)) + '<br>유효한 금리와 선수금을 입력하면 예상 월 납입금이 표시됩니다.</p>';
    } else {
      const down = net*downPct/100, principal = net-down, r = rate/1200;
      const m = r ? principal*r/-Math.expm1(-months*Math.log1p(r)) : principal/months;
      const label = autoRate() ? '자동 적용' : '직접 입력';
      details += `<p><b>적용 연 금리 ${pct(rate)}</b> (${label})<br>할부 기간 ${months}개월<br>선수금 ${fmt(down)}<br>할부 원금 ${fmt(principal)}<br>예상 월 납입금 ${fmt(m)}<br>총 예상 이자 ${fmt(Math.max(0,m*months-principal))}</p>`;
    }
  }
  $('details').innerHTML = details;
}
function updateClasses() {
  $('modelClass').innerHTML = '<option value="">전체 클래스</option>' + orderedClasses(brand)
    .map(code => `<option value="${esc(code)}">${esc(classLabel(code))}</option>`).join('');
  $('modelClass').value = '';
}
function loadJSON(path) { return fetch(path, {cache:'no-cache'}).then(r => { if (!r.ok) throw Error(path); return r.json(); }); }
function init(data) {
  if (!Array.isArray(data)) throw Error('vehicles');
  cars = data;
  updateClasses();
  $('car').innerHTML = cars.map((c,i) => `<option value="${i}">${esc(c.year)} ${esc(c.name)}</option>`).join('');
  render();
  syncRate();
  calc();
}
$('brandFilters').onclick = e => {
  const button = e.target.closest('button[data-brand]');
  if (!button || button.dataset.brand === brand) return;
  brand = button.dataset.brand;
  for (const b of $('brandFilters').querySelectorAll('button')) {
    b.classList.toggle('primary', b === button);
    b.setAttribute('aria-pressed', String(b === button));
  }
  $('search').value = $('year').value = $('type').value = '';
  updateClasses();
  limit = 12;
  render();
};
$('modelClass').addEventListener('change', () => {
  $('search').value = '';
  limit = 12;
  render();
});
['search','year','type'].forEach(id => $(id).addEventListener('input', () => {
  limit = 12;
  render();
}));
$('more').onclick = () => { limit += 12; render(); };
$('modelsList').onclick = e => {
  const b = e.target.closest('button[data-car]');
  if (!b) return;
  if ($('car').value !== b.dataset.car) clearColors();
  $('car').value = b.dataset.car;
  syncRate(true);
  calc();
  location.hash = 'estimate';
};
$('rate').addEventListener('input', () => { rateMode = $('rate').value === '' ? 'unset' : 'manual'; rateInfo = ''; calc(); });
['car','pay','discount','down','months','jcCustomer'].forEach(id => $(id).addEventListener('input', () => {
  if (id === 'car') clearColors();
  if (id === 'pay') setTerms();
  syncRate(true);
  calc();
}));
for (const id of ['exterior','interior','exteriorOther','interiorOther']) {
  $(id).addEventListener('input',calc);
}
let localLoadVersion = 0;
$('localRateFile').addEventListener('change',async () => {
  const version = ++localLoadVersion;
  const file = $('localRateFile').files?.[0];
  if (!file) return;
  try {
    if (file.size > 1_000_000) throw Error('size');
    const f = JSON.parse(await file.text());
    if (version !== localLoadVersion) return;
    if (!Array.isArray(f?.rates) || f.rates.length > 2500 || !f.rates.every(validRate) ||
        !Array.isArray(f.jcEligible) || f.jcEligible.length > 2500 || !f.jcEligible.every(validJC) ||
        !(f.rates.length || f.jcEligible.length)) throw Error('format');
    localRates = f.rates;
    localJC = f.jcEligible;
    $('localRateStatus').textContent = '이 화면에만 JC 대상 '+localJC.length+'종과 금리 '+localRates.length+'건을 불러왔습니다.';
  } catch {
    if (version !== localLoadVersion) return;
    localRates = [];
    localJC = [];
    $('localRateStatus').textContent = '파일을 읽지 못했습니다. JC 대상 목록이 포함된 최신 상담용 JSON을 선택해 주세요.';
  }
  $('localRateFile').value = '';
  syncRate(true);
  calc();
});
$('clearLocalRates').onclick = () => {
  ++localLoadVersion;
  localRates = [];
  localJC = [];
  $('localRateFile').value = '';
  $('localRateStatus').textContent = '불러온 상담용 금리를 지웠습니다.';
  syncRate(true);
  calc();
};
$('print').onclick = () => { syncRate(); calc(); window.print(); };
loadJSON('vehicles.json').then(init).catch(() => { $('count').textContent = '차량 데이터를 불러오지 못했습니다. GitHub Pages에서 열어 주세요.'; });
loadJSON('finance.json').then(f => {
  rates = f?.status === 'public' && Array.isArray(f.rates) ? f.rates : [];
  publicJC = f?.status === 'public' && Array.isArray(f.jcEligible) ? f.jcEligible.filter(validJC) : [];
  syncRate();
  calc();
}).catch(() => {});
loadJSON('promotion.json').then(p => {
  if (p.month) $('promoTitle').textContent = p.month + ' 구매 혜택';
  if (p.message) $('promoText').textContent = p.message;
}).catch(() => {});
