'use strict';
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('ko-KR') + '원';
const pct = n => n.toLocaleString('ko-KR', {maximumFractionDigits:2}) + '%';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).normalize('NFKC').toLowerCase().trim();
const compact = s => norm(s).replace(/\s+/g,'');
const familyOf = car => /\b(GLE|GLS)(?=\s|\d|$)/i.exec(car.name)?.[1].toUpperCase();
let cars = [], limit = 12, family = '', rates = [], rateMode = 'unset', rateInfo = '';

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
  const list = cars.filter(c =>
    matches(c.name, query) && (!year || c.year === year) &&
    (!type || c.spec[0].includes(type)) &&
    (!family || (family === 'both' ? Boolean(familyOf(c)) : familyOf(c) === family)));
  const showAll = family || /^(gle|gls)(?:\s*\d.*)?$/i.test(query.trim());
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
function currentRate() {
  const car = selectedCar(), down = number('down',100), discount = number('discount',100);
  const months = Number($('months').value), today = new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Seoul'});
  if (!car || down === null || discount === null) return undefined;
  const eligible = rates.filter(r => r &&
    r.program === $('pay').value && r.customer === ($('pay').value === 'mbm-jc' ? $('jcCustomer').value : 'standard') &&
    String(r.year) === car.year && compact(r.model) === compact(car.name) &&
    r.months === months && Number.isFinite(r.annualRate) && r.annualRate >= 0 && r.annualRate <= 100 &&
    typeof r.label === 'string' && r.label.trim() &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.startDate || '') && /^\d{4}-\d{2}-\d{2}$/.test(r.endDate || '') &&
    r.startDate <= today && today <= r.endDate &&
    Number.isFinite(r.minDownPct) && Number.isFinite(r.maxDownPct) && down >= r.minDownPct && down <= r.maxDownPct &&
    Number.isFinite(r.minDiscountPct) && Number.isFinite(r.maxDiscountPct) && discount >= r.minDiscountPct && discount <= r.maxDiscountPct);
  return eligible.length === 1 ? eligible[0] : undefined;
}
function syncRate(resetManual = false) {
  if (rateMode === 'manual' && !resetManual) return;
  const hit = currentRate();
  $('rate').value = hit ? String(hit.annualRate) : '';
  rateMode = hit ? 'published' : 'unset';
  rateInfo = hit ? hit.label : '';
}
function calc() {
  const car = selectedCar();
  const loan = $('pay').value !== 'cash';
  $('jcCustomerField').hidden = $('pay').value !== 'mbm-jc';
  $('jcCustomerField').style.display = $('jcCustomerField').hidden ? 'none' : '';
  $('loanFields').hidden = !loan;
  if (!car) return;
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
    $('rateHint').textContent = rateMode === 'published' ? rateInfo + ' 조건을 반영했습니다.' :
      rateMode === 'manual' ? '직접 입력한 금리로 계산합니다.' :
      ($('pay').value === 'mbm-jc' ? '현재 조건에 자동 적용할 공개 저금리가 없습니다. 확인한 연 금리를 입력해 주세요.' : '자동 적용할 공개 금리가 없습니다. 연 금리를 직접 입력해 주세요.');
    if (rate === null || downPct === null || !Number.isInteger(months) || months <= 0) {
      details += '<p>적용 연 금리: ' + (rate === null ? '미입력 또는 확인 필요' : pct(rate)) + '<br>유효한 금리와 선수금을 입력하면 예상 월 납입금이 표시됩니다.</p>';
    } else {
      const down = net*downPct/100, principal = net-down, r = rate/1200;
      const m = r ? principal*r/-Math.expm1(-months*Math.log1p(r)) : principal/months;
      const label = rateMode === 'published' ? esc(rateInfo) : '직접 입력';
      details += `<p><b>적용 연 금리 ${pct(rate)}</b> (${label})<br>할부 기간 ${months}개월<br>선수금 ${fmt(down)}<br>할부 원금 ${fmt(principal)}<br>예상 월 납입금 ${fmt(m)}<br>총 예상 이자 ${fmt(Math.max(0,m*months-principal))}</p>`;
    }
  }
  $('details').innerHTML = details;
}
function selectFamily(button) {
  family = button.dataset.family;
  for (const b of $('familyFilters').querySelectorAll('button')) {
    b.classList.toggle('primary', b === button);
    b.setAttribute('aria-pressed', String(b === button));
  }
}
function loadJSON(path) { return fetch(path, {cache:'no-cache'}).then(r => { if (!r.ok) throw Error(path); return r.json(); }); }
function init(data) {
  if (!Array.isArray(data)) throw Error('vehicles');
  cars = data;
  $('car').innerHTML = cars.map((c,i) => `<option value="${i}">${esc(c.year)} ${esc(c.name)}</option>`).join('');
  render();
  syncRate();
  calc();
}
$('familyFilters').onclick = e => {
  const button = e.target.closest('button[data-family]');
  if (!button) return;
  selectFamily(button);
  $('search').value = $('year').value = $('type').value = '';
  limit = 12;
  render();
};
['search','year','type'].forEach(id => $(id).addEventListener('input', () => {
  if (id === 'search' && family) selectFamily($('familyFilters').querySelector('button[data-family=""]'));
  limit = 12;
  render();
}));
$('more').onclick = () => { limit += 12; render(); };
$('modelsList').onclick = e => {
  const b = e.target.closest('button[data-car]');
  if (!b) return;
  $('car').value = b.dataset.car;
  syncRate(true);
  calc();
  location.hash = 'estimate';
};
$('rate').addEventListener('input', () => { rateMode = $('rate').value === '' ? 'unset' : 'manual'; rateInfo = ''; calc(); });
['car','pay','discount','down','months','jcCustomer'].forEach(id => $(id).addEventListener('input', () => {
  syncRate(id === 'car' || id === 'pay' || id === 'jcCustomer');
  calc();
}));
$('print').onclick = () => window.print();
loadJSON('vehicles.json').then(init).catch(() => { $('count').textContent = '차량 데이터를 불러오지 못했습니다. GitHub Pages에서 열어 주세요.'; });
loadJSON('finance.json').then(f => {
  rates = f?.status === 'public' && Array.isArray(f.rates) ? f.rates : [];
  syncRate();
  calc();
}).catch(() => {});
loadJSON('promotion.json').then(p => {
  if (p.month) $('promoTitle').textContent = p.month + ' 구매 혜택';
  if (p.message) $('promoText').textContent = p.message;
}).catch(() => {});
