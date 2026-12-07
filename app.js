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
  for (const k of ['exterior','interior']) { $(k).value = ''; $(k+'Other').value = ''; }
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
    pctSum += 4;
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
  $('bookCar').innerHTML = '<option value="">선택 안 함</option>' + cars.map((c,i) => `<option value="${i}">${esc(c.year)} ${esc(c.name)}</option>`).join('');
  render();
  renderPromoTable();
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
function selectCarIndex(index) {
  if (!Number.isInteger(index) || index < 0 || index >= cars.length) return;
  const changed = $('car').value !== String(index);
  if (changed) {
    clearColors();
    $('chkRetention').checked = $('chkTradeIn').checked = $('chkSSpecial').checked = $('chkConquest').checked = false;
  }
  $('car').value = String(index);
  applyAutoDiscount(true);
  syncRate(changed);
  calc();
  if (location.hash !== '#estimate') history.replaceState(history.state,'','#estimate');
  $('estimateTitle').focus({preventScroll:true});
  $('estimate').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
}
$('modelsList').onclick = e => {
  const b = e.target.closest('button[data-car]');
  if (!b) return;
  selectCarIndex(Number(b.dataset.car));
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
    calc();
  });
}
$('print').onclick = () => {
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
    renderPromoTable();
    if (cars.length) {
      render();
      applyAutoDiscount();
      syncRate(true);
      calc();
    }
  }
}).catch(() => {});

/* ===== 2차 업그레이드 : 12월 판매조건 한눈에 보기 ===== */
const KAKAO_URL = 'https://open.kakao.com/o/sPaZvFyh';
const promoTableModels = [
  {year:'2026', name:'C 200 AMG Line Special Edition'},
  {year:'2026', name:'E 200 Exclusive'},
  {year:'2026', name:'E 300 4MATIC AMG Line'},
  {year:'2027', name:'E 200 Exclusive'},
  {year:'2027', name:'GLC 300 4MATIC'},
  {year:'2027', name:'GLC 300 4MATIC Coupé'},
  {year:'2026', name:'GLE 350 4MATIC'},
  {year:'2026', name:'GLS 450 4MATIC AMG Line'},
  {year:'2027', name:'S 450 4MATIC'},
  {year:'2027', name:'GLC 300 4MATIC electric AMG Line (Launch Edition)'}
];
function findCarIndex(model) {
  const exact = cars.findIndex(c => c.year === model.year && c.name === model.name);
  if (exact >= 0) return exact;
  return cars.findIndex(c => c.year === model.year && compact(c.name).startsWith(compact(model.name)));
}
function promoMaxPct(pr) {
  if (!pr) return 0;
  return (pr.cashPct || 0) + (pr.mbmPct || 0) + (pr.retentionPct || 0) + (pr.conquestPct || 0) +
    (pr.sSpecial ? (pr.tradeInPct || 3) : (pr.tradeInPct || 0));
}
function promoMaxAmount(car, pr) {
  if (!pr) return 0;
  const total = car.price * 10000;
  const pctAmount = Math.round(total * promoMaxPct(pr) / 100);
  return Math.min(total, pctAmount + (pr.cashPct ? 0 : (pr.cashWon || 0)));
}
function promoBenefitChips(pr) {
  const chips = [];
  const add = (text, hot) => { if (text) chips.push({text, hot: !!hot}); };
  if (pr.zeroInterest) add(pr.zeroInterest, true);
  if (pr.mbmPct) add('MBM 금융 +' + pr.mbmPct + '%');
  if (pr.cashPct) add('현금 ' + pr.cashPct + '%');
  else if (pr.cashWon) add('현금 ' + (pr.cashWon / 10000).toLocaleString('ko-KR') + '만원');
  if (pr.retentionPct) add('재구매 +' + pr.retentionPct + '%');
  if (pr.tradeInPct) add('트레이드인 +' + pr.tradeInPct + '%');
  if (pr.conquestPct) add('컨퀘스트 +' + pr.conquestPct + '%');
  if (pr.ew) add(pr.ew);
  if (pr.extra) add(pr.extra);
  return chips;
}
function renderPromoTable() {
  const box = $('promoSummary');
  if (!box) return;
  if (!cars.length || !Object.keys(promoModels).length) return;
  const rows = promoTableModels.map(findCarIndex).filter(i => i >= 0);
  if (!rows.length) {
    box.innerHTML = '<p class="muted">12월 판매조건 표를 표시할 수 없습니다. 상담 시 조건을 확인해 드립니다.</p>';
    return;
  }
  const body = rows.map(i => {
    const car = cars[i], pr = promoOf(car);
    if (!pr) return '';
    const cash = pr.cashPct ? pr.cashPct + '%' : pr.cashWon ? (pr.cashWon / 10000).toLocaleString('ko-KR') + '만원' : '—';
    const maxWon = promoMaxAmount(car, pr);
    const maxMan = Math.round((car.price * 10000 - maxWon) / 10000);
    const chips = promoBenefitChips(pr).map(c => `<span${c.hot ? ' class="hot"' : ''}>${esc(c.text)}</span>`).join('');
    return `<tr data-car="${i}"><th scope="row"><button type="button" class="promo-link" data-car="${i}">${esc(car.year)} ${esc(car.name)}</button>` +
      `<small class="promo-class">${esc(car.spec[0])}</small></th>` +
      `<td data-label="정상가"><span class="promo-price">${car.price.toLocaleString('ko-KR')}만원</span></td>` +
      `<td data-label="현금 할인">${cash}</td>` +
      `<td data-label="최대 할인가"><span class="promo-max">${maxMan.toLocaleString('ko-KR')}만원` +
      `<small>최대 ${Math.round(maxWon / 10000).toLocaleString('ko-KR')}만원 할인</small></span></td>` +
      `<td data-label="핵심 혜택"><span class="chips">${chips || '상담 시 안내'}</span></td></tr>`;
  }).join('');
  box.innerHTML = `<p class="promo-caption">2026년 12월 대표 모델 판매조건 · 모델을 누르면 견적 계산기로 이동합니다</p>` +
    `<div class="promo-table-wrap"><table class="promo-table" aria-label="2026년 12월 대표 모델 판매조건">` +
    `<thead><tr><th scope="col">모델</th><th scope="col">정상가</th><th scope="col">현금 할인</th>` +
    `<th scope="col">최대 할인가</th><th scope="col">핵심 혜택</th></tr></thead><tbody>${body}</tbody></table></div>`;
}
$('promoSummary').addEventListener('click', e => {
  const row = e.target.closest('[data-car]');
  if (!row) return;
  selectCarIndex(Number(row.dataset.car));
});

/* ===== 2차 업그레이드 : 방문 상담 예약 폼 ===== */
const BOOKING_TEL = '01071305788';
function bookingMaxDate() {
  const [y, m, d] = seoulDate().split('-').map(Number);
  const last = new Date(Date.UTC(y, m + 2, 0)).getUTCDate();
  return new Date(Date.UTC(y, m + 1, Math.min(d, last))).toISOString().slice(0, 10);
}
function bookingInfo() {
  const purpose = $('bookPurpose').value;
  const date = $('bookDate').value;
  const time = $('bookTime').value;
  const name = $('bookName').value.trim();
  const phone = $('bookPhone').value.trim();
  const carIndex = $('bookCar').value;
  const note = $('bookNote').value.trim();
  const car = carIndex === '' ? null : cars[Number(carIndex)];
  const min = seoulDate(), max = bookingMaxDate();
  let error = '';
  if (!date) error = '방문 날짜를 선택해 주세요.';
  else if (date < min || date > max) error = '방문 날짜는 오늘부터 2개월 이내로 선택해 주세요.';
  else if (!name) error = '성함을 입력해 주세요.';
  else if (name.length > 40) error = '성함은 40자 이내로 입력해 주세요.';
  else if (phone && !/^[0-9+\-() ]{7,20}$/.test(phone)) error = '연락처를 숫자로 다시 확인해 주세요.';
  const lines = ['[방문 상담 예약 요청]', '방문 목적: ' + purpose, '희망 일시: ' + date + ' ' + time, '성함: ' + name];
  if (phone) lines.push('연락처: ' + phone);
  if (car) lines.push('관심 차종: ' + car.year + ' ' + car.name);
  if (note) lines.push('요청사항: ' + note.slice(0, 300));
  lines.push('보낸 곳: 판다벤츠 홈페이지 (pandabenz-jpg.github.io)');
  return {ok: !error, error, text: lines.join('\n')};
}
function bookingStatus(message, isError) {
  const el = $('bookStatus');
  el.textContent = message || '';
  el.classList.toggle('booking-error', !!isError);
}
function refreshBookingLink() {
  const info = bookingInfo();
  $('bookSms').href = 'sms:' + BOOKING_TEL + '?body=' + encodeURIComponent(info.ok ? info.text : '');
}
$('bookDate').min = seoulDate();
$('bookDate').max = bookingMaxDate();
['bookPurpose','bookDate','bookTime','bookName','bookPhone','bookCar','bookNote'].forEach(id => {
  $(id).addEventListener('input', () => { bookingStatus('', false); refreshBookingLink(); });
});
$('bookSms').addEventListener('click', e => {
  e.preventDefault();
  const info = bookingInfo();
  if (!info.ok) { bookingStatus(info.error, true); return; }
  bookingStatus('문자 앱으로 예약 내용을 전달합니다. 전송 버튼을 눌러 주세요.', false);
  location.href = 'sms:' + BOOKING_TEL + '?body=' + encodeURIComponent(info.text);
});
$('bookKakao').addEventListener('click', () => {
  const info = bookingInfo();
  if (!info.ok) { bookingStatus(info.error, true); return; }
  $('bookCopyBox').hidden = true;
  window.open(KAKAO_URL, '_blank', 'noopener');
  bookingStatus('예약 내용을 복사했습니다. 열린 오픈카톡 1:1 대화창에 붙여넣기(Ctrl+V)해 주세요.', false);
  const fail = () => {
    $('bookCopyText').value = info.text;
    $('bookCopyBox').hidden = false;
    $('bookCopyText').focus();
    $('bookCopyText').select();
    bookingStatus('자동 복사가 되지 않았습니다. 아래 내용을 직접 복사해 오픈카톡 대화창에 붙여넣어 주세요.', true);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(info.text).catch(fail);
  } else {
    fail();
  }
});
$('bookCopyAgain').addEventListener('click', () => {
  const info = bookingInfo();
  if (!info.ok) { bookingStatus(info.error, true); return; }
  $('bookCopyText').value = info.text;
  $('bookCopyText').focus();
  $('bookCopyText').select();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(info.text).then(
      () => bookingStatus('예약 내용을 다시 복사했습니다.', false),
      () => bookingStatus('복사가 되지 않으면 선택된 내용을 직접 복사해 주세요.', true));
  } else {
    bookingStatus('선택된 내용을 직접 복사해 주세요.', false);
  }
});
refreshBookingLink();
