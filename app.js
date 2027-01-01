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
// "나만의 예상 견적" 초기 기본 선택 차종 (목록에 없으면 첫 번째 차종으로 대체)
const DEFAULT_CAR = {year:'2027', name:'E 200 Exclusive'};
// 7일 이내 입금 사은품(골프백·폴딩 체어·보스턴백·캠핑 세트) 표시 스위치.
// 2027-01-01 화면 숨김 — 다시 보이게 하려면 이 값만 true로 바꾸면 배너와 견적 안내 문구가 함께 돌아온다.
// (사진 gift-*.jpg 와 style.css의 .gift-* 스타일은 그대로 보관)
const SHOW_GIFT_PROMO = false;
document.querySelectorAll('[data-gift-promo]').forEach(el => { el.hidden = !SHOW_GIFT_PROMO; });
const orderedClasses = brand => Array.from(new Set(cars.filter(c => brandOf(c) === brand).map(classOf)))
  .sort((a,b) => (classOrder.includes(a) ? classOrder.indexOf(a) : 100) -
    (classOrder.includes(b) ? classOrder.indexOf(b) : 100) || a.localeCompare(b));
let cars = [], limit = 12, brand = 'benz', rates = [], localRates = [], publicJC = [], localJC = [], rateMode = 'unset', rateInfo = '';
let promoModels = {}, autoDiscount = true, promoValidUntil = '', financeValidUntil = '', expiryUiApplied = false;
// 1월 조건 유효기간(validUntil: 2027-01-31)이 지나면 — 2027-02-01 00:00 KST부터 — 새 조건표가 올 때까지 자동 할인·금융 혜택을 중단한다.
const seoulDate = () => new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Seoul'});
const expiredAfter = until => /^\d{4}-\d{2}-\d{2}$/.test(String(until || '')) && seoulDate() > until;
const promoExpired = () => expiredAfter(promoValidUntil);
const financeExpired = () => expiredAfter(financeValidUntil);
const promoOf = (car=selectedCar()) => car && !promoExpired() ? (promoModels[car.year + '|' + car.name] || null) : null;
function promoSummaryLine(pr, car) {
  if (!pr) return '';
  const parts = [];
  if (car) {
    const max = promoMaxInfo(car, pr);
    if (max.pct > 0) parts.push('최대 ' + pctText(max.pct));
  }
  if (pr.cashPct) parts.push('현금 ' + pr.cashPct + '%');
  else if (pr.cashWon) parts.push('현금 ' + (pr.cashWon/10000).toLocaleString('ko-KR') + '만원');
  if (pr.mbmPct) parts.push('MBM 금융 +' + pr.mbmPct + '%');
  if (pr.zeroInterest) parts.push(pr.sSpecial ? 'K2K 무이자 0%' : '무이자 0%');
  else if (pr.jc) parts.push('JC 저금리');
  if (pr.ew) parts.push('보증연장');
  if (pr.e300TradeUpPct) parts.push('E 300 특별 트레이드인 +' + pr.e300TradeUpPct + '%');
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
  $('modelsList').innerHTML = (showAll ? list : list.slice(0,limit)).map(c => `<article class="model"><small class="eyebrow">MY${esc(c.year.slice(2))}</small><h3>${esc(c.name)}</h3><strong>${c.price.toLocaleString('ko-KR')}만원</strong><p>${esc(c.spec.slice(0,3).join(' · '))}</p>${promoSummaryLine(promoOf(c), c) ? `<p class="model-promo">${esc(promoSummaryLine(promoOf(c), c))}</p>` : ''}<details><summary>상세 제원</summary><p>${c.spec.slice(3).map((v,i)=>esc(['배기량','최고출력','최대토크','배터리 셀','배터리 용량','변속기'][i]||'')+' '+esc(v)).join('<br>')}</p></details><button class="btn" type="button" data-car="${cars.indexOf(c)}">견적 계산 ↗</button></article>`).join('') || '<p>조건에 맞는 모델이 없습니다.</p>';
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
// MBM JC는 그 차종의 1월 금융표에 있는 개월만 고른다 (일반 JC 24·60 / 무이자 명시 차종 24·36·48·60)
function jcMonthsFor(car) {
  if (!car || financeExpired()) return [];
  const today = seoulDate();
  return Array.from(new Set([...localRates, ...rates].filter(r => validRate(r) && r.program === 'mbm-jc' &&
    String(r.year) === car.year && compact(r.model) === compact(car.name) && r.startDate <= today && today <= r.endDate)
    .map(r => r.months))).sort((a, b) => a - b);
}
// MBM JC 0%(무이자) 조건: 일반 JC는 선수 75%·24개월, 무이자 별도 명시 차종은 선수 65%·해당 개월(24·36·48)
function jcZeroInfo(car) {
  if (!car || financeExpired()) return null;
  const today = seoulDate();
  const rows = [...localRates, ...rates].filter(r => validRate(r) && r.program === 'mbm-jc' && r.annualRate === 0 &&
    String(r.year) === car.year && compact(r.model) === compact(car.name) && r.startDate <= today && today <= r.endDate);
  if (!rows.length) return null;
  return {downPct: Math.min(...rows.map(r => r.minDownPct)),
    months: Array.from(new Set(rows.map(r => r.months))).sort((a, b) => a - b)};
}
function setTerms() {
  const pay = $('pay').value;
  const jc = pay === 'mbm-jc';
  let values = jc ? jcMonthsFor(selectedCar()) : loanTerms[pay];
  if (jc && !values.length) values = [24, 36, 48, 60];
  if (!values) return;
  const current = Number($('months').value);
  const fallback = jc ? (values.includes(24) ? 24 : values[0]) : 60;
  $('months').innerHTML = values.map(n => `<option value="${n}">${n}개월</option>`).join('');
  $('months').value = String(values.includes(current) ? current : fallback);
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
function validJC(r) {
  return r && /^20\d{2}$/.test(String(r.year)) && typeof r.model === 'string' &&
    !!r.model.trim() && r.model.length <= 160 && validDate(r.startDate) &&
    validDate(r.endDate) && r.startDate <= r.endDate;
}
function canUseJC() {
  const c = selectedCar(), today = seoulDate();
  if (financeExpired()) return false;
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
    // JC 대상이 아니라서 현금으로 되돌릴 때는 JC용으로 맞춰졌던 할부 조건도 기본값으로 되돌린다.
    $('down').value = '30';
    $('months').innerHTML = '<option>24</option><option>36</option><option>48</option><option selected>60</option>';
    $('jcCustomer').value = 'standard';
    $('rateHint').textContent = '';
  }
  if (!allowed && jcMenuOption.parentNode) jcMenuOption.remove();
  $('jcStatus').textContent = financeExpired() ? '1월 금융 조건이 종료되었습니다. 새 조건표 업데이트 전까지 MBM JC 자동 적용이 중단됩니다.' :
    allowed ? 'MBM JC 대상 차종입니다. 선수금은 최대 75%까지 입력할 수 있으며, 적용 금리는 기간·조건별로 다릅니다.' :
    (publicJC.length || localJC.length) ? '이 연식·모델에는 현재 확인된 MBM JC 조건이 없습니다.' :
    'MBM JC는 확인된 조건표 대상 차량만 선택할 수 있습니다.';
}
function currentRate() {
  if (financeExpired()) return {mode:'unset'};
  const car = selectedCar(), down = number('down',100), discount = discountFor(car)?.percent ?? null;
  const program = $('pay').value;
  let customer = $('jcCustomer').value;
  const months = Number($('months').value), today = seoulDate();
  if (!car || down === null || discount === null || (program === 'mbm-jc' && !canUseJC())) return {mode:'unset'};
  if (program === 'mbm-jc') {
    const pr = promoOf(car);
    // MY27 S-Class K2K 특별 금리(24개월 0% · 60개월 5.40%)는 K2K(기존 E-Class 이상 보유)를 체크했을 때만 적용한다.
    if (pr && pr.sSpecial) {
      if (!$('chkSSpecial').checked) return {mode:'unset'};
      customer = 'retention';
    }
  }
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
  const k2kPrefix = pr.sSpecial ? 'K2K 체크 시 — ' : '';
  if (pr.cashPct) lines.push('기본 현금 할인 ' + pr.cashPct + '%');
  else if (pr.cashWon) lines.push('기본 현금 할인 ' + fmt(pr.cashWon));
  if (pr.mbmPct) lines.push('MBM 금융 추가 할인 +' + pr.mbmPct + '% (일반할부/JC 이용 시)');
  if (pr.zeroInterest) lines.push(k2kPrefix + pr.zeroInterest);
  if (pr.if60 !== null && pr.if60 !== undefined) lines.push('일반할부(IF 60개월·선수30%) 기준 연 ' + pr.if60 + '%' + (pr.if60Retention ? ' · 리텐션 ' + pr.if60Retention + '%' : ''));
  if (pr.ew) lines.push(pr.ew);
  if (pr.extra) lines.push(k2kPrefix + pr.extra);
  if (SHOW_GIFT_PROMO) lines.push('계약 후 7일 이내 입금 시 ' + (isTEVModel(car) ? '골프백 또는 폴딩 체어(2개)' : '보스턴백 또는 캠핑 테이블·피크닉 블랭킷') + ' 증정');
  if (lines.length) {
    box.innerHTML = '<strong>1월 프로모션 안내</strong>' + lines.map(l => '• ' + esc(l)).join('<br>');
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
  $('chkE300TUWrap').hidden = !pr.e300TradeUpPct;
  $('chkE300TU').disabled = $('chkConquest').checked;
  $('resetAutoDiscount').hidden = autoDiscount;
}

function applyAutoDiscount(force = false) {
  if (!autoDiscount && !force) return;
  autoDiscount = true;
  const car = selectedCar(), pr = promoOf(car);
  if (!car) return;
  if (promoExpired()) {
    // 1월 조건 종료: 자동 할인을 0%로 되돌린다. (직접 입력한 할인은 건드리지 않는다)
    $('discountMode').value = 'percent';
    priorDiscountMode = 'percent';
    $('discount').value = '0';
    $('resetAutoDiscount').hidden = true;
    return;
  }
  if (!pr) return;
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
  if ($('chkE300TU').checked && pr.e300TradeUpPct) pctSum += pr.e300TradeUpPct;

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
  if (pr.sSpecial) {
    // MY27 S-Class K2K 특별 금융은 K2K(기존 E-Class 이상 보유) 체크 시에만 선수 65%·24개월 0%로 맞춘다.
    if ($('chkSSpecial').checked) {
      $('jcCustomer').value = 'retention';
      $('down').value = '65';
      $('months').value = '24';
    } else {
      $('jcCustomer').value = 'standard';
    }
    return;
  }
  const z = jcZeroInfo(selectedCar());
  // 일반 JC(무이자 별도 명시 없음): 선수 75%·24개월 0% / 무이자 별도 명시 차종: 선수 65%·표시된 개월(24·36·48)
  if (z) {
    $('down').value = String(z.downPct);
    $('months').value = String(z.months.includes(24) ? 24 : z.months[0]);
  }
}

const JC_MAX_DOWN_PCT = 75;
function clampDownForJC() {
  const jc = $('pay').value === 'mbm-jc';
  $('down').max = jc ? String(JC_MAX_DOWN_PCT) : '100';
  if (!jc) return;
  const raw = $('down').value.trim();
  const value = Number(raw);
  if (raw !== '' && Number.isFinite(value) && value > JC_MAX_DOWN_PCT) $('down').value = String(JC_MAX_DOWN_PCT);
}

function applyExpiredUI() {
  if (!promoExpired()) return;
  promoModels = {};
  if (expiryUiApplied) return;
  expiryUiApplied = true;
  document.body.classList.add('promo-expired');
  for (const id of ['promoSummary','promoFull','promoTools']) { const el = $(id); if (el) el.innerHTML = ''; }
  for (const id of ['monthly-flyer','promoSummary','promoAll']) { const el = $(id); if (el) el.hidden = true; }
  const note = document.querySelector('.promo-note'); if (note) note.hidden = true;
  if ($('promoTitle')) $('promoTitle').textContent = '구매 혜택 안내';
  if ($('promoText')) $('promoText').textContent = '1월 조건이 종료되었으며 새 조건표 업데이트 전입니다. 새 조건표가 준비되는 대로 업데이트해 드리겠습니다. 자세한 조건은 전화·오픈카톡으로 문의해 주세요.';
  if ($('promoExpired')) $('promoExpired').hidden = false;
  if ($('estimateExpired')) $('estimateExpired').hidden = false;
  if ($('estimateIntro')) $('estimateIntro').textContent = '할인·금리 조건에 따른 예상 견적이며 실제 판매 조건이나 금융 승인 결과가 아닙니다. 1월 조건이 종료되어 새 조건표 업데이트 전까지 자동 할인·금리 혜택은 적용되지 않습니다.';
}

function calc() {
  refreshJC();
  updatePromoUI();
  clampDownForJC();
  // 1월 조건 종료 시각(2027-02-01 00:00 KST)을 페이지를 열어 둔 채 넘긴 경우에도 화면을 종료 상태로 바꾼다.
  if (promoExpired() && !expiryUiApplied) {
    applyExpiredUI();
    if (cars.length) {
      render();
      if (autoDiscount) applyAutoDiscount(true);
      syncRate(true);
    }
  }
  if (financeExpired() && rateMode !== 'manual') syncRate(true);
  const car = selectedCar();
  const loan = $('pay').value !== 'cash';
  const pr = promoOf(car);
  // MY27 S-Class K2K는 K2K 체크박스가 고객 조건을 정하므로 MBM JC일 때는 고객 조건 선택칸을 숨긴다.
  const k2kControlsCustomer = $('pay').value === 'mbm-jc' && pr && pr.sSpecial;
  $('jcCustomerField').hidden = $('pay').value === 'cash' || k2kControlsCustomer;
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
    $('rateHint').textContent = rateMode === 'manual' ? '직접 입력한 금리로 계산합니다.' :
      autoRate() ? (rateMode === 'local' ? '상담용 금리표에서 자동 적용: ' : '공개 금리표에서 자동 적용: ') + rateInfo :
      rateMode === 'ambiguous' ? '같은 조건의 금리가 여러 개입니다. 확인한 연 금리를 직접 입력해 주세요.' :
      financeExpired() ? '1월 금융 조건이 종료되었습니다. 새 조건표 업데이트 전까지 금리 자동 적용이 중단되며, 연 금리를 직접 입력한 경우에만 계산됩니다.' :
      ($('pay').value === 'mbm-jc' && pr && pr.sSpecial && !$('chkSSpecial').checked) ?
        'MY27 S-Class K2K 특별 금리(24개월 0% · 60개월 5.40%)는 K2K — 기존 E-Class 이상 보유 고객 항목을 체크했을 때만 적용됩니다. 일반 재구매 고객에게는 적용되지 않습니다.' :
      ($('pay').value === 'mbm-jc' && jcZeroInfo(car)) ?
        '선택한 조건에 확인된 금리가 없습니다. 무이자 조건은 선수금 ' + jcZeroInfo(car).downPct + '%·' + jcZeroInfo(car).months.join('·') + '개월입니다.' :
      '선택한 조건에 확인된 금리가 없습니다. 선수금·기간·고객 조건을 확인하거나 연 금리를 직접 입력해 주세요.';
    if (rate === null || downPct === null || !Number.isInteger(months) || months <= 0) {
      details += '<p>적용 연 금리: ' + (rate === null ? '미입력 또는 확인 필요' : pct(rate)) + '<br>유효한 금리와 선수금을 입력하면 예상 월 납입금이 표시됩니다.</p>';
    } else {
      const down = net*downPct/100, principal = net-down, r = rate/1200;
      const m = r ? principal*r/-Math.expm1(-months*Math.log1p(r)) : principal/months;
      const label = autoRate() ? '자동 적용' : '직접 입력';
      details += `<p><b>적용 연 금리 ${pct(rate)}</b> (${label})<br>할부 기간 ${months}개월<br>선수금 ${fmt(down)}<br>할부 원금 ${fmt(principal)}<br>예상 월 납입금 ${fmt(m)}<br>총 예상 이자 ${fmt(Math.max(0,m*months-principal))}</p>`;
    }
  } else {
    $('rateHint').textContent = '';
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
  const defaultIndex = cars.findIndex(c => String(c.year) === DEFAULT_CAR.year && c.name === DEFAULT_CAR.name);
  $('car').value = String(defaultIndex >= 0 ? defaultIndex : 0);
  render();
  renderPromoTable();
  applyCarChange();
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
function applyCarChange() {
  // 차종을 바꾸면 먼저 새 차종의 JC 가능 여부로 구매 방식을 확정하고(refreshJC),
  // 그 구매 방식 기준으로 할인 → 금리 → 견적 순서로 다시 계산한다.
  refreshJC();
  setTerms();
  clampDownForJC();
  applyZeroInterestDefaults();
  applyAutoDiscount(true);
  syncRate(true);
  calc();
}
function selectCarIndex(index) {
  if (!Number.isInteger(index) || index < 0 || index >= cars.length) return;
  const changed = $('car').value !== String(index);
  if (changed) {
    clearColors();
    $('chkRetention').checked = $('chkTradeIn').checked = $('chkSSpecial').checked = $('chkConquest').checked = $('chkE300TU').checked = false;
    e300TuPrev = null;
  }
  $('car').value = String(index);
  applyCarChange();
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
    $('chkRetention').checked = $('chkTradeIn').checked = $('chkSSpecial').checked = $('chkConquest').checked = $('chkE300TU').checked = false;
    e300TuPrev = null;
    applyCarChange();
    return;
  }
  if (id === 'pay') {
    setTerms();
    clampDownForJC();
    applyZeroInterestDefaults();
    applyAutoDiscount();
  }
  if (id === 'down') clampDownForJC();
  if (id === 'discount' || id === 'discountAmount') {
    autoDiscount = false;
  }
  syncRate(true);
  calc();
}));
// E 300 특별 Trade-up +5%는 재구매 1%·트레이드인 1%와 함께 선택된다.
// 체크 시 기존 재구매·트레이드인 상태를 기억했다가, 해제하면 그 상태로 되돌린다.
// Trade-up이 체크된 상태에서 재구매나 트레이드인을 하나라도 끄면 Trade-up도 함께 해제한다.
let e300TuPrev = null;
function syncE300TradeUp(id) {
  const tu = $('chkE300TU');
  if (id === 'chkE300TU') {
    if (tu.checked) {
      e300TuPrev = {retention: $('chkRetention').checked, tradeIn: $('chkTradeIn').checked};
      $('chkRetention').checked = true;
      $('chkTradeIn').checked = true;
    } else if (e300TuPrev) {
      $('chkRetention').checked = e300TuPrev.retention;
      $('chkTradeIn').checked = e300TuPrev.tradeIn;
      e300TuPrev = null;
    }
    return;
  }
  if (tu.checked && ((id === 'chkRetention' && !$('chkRetention').checked) || (id === 'chkTradeIn' && !$('chkTradeIn').checked))) {
    tu.checked = false;
    e300TuPrev = null;
  }
}
['chkRetention','chkTradeIn','chkSSpecial','chkConquest','chkE300TU'].forEach(id => $(id).addEventListener('change', () => {
  if (id === 'chkConquest' && $('chkConquest').checked) {
    $('chkRetention').checked = $('chkTradeIn').checked = $('chkSSpecial').checked = $('chkE300TU').checked = false;
    e300TuPrev = null;
  } else if (id !== 'chkConquest' && $(id).checked) {
    $('chkConquest').checked = false;
  }
  $('chkE300TU').disabled = $('chkConquest').checked;
  if (id === 'chkSSpecial' && $('chkSSpecial').checked) {
    $('chkRetention').checked = true;
  }
  syncE300TradeUp(id);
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
  financeValidUntil = typeof f?.validUntil === 'string' ? f.validUntil : '';
  const usable = f?.status === 'public' && !financeExpired();
  rates = usable && Array.isArray(f.rates) ? f.rates : [];
  publicJC = usable && Array.isArray(f.jcEligible) ? f.jcEligible.filter(validJC) : [];
  syncRate();
  calc();
}).catch(() => {});
loadJSON('promotion.json').then(p => {
  promoValidUntil = typeof p.validUntil === 'string' ? p.validUntil : '';
  if (promoExpired()) {
    applyExpiredUI();
    if (cars.length) {
      render();
      applyAutoDiscount(true);
      syncRate(true);
      calc();
    }
    return;
  }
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

/* ===== 3차 업그레이드 : 1월 전차종 판매조건 · 금융할인 강조 ===== */
function pctText(n) {
  return (Math.round(n * 10) / 10).toLocaleString('ko-KR', {maximumFractionDigits:1}) + '%';
}
function manText(won) {
  return Math.round(won / 10000).toLocaleString('ko-KR') + '만원';
}
function isTEVModel(car) {
  return brandOf(car) !== 'benz' || classOf(car) === 'S';
}
function promoMaxInfo(car, pr) {
  const total = car.price * 10000;
  const cashPct = pr.cashPct || (pr.cashWon && total ? pr.cashWon / total * 100 : 0);
  const pct = cashPct + (pr.mbmPct || 0);
  return {pct, amount: Math.min(total, Math.round(total * pct / 100))};
}
const promoCatDefs = [
  {key:'all', label:'전체', test:() => true},
  {key:'sedan', label:'세단·해치백', test:c => c.spec[0] === '세단' || c.spec[0] === '해치백'},
  {key:'suv', label:'SUV·MPV', test:c => /SUV|MPV/.test(c.spec[0])},
  {key:'coupe', label:'쿠페·오픈카', test:c => ['쿠페','카브리올레','로드스터'].includes(c.spec[0])},
  {key:'ev', label:'전기차', test:c => c.spec[1] === '전기'},
  {key:'amg', label:'AMG·마이바흐', test:c => brandOf(c) !== 'benz'}
];
let promoCat = 'all', promoQuery = '', promoYear = '', promoToolsWired = false;
function promoCars() {
  const order = code => classOrder.includes(code) ? classOrder.indexOf(code) : 100;
  return cars.filter(c => promoModels[c.year + '|' + c.name]).sort((a,b) =>
    b.year.localeCompare(a.year) || order(classOf(a)) - order(classOf(b)) || a.price - b.price);
}
function promoFiltered() {
  const def = promoCatDefs.find(d => d.key === promoCat) || promoCatDefs[0];
  return promoCars().filter(c => def.test(c) && (!promoYear || c.year === promoYear) && matches(c.name, promoQuery));
}
function promoExtraChips(pr) {
  const out = [];
  const add = (text, hot, title, cls) => { if (text) out.push({text, hot:!!hot, title:title || text, cls:cls || ''}); };
  if (pr.zeroInterest) add(pr.sSpecial ? 'K2K 무이자 할부 0%' : '무이자 할부 0%', true, pr.zeroInterest);
  if (pr.retentionPct) add('재구매 +' + pr.retentionPct + '%');
  if (pr.tradeInPct) add('트레이드인 +' + pr.tradeInPct + '%');
  if (pr.conquestPct) add('컨퀘스트 +' + pr.conquestPct + '%');
  if (pr.ew) add(pr.ew.length > 20 ? pr.ew.slice(0,20) + '…' : pr.ew, false, pr.ew);
  if (pr.e300TradeUpPct) add('1월 신규 · E 300 +' + pr.e300TradeUpPct + '%', false, pr.extra || 'E 300 특별 트레이드인 +' + pr.e300TradeUpPct + '%', 'tu');
  if (pr.extra && !pr.e300TradeUpPct) add(pr.extra.length > 24 ? pr.extra.slice(0,24) + '…' : pr.extra, false, pr.extra);
  return out;
}
function renderPromoToolbar() {
  const box = $('promoTools');
  if (!box || promoToolsWired) return;
  box.innerHTML = '<div class="promo-tabs" role="tablist" aria-label="차종 분류">' +
    promoCatDefs.map(d => '<button type="button" class="promo-tab" role="tab" data-cat="' + d.key +
      '" aria-selected="' + (d.key === promoCat) + '">' + esc(d.label) + '<small data-count></small></button>').join('') +
    '</div><div class="promo-filters"><input type="search" id="promoQuery" placeholder="차종 검색 (예: GLC, E 200)" aria-label="차종 검색" autocomplete="off">' +
    '<select id="promoYear" aria-label="연식"><option value="">전체 연식</option><option value="2027">2027년형</option><option value="2026">2026년형</option></select></div>' +
    '<p class="promo-count muted" id="promoCount" aria-live="polite"></p>';
  box.addEventListener('click', e => {
    const tab = e.target.closest('button[data-cat]');
    if (!tab) return;
    promoCat = tab.dataset.cat;
    for (const b of box.querySelectorAll('.promo-tab')) b.setAttribute('aria-selected', String(b === tab));
    renderPromoRows();
  });
  $('promoQuery').addEventListener('input', e => { promoQuery = e.target.value; renderPromoRows(); });
  $('promoYear').addEventListener('change', e => { promoYear = e.target.value; renderPromoRows(); });
  promoToolsWired = true;
}
const promoFeaturedKeys = [
  '2027|E 200 Exclusive',
  '2026|C 200 AMG Line Special Edition',
  '2027|E 300 4MATIC AMG Line',
  '2027|GLC 300 4MATIC',
  '2027|GLC 300 4MATIC AMG Line',
  '2027|S 500 4MATIC Long'
];
function promoRowHtml(car) {
  const i = cars.indexOf(car), pr = promoModels[car.year + '|' + car.name] || {};
  const total = car.price * 10000;
  const max = promoMaxInfo(car, pr);
  const cashPct = pr.cashPct || (pr.cashWon && total ? pr.cashWon / total * 100 : 0);
  const cashAmount = Math.min(total, pr.cashPct ? Math.round(total * pr.cashPct / 100) : (pr.cashWon || 0));
  const cashCell =
    '<span class="promo-net promo-net-cash">' + manText(total - cashAmount) + '</span>' +
    (cashAmount > 0 ?
      '<span class="promo-net-sub"><span class="cash-mark">' + (pr.cashPct ? '현금 ' + pctText(pr.cashPct) + ' · -' + manText(cashAmount) : '현금 할인 ' + manText(cashAmount)) + '</span></span>' :
      '<span class="promo-net-sub">현금 할인 없음</span>');
  const mbmCell = max.pct - cashPct > 1e-9 ?
    '<span class="promo-net promo-net-mbm">' + manText(total - max.amount) + '</span>' +
    '<span class="promo-net-sub"><span class="mbm-tag">MBM +' + pr.mbmPct + '%</span> · 최대 ' + pctText(max.pct) + '</span>' :
    '<span class="promo-none">—</span><span class="promo-net-sub">MBM 금융 추가 할인 없음</span>';
  const chips = promoExtraChips(pr).map(c => { const cls = [c.hot ? 'hot' : '', c.cls].filter(Boolean).join(' '); return '<span' + (cls ? ' class="' + cls + '"' : '') + ' title="' + esc(c.title) + '">' + esc(c.text) + '</span>'; }).join('');
  return '<tr data-car="' + i + '"><th scope="row"><button type="button" class="promo-link" data-car="' + i + '">' + esc(car.year) + ' ' + esc(car.name) + '</button>' +
    '<small class="promo-class">' + esc(car.spec[0]) + ' · ' + esc(car.spec[1]) + '</small></th>' +
    '<td data-label="정상가"><span class="promo-price">' + car.price.toLocaleString('ko-KR') + '만원</span></td>' +
    '<td data-label="현금 예상가" class="promo-col-cash">' + cashCell + '</td>' +
    '<td data-label="MBM 금융 시 예상가" class="promo-col-mbm">' + mbmCell + '</td>' +
    '<td data-label="추가 혜택"><span class="chips">' + (chips || '<span class="promo-none">상담 시 안내</span>') + '</span></td></tr>';
}
function promoTableHtml(label, caption, list) {
  return '<p class="promo-caption">' + caption + '</p>' +
    '<div class="promo-table-wrap"><table class="promo-table" aria-label="' + esc(label) + '">' +
    '<thead><tr><th scope="col">모델</th><th scope="col">정상가</th>' +
    '<th scope="col" class="promo-col-cash">현금 예상가<small>현금 할인만 적용</small></th>' +
    '<th scope="col" class="promo-col-mbm">MBM 금융 시 예상가<small>현금 + MBM 금융 할인</small></th>' +
    '<th scope="col">추가 혜택</th></tr></thead>' +
    '<tbody>' + list.map(promoRowHtml).join('') + '</tbody></table></div>';
}
function renderPromoFeatured() {
  const box = $('promoSummary');
  if (!box) return;
  const list = promoFeaturedKeys.map(key => cars.find(c => c.year + '|' + c.name === key)).filter(Boolean);
  if (!list.length) return;
  box.innerHTML = promoTableHtml('2027년 1월 대표 모델 구매 혜택',
    '<b>이달 대표 모델 ' + list.length + '종</b> 요약 · 모델을 누르면 견적 계산기로 이동합니다 · 전체 ' +
    promoCars().length + '개 모델은 아래 ‘전차종 펼쳐서 보기’에서 확인하실 수 있습니다', list);
}
function renderPromoRows() {
  const box = $('promoFull');
  if (!box) return;
  const all = promoCars(), list = promoFiltered();
  for (const b of document.querySelectorAll('#promoTools .promo-tab')) {
    const def = promoCatDefs.find(d => d.key === b.dataset.cat);
    const small = b.querySelector('small');
    if (def && small) small.textContent = all.filter(c => def.test(c) &&
      (!promoYear || c.year === promoYear) && matches(c.name, promoQuery)).length;
  }
  const count = $('promoCount');
  if (count) count.textContent = (!promoCat || promoCat === 'all') && !promoYear && !promoQuery ?
    '전체 ' + list.length + '개 모델' : list.length + '개 모델 · 전체 ' + all.length + '개 중';
  if (!list.length) {
    box.innerHTML = '<p class="muted">조건에 맞는 차종이 없습니다. 검색어를 지우거나 다른 분류를 선택해 주세요.</p>';
    return;
  }
  box.innerHTML = promoTableHtml('2027년 1월 전 차종 판매조건',
    '2027년 1월 전 차종 판매조건 · 모델을 누르면 견적 계산기로 이동합니다 · MBM 금융 시 예상가는 일반할부·MBM JC 이용 시 기준이며, MBM 추가 할인이 없는 차종은 ‘—’로 표시했습니다', list);
}
function renderPromoTable() {
  if (!$('promoSummary') || !$('promoFull')) return;
  if (!cars.length || !Object.keys(promoModels).length) return;
  renderPromoToolbar();
  renderPromoFeatured();
  renderPromoRows();
  const count = $('promoAllCount');
  if (count) count.textContent = String(promoCars().length);
}
$('promoSummary').addEventListener('click', e => {
  const row = e.target.closest('[data-car]');
  if (!row) return;
  selectCarIndex(Number(row.dataset.car));
});
$('promoFull').addEventListener('click', e => {
  const row = e.target.closest('[data-car]');
  if (!row) return;
  selectCarIndex(Number(row.dataset.car));
});

/* ===== 7차 : 2027.01 프로모션 하이라이트 미니 전단지 ===== */
// 카드를 누르면 "연식|차종명"으로 견적 계산기의 차종을 선택하고 견적 섹션으로 이동한다.
function selectQuoteByKey(key) {
  const parts = String(key).split('|');
  const year = parts.shift(), name = parts.join('|');
  const index = cars.findIndex(c => String(c.year) === year && c.name === name);
  if (index >= 0) selectCarIndex(index);
  return index >= 0;
}
if ($('monthly-flyer')) {
  $('monthly-flyer').addEventListener('click', e => {
    const btn = e.target.closest('[data-quote-car]');
    if (btn) selectQuoteByKey(btn.dataset.quoteCar);
  });
}

/* ===== 방문 예약 : 네이버 예약 중심 개편 ===== */
const BOOKING_TEL = '01071305788';
function bookingMaxDate() {
  const [y, m, d] = seoulDate().split('-').map(Number);
  const last = new Date(Date.UTC(y, m + 2, 0)).getUTCDate();
  return new Date(Date.UTC(y, m + 1, Math.min(d, last))).toISOString().slice(0, 10);
}
function bookingInfo() {
  const dateEl = $('bookDate'), purposeEl = $('bookPurpose'), carEl = $('bookCar'), noteEl = $('bookNote');
  const date = dateEl ? dateEl.value : '';
  const purpose = purposeEl ? purposeEl.value : '';
  const carIndex = carEl ? carEl.value : '';
  const note = noteEl ? noteEl.value.trim() : '';
  const car = carIndex === '' ? null : cars[Number(carIndex)];
  const min = seoulDate(), max = bookingMaxDate();
  const lines = [];
  if (date && date >= min && date <= max) lines.push('방문 희망일: ' + date);
  if (purpose) lines.push('방문 목적: ' + purpose);
  if (car) lines.push('관심 차종: ' + car.year + ' ' + car.name);
  if (note) lines.push('요청사항: ' + note.slice(0, 300));
  if (!lines.length) return {hasContent: false, text: ''};
  lines.unshift('[방문 상담 문의]');
  lines.push('보낸 곳: 판다벤츠 홈페이지 (pandabenz-jpg.github.io)');
  return {hasContent: true, text: lines.join('\n')};
}
function bookingStatus(message, isError) {
  const el = $('bookStatus');
  if (!el) return;
  el.textContent = message || '';
  el.classList.toggle('booking-error', !!isError);
}
if ($('bookDate')) {
  $('bookDate').min = seoulDate();
  $('bookDate').max = bookingMaxDate();
}
['bookPurpose','bookDate','bookCar','bookNote'].forEach(id => {
  const el = $(id);
  if (el) el.addEventListener('input', () => bookingStatus('', false));
});
const bookKakaoBtn = $('bookKakao');
if (bookKakaoBtn) bookKakaoBtn.addEventListener('click', () => {
  // 링크 자체가 오픈카톡을 새 창으로 엶(인앱 브라우저에서도 동작). 적어 둔 내용이 있으면 복사만 덧붙인다.
  const info = bookingInfo();
  if ($('bookCopyBox')) $('bookCopyBox').hidden = true;
  if (!info.hasContent) {
    bookingStatus('오픈카톡 1:1 대화창을 열었습니다. 위에 내용을 적어 두시면 다음부터 자동으로 복사됩니다.', false);
    return;
  }
  bookingStatus('문의 내용을 복사했습니다. 열린 오픈카톡 대화창에 붙여넣기(Ctrl+V)해 주세요.', false);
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
const bookCopyAgainBtn = $('bookCopyAgain');
if (bookCopyAgainBtn) bookCopyAgainBtn.addEventListener('click', () => {
  const info = bookingInfo();
  if (!info.hasContent) { bookingStatus('먼저 오픈카톡으로 보낼 내용을 적어 주세요.', true); return; }
  $('bookCopyText').value = info.text;
  $('bookCopyText').focus();
  $('bookCopyText').select();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(info.text).then(
      () => bookingStatus('문의 내용을 다시 복사했습니다.', false),
      () => bookingStatus('복사가 되지 않으면 선택된 내용을 직접 복사해 주세요.', true));
  } else {
    bookingStatus('선택된 내용을 직접 복사해 주세요.', false);
  }
});

/* ===== 5차 업그레이드 : 분당 정자 시승차 30대 ===== */
const TD_BOOK = 'https://m.booking.naver.com/booking/13/bizes/1471458/items/6960733';
const TD_TALK = 'https://open.kakao.com/o/sPaZvFyh';
let tdCars = [], tdFilterDefs = [], tdActive = '전체';
function tdYearText(car) { return car.year; }
function tdCardHtml(car) {
  const ev = car.filters.includes('전기차'), amg = car.filters.includes('AMG');
  const color = car.color || {};
  const badges = '<div class="td-badges">' +
        (ev ? '<span class="td-badge ev">EV</span>' : '') +
        (amg ? '<span class="td-badge amg">AMG</span>' : '') +
      '</div>';
  const thumb = car.image ?
    '<div class="td-thumb">' +
      '<img src="' + esc(car.image) + '" alt="' + esc(car.displayName) + '" width="800" height="450" loading="lazy" decoding="async">' +
      badges +
    '</div>' :
    '<div class="td-thumb td-noimg" role="img" aria-label="' + esc(car.displayName) + ' 전시장 실차 사진 준비 중">' +
      '<div class="td-ph"><span class="td-ph-mark" aria-hidden="true">✧</span>' +
        '<span class="td-ph-txt">전시장 실차<br>사진 준비 중</span></div>' +
      badges +
    '</div>';
  return '<article class="td-card">' +
    thumb +
    '<div class="td-body">' +
      '<h3 class="td-name">' + esc(car.displayName) + '</h3>' +
      '<p class="td-meta">' + esc(tdYearText(car)) + ' · ' + esc(car.body) + '</p>' +
      '<p class="td-color"><span class="td-swatch" style="background:' + esc(color.hex || '#888') + '"></span>' +
        esc(color.nameKr || '색상 확인') +
        (color.code ? ' <span class="td-code">' + esc(color.code) + '</span>' : '') + '</p>' +
      '<div class="td-cta">' +
        '<a class="book" href="' + TD_BOOK + '" target="_blank" rel="noopener noreferrer"><span class="td-lbl-full">시승 예약</span><span class="td-lbl-short">예약</span></a>' +
        '<a class="talk" href="' + TD_TALK + '" target="_blank" rel="noopener noreferrer"><span class="td-lbl-full">카톡 상담</span><span class="td-lbl-short">카톡</span></a>' +
      '</div>' +
    '</div>' +
  '</article>';
}
function tdRenderChips() {
  const box = $('tdFilters');
  if (!box || !tdFilterDefs.length) return;
  box.innerHTML = tdFilterDefs.map(f => {
    const n = tdCars.filter(c => c.filters.includes(f.key)).length;
    const cls = f.key === '전기차' ? ' ev' : f.key === 'AMG' ? ' amg' : '';
    return '<button type="button" class="td-chip' + cls + '" data-key="' + esc(f.key) +
      '" aria-pressed="' + (f.key === tdActive) + '">' + esc(f.label) +
      '<small>' + n + '</small></button>';
  }).join('');
  box.onclick = e => {
    const b = e.target.closest('button[data-key]');
    if (!b || b.dataset.key === tdActive) return;
    tdActive = b.dataset.key;
    for (const x of box.querySelectorAll('button[data-key]')) x.setAttribute('aria-pressed', String(x === b));
    tdRenderCars();
  };
}
function tdRenderCars() {
  const grid = $('tdGrid');
  if (!grid) return;
  const list = tdCars.filter(c => c.filters.includes(tdActive));
  const count = $('tdCount');
  if (count) count.textContent = tdActive === '전체' ?
    '전체 ' + list.length + '대 · 연식과 색상은 실제 전시 차량 기준입니다' :
    tdActive + ' ' + list.length + '대 · 전체 ' + tdCars.length + '대 중';
  grid.innerHTML = list.map(tdCardHtml).join('');
}
loadJSON('testdrive.json').then(d => {
  if (!$('tdGrid') || !d || !Array.isArray(d.cars)) return;
  tdCars = d.cars;
  tdFilterDefs = Array.isArray(d.filters) && d.filters.length ? d.filters :
    [{key:'전체', label:'전체'}].concat(Array.from(new Set(tdCars.flatMap(c => c.filters.filter(k => k !== '전체')))).map(k => ({key:k, label:k})));
  tdRenderChips();
  tdRenderCars();
}).catch(() => {
  const count = $('tdCount');
  if (count) count.textContent = '시승차 목록을 불러오지 못했습니다. GitHub Pages에서 확인해 주세요.';
});

/* ===== 6차 : 첫 화면 전시장 배경 영상 (자동재생 · 절전/모션 최소화 배려) ===== */
(function () {
  const video = document.querySelector('.hero-video');
  if (!video) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  video.muted = true;
  if (reduce && reduce.matches) { try { video.removeAttribute('autoplay'); video.pause(); } catch (e) {} return; }
  if (conn && conn.saveData) { try { video.removeAttribute('autoplay'); video.pause(); } catch (e) {} return; }
  const play = () => { const p = video.play && video.play(); if (p && p.catch) p.catch(() => {}); };
  video.setAttribute('playsinline', '');
  play();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { try { video.pause(); } catch (e) {} } else { play(); }
  });
})();
