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
let promoModels = {}, autoDiscount = true;
const promoOf = (car=selectedCar()) => car ? (promoModels[car.year + '|' + car.name] || null) : null;
function promoSummaryLine(pr) {
  if (!pr) return '';
  const parts = [];
  if (pr.cashPct) parts.push('현금 ' + pr.cashPct + '%');
  else if (pr.cashWon) parts.push('현금 ' + (pr.cashWon/10000).toLocaleString('ko-KR') + '만원');
  if (pr.mbmPct) parts.push('MBM +' + pr.mbmPct + '%');
  if (pr.zeroInterest) parts.push('무이자 0%');
  else if (pr.jc) parts.push('JC 저금리');
  if (pr.ew) parts.push('보증연장');
  return parts.join(' · ');
}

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
  $('modelsList').innerHTML = (showAll ? list : list.slice(0,limit)).map(c => `<article class="model"><small class="eyebrow">MY${esc(c.year.slice(2))}</small><h3>${esc(c.name)}</h3><strong>${c.price.toLocaleString('ko-KR')}만원</strong><p>${esc(c.spec.slice(0,3).join(' · '))}</p>${promoSummaryLine(promoOf(c)) ? `<p class="model-promo">${esc(promoSummaryLine(promoOf(c)))}</p>` : ''}<details><summary>상세 제원</summary><p>${c.spec.slice(3).map((v,i)=>esc(['배기량','최고출력','최대토크','배터리 셀','배터리 용량','변속기'][i]||'')+' '+esc(v)).join('<br>')}</p></details><button class="btn" type="button" data-car="${cars.indexOf(c)}">견적 계산 ↗</button></article>`).join('') || '<p>조건에 맞는 모델이 없습니다.</p>';
  $('more').hidden = Boolean(showAll) || list.length <= limit;
}

function number(id,max) {
  const raw = $(id).value.trim();
  if (!raw) return null;
  const x = Number(raw);
  return Number.isFinite(x) && x >= 0 && x <= max ? x : null;
}
function selectedCar() { return $('car').value === '' ? undefined : cars[Number($('car').value)]; }
function discountFor(car=selectedCar()) {
  if (!car) return null;
  const total = car.price*10000;
  if ($('discountMode').value === 'amount') {
    const raw = $('discountAmount').value.trim();
    if (!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)$/.test(raw)) return null;
    const amount = Number(raw.replaceAll(',',''));
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > total) return null;
    return {amount,percent:total ? amount/total*100 : 0};
  }
  const percent = number('discount',100);
  return percent === null ? null : {amount:Math.round(total*percent/100),percent};
}
let priorDiscountMode = 'percent';
function changeDiscountMode() {
  const mode = $('discountMode').value;
  $('discountMode').value = priorDiscountMode;
  const prior = discountFor();
  $('discountMode').value = mode;
  if (mode === 'amount') $('discountAmount').value = prior ? String(prior.amount) : '';
  else $('discount').value = prior ? String(Number(prior.percent.toFixed(8))) : '';
  priorDiscountMode = mode;
  calc();
}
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
  const car = selectedCar(), down = number('down',100), discount = discountFor(car)?.percent ?? null;
  const program = $('pay').value, customer = program === 'mbm-jc' ? $('jcCustomer').value : 'standard';
  const months = Number($('months').value), today = new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Seoul'});
  if (!car || down === null || discount === null || (program === 'mbm-jc' && !canUseJC())) return {mode:'unset'};
  const match = r => validRate(r) && r.program === program && r.customer === customer &&
    String(r.year) === car.year && compact(r.model) === compact(car.name) && r.months === months &&
    r.startDate <= today && today <= r.endDate && down >= r.minDownPct && down <= r.maxDownPct &&
    discount >= r.minDiscountPct-1e-8 && discount <= r.maxDiscountPct+1e-8;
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
  exterior:{version:0,data:null,pending:false},
  interior:{version:0,data:null,pending:false}
};
let photoDBPromise;
function openPhotoDB() {
  if (!photoDBPromise) {
    photoDBPromise = new Promise((resolve,reject)=>{
      const open = indexedDB.open('PandaBenzQuotePhotos',1);
      open.onupgradeneeded = () => open.result.createObjectStore('photos');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
      open.onblocked = () => reject(Error('photo storage blocked'));
    }).catch(error=>{photoDBPromise=undefined;throw error;});
  }
  return photoDBPromise;
}
async function photoRecord(action,key,record) {
  const db = await openPhotoDB();
  return new Promise((resolve,reject)=>{
    const tx = db.transaction('photos',action==='get'?'readonly':'readwrite');
    const store = tx.objectStore('photos');
    const req = action==='get' ? store.get(key) :
      action==='put' ? store.put(record,key) : store.delete(key);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(tx.error || Error('photo storage aborted'));
    tx.onerror=()=>reject(tx.error || Error('photo storage failed'));
  });
}
function photoKeys(slot) {
  const car = selectedCar();
  if (!car) return [];
  const exterior=compact(color('exterior')), interior=compact(color('interior'));
  const base=[car.year,compact(car.name),slot];
  if (slot==='interior') return interior ? [JSON.stringify([...base,interior])] : [];
  if (!exterior) return [];
  const general=JSON.stringify([...base,exterior,'*']);
  return interior ? [JSON.stringify([...base,exterior,interior]),general] : [general];
}
async function loadSavedPhoto(slot) {
  const p=photos[slot], keys=photoKeys(slot), version=p.version;
  if (!keys.length || p.data || p.pending) return;
  try {
    for (const key of keys) {
      const saved=await photoRecord('get',key);
      if (version!==p.version || p.data || p.pending) return;
      if (!saved || !/^data:image\/(?:jpeg|png|webp);base64,/.test(saved.data)) continue;
      const img=$(slot+'QuotePhoto');
      p.pending=true;
      photoState();
      img.src=saved.data;
      await img.decode();
      if (version!==p.version) return;
      p.pending=false;
      p.data=saved.data;
      p.savedKey=key;
      p.name=saved.name;
      $(slot+'PhotoFigure').hidden=false;
      $(slot+'PhotoRemove').hidden=false;
      $(slot+'PhotoForget').hidden=false;
      $(slot+'PhotoStatus').textContent='저장 사진 자동 적용: '+(saved.name||'');
      photoState();
      break;
    }
  } catch {
    if (version!==p.version) return;
    if (p.pending) clearPhoto(slot);
    $(slot+'PhotoStatus').textContent='저장 사진을 불러오지 못했습니다. 직접 첨부할 수 있습니다.';
  }
}
async function saveCurrentPhoto(slot) {
  const p=photos[slot], keys=photoKeys(slot), version=p.version, status=$(slot+'PhotoStatus');
  if (!p.data || p.pending) return;
  const broad = slot==='exterior' && $('exteriorReuse').checked;
  if (!keys.length || (slot==='exterior' && !broad && keys.length!==2)) {
    status.textContent=slot==='exterior' ? '외장색과 시트색을 먼저 선택해 주세요.' : '시트색을 먼저 선택해 주세요.';
    return;
  }
  const key=broad ? keys.at(-1) : keys[0];
  try {
    await photoRecord('put',key,{data:p.data,name:p.name});
    if (version!==p.version) return;
    p.savedKey=key;
    $(slot+'PhotoForget').hidden=false;
    status.textContent='이 브라우저에 저장 완료: '+(p.name||'');
  } catch { if(version===p.version) status.textContent='브라우저에 저장하지 못했습니다. 지금 견적에서는 그대로 사용할 수 있습니다.'; }
}
async function forgetCurrentPhoto(slot) {
  const p=photos[slot], key=p.savedKey, version=p.version;
  if (!key) return;
  try {
    await photoRecord('delete',key);
    if (version!==p.version) return;
    clearPhoto(slot);
    $(slot+'PhotoStatus').textContent='저장 사진을 삭제했습니다.';
  } catch { if(version===p.version) $(slot+'PhotoStatus').textContent='저장 사진을 삭제하지 못했습니다.'; }
}
function photoType(bytes) {
  const sig = [...new Uint8Array(bytes,0,Math.min(bytes.byteLength,12))];
  const start = a => a.every((b,i)=>sig[i]===b);
  if (start([255,216,255])) return 'image/jpeg';
  if (start([137,80,78,71,13,10,26,10])) return 'image/png';
  if (start([82,73,70,70]) && sig.slice(8,12).join(',')==='87,69,66,80') return 'image/webp';
  return null;
}
function photoData(bytes,type) {
  return new Promise((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(new Blob([bytes],{type}));
  });
}
function photoState() {
  const state = Object.values(photos);
  const count = state.filter(p => p.data && !p.pending).length;
  const pending = state.some(p => p.pending);
  $('quotePhotos').hidden = !count;
  $('photoStatus').textContent = pending ? '사진을 읽는 중입니다. 완료되면 인쇄할 수 있습니다.' :
    count ? '사진 '+count+'장 첨부 완료 · 아래 미리보기와 인쇄에 같은 사진이 들어갑니다.' :
    '사진 0장 첨부 · 견적서 사진 추가에서 파일을 선택해 주세요.';
  $('print').disabled = pending;
}
function clearPhoto(key) {
  const p = photos[key];
  ++p.version;
  p.data = null;
  p.savedKey = null;
  p.name = '';
  p.pending = false;
  $(key+'QuotePhoto').removeAttribute('src');
  $(key+'PhotoFigure').hidden = true;
  $(key+'PhotoRemove').hidden = true;
  $(key+'PhotoSave').hidden = true;
  $(key+'PhotoForget').hidden = true;
  if (key==='exterior') { $('exteriorReuseBox').hidden=true; $('exteriorReuse').checked=false; }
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
  $(key+'PhotoSave').onclick = () => saveCurrentPhoto(key);
  $(key+'PhotoForget').onclick = () => forgetCurrentPhoto(key);
  $(key+'PhotoFile').addEventListener('change',async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const status = $(key+'PhotoStatus');
    if (!file.size || file.size > 10_000_000) {
      status.textContent = 'JPG·PNG·WebP (10MB 이하)만 사용할 수 있습니다.';
      e.target.value = '';
      return;
    }
    clearPhoto(key);
    const p = photos[key], version = p.version;
    const img = $(key+'QuotePhoto');
    p.pending = true;
    $(key+'PhotoRemove').hidden = false;
    status.textContent = '사진을 불러오는 중…';
    photoState();
    try {
      const bytes = await file.arrayBuffer();
      const type = photoType(bytes);
      if (!type) throw Error('invalid photo');
      const data = await photoData(bytes,type);
      if (version !== p.version) return;
      img.src = data;
      await img.decode();
      if (version !== p.version) return;
      p.data = data;
      p.name = file.name;
      p.pending = false;
      $(key+'PhotoFigure').hidden = false;
      $(key+'PhotoSave').hidden = false;
      if (key==='exterior') $('exteriorReuseBox').hidden=false;
      status.textContent = '첨부 완료: '+file.name;
      photoState();
    } catch {
      if (version !== p.version) return;
      clearPhoto(key);
      status.textContent = '사진을 읽을 수 없습니다. JPG·PNG·WebP 원본인지 확인해 주세요.';
    }
  });
}

function updatePromoUI() {
  const car = selectedCar(), pr = promoOf(car);
  const box = $('promoAppliedBox'), checks = $('promoCheckboxes');
  if (!car || !pr) {
    box.hidden = true;
    checks.hidden = true;
    return;
  }
  const lines = [];
  if (pr.cashPct) lines.push('기본 현금 할인 ' + pr.cashPct + '%');
  else if (pr.cashWon) lines.push('기본 현금 할인 ' + fmt(pr.cashWon));
  if (pr.mbmPct) lines.push('MBM 금융 추가 할인 +' + pr.mbmPct + '% (일반할부/JC 이용 시)');
  if (pr.zeroInterest) lines.push(pr.zeroInterest);
  if (pr.if60 !== null && pr.if60 !== undefined) lines.push('일반할부(IF 60개월·선수30%) 기준 연 ' + pr.if60 + '%');
  if (pr.ew) lines.push(pr.ew);
  if (pr.extra) lines.push(pr.extra);
  if (lines.length) {
    box.innerHTML = '<strong>12월 프로모션 안내</strong>' + lines.map(l => '• ' + esc(l)).join('<br>');
    box.hidden = false;
  } else {
    box.hidden = true;
  }
  checks.hidden = false;
  $('chkRetentionWrap').hidden = !pr.retentionPct;
  $('chkRetentionLabel').textContent = '벤츠 재구매 고객 (Cash Retention +' + pr.retentionPct + '%)';
  const tradePct = (pr.sSpecial && $('chkSSpecial').checked) ? 3 : pr.tradeInPct;
  $('chkTradeInWrap').hidden = !pr.tradeInPct;
  $('chkTradeInLabel').textContent = '기존 벤츠 매각 (Trade-in +' + tradePct + '%)';
  $('chkSSpecialWrap').hidden = !pr.sSpecial;
  $('chkConquestWrap').hidden = !pr.conquestPct;
  $('chkConquestLabel').textContent = '타사 프리미엄 보유 (Conquest +' + pr.conquestPct + '% · 재구매와 중복 불가)';
  $('resetAutoDiscount').hidden = autoDiscount;
}

function applyAutoDiscount(force = false) {
  if (!autoDiscount && !force) return;
  autoDiscount = true;
  const car = selectedCar(), pr = promoOf(car);
  if (!car || !pr) return;
  const pay = $('pay').value;
  let pctSum = pr.cashPct || 0;
  let wonSum = pr.cashWon || 0;
  if (pay !== 'cash' && pr.mbmPct) pctSum += pr.mbmPct;
  if ($('chkRetention').checked && pr.retentionPct) pctSum += pr.retentionPct;
  if (pr.sSpecial && $('chkSSpecial').checked) {
    pctSum += 4; // 취득세 지원 +4%
    if ($('chkTradeIn').checked) pctSum += 3;
  } else if ($('chkTradeIn').checked && pr.tradeInPct) {
    pctSum += pr.tradeInPct;
  }
  if ($('chkConquest').checked && pr.conquestPct) pctSum += pr.conquestPct;

  if (wonSum && !pctSum) {
    $('discountMode').value = 'amount';
    priorDiscountMode = 'amount';
    $('discountAmount').value = wonSum.toLocaleString('ko-KR');
  } else {
    $('discountMode').value = 'percent';
    priorDiscountMode = 'percent';
    const total = car.price * 10000;
    const totalPct = pctSum + (wonSum && total ? (wonSum / total * 100) : 0);
    $('discount').value = String(Number(totalPct.toFixed(2)));
  }
  $('resetAutoDiscount').hidden = true;
}

function applyZeroInterestDefaults() {
  const pr = promoOf();
  if ($('pay').value !== 'mbm-jc' || !pr) return;
  if (pr.sSpecial && $('chkSSpecial').checked) {
    $('jcCustomer').value = 'retention';
    $('months').value = '24';
    return;
  }
  const z = pr.zeroInterest || '';
  if (z.includes('선수 75%')) {
    $('down').value = '75';
    $('months').value = '24';
  } else if (z.includes('선수 65%')) {
    $('down').value = '65';
    $('months').value = '24';
  }
}

function calc() {
  refreshJC();
  updatePromoUI();
  const car = selectedCar();
  const loan = $('pay').value !== 'cash';
  $('jcCustomerField').hidden = $('pay').value !== 'mbm-jc';
  $('jcCustomerField').style.display = $('jcCustomerField').hidden ? 'none' : '';
  $('loanFields').hidden = !loan;
  if (!car) return;
  const exterior = color('exterior'), interior = color('interior');
  updatePhotoCaptions(exterior,interior);
  $('quoteConfig').innerHTML = `<h3>${esc(car.year)}년형 ${esc(car.name)}</h3><p>구매 방식: ${esc(purchaseLabel())}<br>희망 외장: ${esc(exterior || '미선택')}<br>희망 시트: ${esc(interior || '미선택')}</p>`;
  const discount = discountFor(car), downPct = number('down',100);
  $('discountPercentField').hidden = $('discountMode').value !== 'percent';
  $('discountAmountField').hidden = $('discountMode').value !== 'amount';
  const rate = number('rate',100), months = Number($('months').value);
  const price = car.price*10000;
  if (discount === null) {
    $('net').textContent = '—';
    $('details').textContent = $('discountMode').value === 'amount' ? '할인금액을 0원부터 차량가까지 정수로 입력해 주세요.' : '할인율을 0~100% 사이로 입력해 주세요.';
    return;
  }
  const net = price-discount.amount;
  $('net').textContent = fmt(net);
  let details = `<p>정상 차량가 ${fmt(price)}<br>가정 할인율 ${pct(discount.percent)}<br>가정 할인금액 ${fmt(discount.amount)}</p>`;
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
  const changed = $('car').value !== b.dataset.car;
  if (changed) {
    clearColors();
    $('chkRetention').checked = $('chkTradeIn').checked = $('chkSSpecial').checked = $('chkConquest').checked = false;
  }
  $('car').value = b.dataset.car;
  applyAutoDiscount(true);
  syncRate(changed);
  calc();
  if (location.hash !== '#estimate') history.replaceState(history.state,'','#estimate');
  $('estimateTitle').focus({preventScroll:true});
  $('estimate').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
};
$('discountMode').addEventListener('change',changeDiscountMode);
$('rate').addEventListener('input', () => { rateMode = $('rate').value === '' ? 'unset' : 'manual'; rateInfo = ''; calc(); });
['car','pay','discount','discountAmount','down','months','jcCustomer'].forEach(id => $(id).addEventListener('input', () => {
  if (id === 'car') {
    clearColors();
    $('chkRetention').checked = $('chkTradeIn').checked = $('chkSSpecial').checked = $('chkConquest').checked = false;
    applyAutoDiscount(true);
  }
  if (id === 'pay') {
    setTerms();
    applyZeroInterestDefaults();
    applyAutoDiscount();
  }
  if (id === 'discount' || id === 'discountAmount') {
    autoDiscount = false;
  }
  syncRate(true);
  calc();
}));
['chkRetention','chkTradeIn','chkSSpecial','chkConquest'].forEach(id => $(id).addEventListener('change', () => {
  if (id === 'chkConquest' && $('chkConquest').checked) {
    $('chkRetention').checked = $('chkTradeIn').checked = $('chkSSpecial').checked = false;
  } else if (id !== 'chkConquest' && $(id).checked) {
    $('chkConquest').checked = false;
  }
  if (id === 'chkSSpecial' && $('chkSSpecial').checked) {
    $('chkRetention').checked = true;
  }
  applyZeroInterestDefaults();
  applyAutoDiscount();
  syncRate(true);
  calc();
}));
$('resetAutoDiscount').onclick = () => {
  applyAutoDiscount(true);
  syncRate(true);
  calc();
};
for (const id of ['exterior','interior','exteriorOther','interiorOther']) {
  $(id).addEventListener('input',() => {
    if (id.startsWith('exterior')) {
      clearPhoto('exterior');
      void loadSavedPhoto('exterior');
    } else {
      clearPhoto('interior');
      clearPhoto('exterior');
      void loadSavedPhoto('interior');
      void loadSavedPhoto('exterior');
    }
    calc();
  });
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
$('print').onclick = async () => {
  if (Object.values(photos).some(p => p.pending)) return;
  const pics = Object.keys(photos).filter(k=>photos[k].data).map(k=>$(k+'QuotePhoto'));
  try { await Promise.all(pics.map(img=>img.decode())); }
  catch { $('photoStatus').textContent = '인쇄용 사진을 불러오지 못했습니다. 사진을 다시 첨부해 주세요.'; return; }
  syncRate();
  calc();
  window.print();
};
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
  if (p.models && typeof p.models === 'object') {
    promoModels = p.models;
    if (cars.length) {
      render();
      applyAutoDiscount();
      syncRate(true);
      calc();
    }
  }
}).catch(() => {});
