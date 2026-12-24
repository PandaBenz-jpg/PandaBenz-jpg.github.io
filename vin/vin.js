'use strict';
/* 판다벤츠 차대번호(VIN) 조회 — 브라우저에서만 해독하고 서버에 저장하지 않습니다. */
(function () {
  /* 1~3자리 WMI (제조사·차량 구분) */
  const WMI = {
    WDB: ['메르세데스-벤츠', '승용차 (독일 · 구형/클래식)'],
    WDD: ['메르세데스-벤츠', '승용차 (독일)'],
    WDC: ['메르세데스-벤츠', 'SUV · MPV (독일)'],
    WDF: ['메르세데스-벤츠', '밴 (스페인 · 비토·비아노 계열)'],
    W1K: ['메르세데스-벤츠 AG', '승용차 (독일)'],
    W1N: ['메르세데스-벤츠 AG', 'SUV · MPV (독일)'],
    W1V: ['메르세데스-벤츠', '밴 · MPV (V-클래스·비토 계열)'],
    W1Y: ['메르세데스-벤츠', '밴 · 트럭 (Sprinter 계열)'],
    WD3: ['메르세데스-벤츠', '밴 · 트럭 (Sprinter)'],
    WD4: ['메르세데스-벤츠', '밴 · MPV (Sprinter)'],
    WDZ: ['메르세데스-벤츠 USA', '밴 · 버스 (Sprinter)'],
    '4JG': ['메르세데스-벤츠 US 인터내셔널', 'SUV (미국 앨라배마주 밴스 생산)'],
    '55S': ['메르세데스-벤츠', '승용차 (미국 생산)'],
    VSA: ['메르세데스-벤츠', '밴 · MPV (스페인 · 구형 비토·비아노)'],
    LE4: ['베이징 벤츠 (BBAC)', '중국 생산 차량 (E-클래스 롱휠베이스·GLC 등)']
  };

  /* 4~6자리 기존 3자리 숫자 모델 코드 → [계열명, 섀시 코드, 생산 연도] */
  const SERIES = {
    '117': ['CLA', 'C117', '2013~2019'],
    '118': ['CLA', 'C118', '2019~'],
    '156': ['GLA', 'X156', '2013~2019'],
    '164': ['ML-클래스', 'W164', '2005~2011'],
    '166': ['GLE · GLS', 'W166/X166', '2011~2019'],
    '167': ['GLE · GLS', 'V167/X167', '2019~'],
    '176': ['A-클래스', 'W176', '2012~2018'],
    '177': ['A-클래스', 'W177', '2018~'],
    '190': ['AMG GT', 'C190', '2014~2022'],
    '192': ['AMG GT 쿠페', 'C192', '2023~'],
    '204': ['C-클래스', 'W204', '2007~2014'],
    '205': ['C-클래스', 'W205', '2014~2021'],
    '206': ['C-클래스', 'W206', '2021~'],
    '210': ['E-클래스', 'W210', '1995~2003'],
    '211': ['E-클래스', 'W211', '2002~2009'],
    '212': ['E-클래스', 'W212', '2009~2016'],
    '213': ['E-클래스', 'W213', '2016~2023'],
    '214': ['E-클래스', 'W214', '2023~'],
    '221': ['S-클래스', 'W221', '2005~2013'],
    '222': ['S-클래스', 'W222', '2013~2020'],
    '223': ['S-클래스', 'W223', '2020~'],
    '231': ['SL-클래스', 'R231', '2012~2020'],
    '232': ['SL-클래스', 'R232', '2021~'],
    '236': ['CLE', 'C236/A236', '2023~'],
    '238': ['E-클래스 쿠페 · 카브리올레', 'C238/A238', '2017~2023'],
    '243': ['EQA · EQB', 'H243/X243', '2021~'],
    '246': ['B-클래스', 'W246', '2011~2019'],
    '247': ['GLA · GLB', 'H247/X247', '2019~'],
    '251': ['R-클래스', 'W251', '2006~2017'],
    '253': ['GLC', 'X253', '2015~2022'],
    '254': ['GLC', 'X254', '2022~'],
    '257': ['CLS', 'C257', '2017~2023'],
    '290': ['AMG GT 4도어', 'X290', '2018~'],
    '293': ['EQC', 'N293', '2019~'],
    '294': ['EQE SUV', 'X294', '2022~'],
    '295': ['EQE 세단', 'V295', '2022~'],
    '296': ['EQS SUV', 'X296', '2022~'],
    '297': ['EQS 세단', 'V297', '2021~'],
    '447': ['V-클래스 · 비토', 'W447', '2014~'],
    '463': ['G-클래스', 'W463', '1990~'],
    '465': ['G-클래스 신형 · G 580', 'W465', '2024~']
  };

  /* 4~5자리 신형 2자리 모델 코드 (영문 또는 숫자+영문 · 예: LF, 6G, 5J, 4N, 4M) → [계열명, 섀시 코드, 생산 연도] */
  const LETTER_SERIES = {
    LF: ['E-클래스', 'W214', '2023~'],
    ZF: ['E-클래스', 'W213', '2016~2023'],
    HF: ['E-클래스', 'W212', '2009~2016'],
    AF: ['C-클래스', 'W206', '2021~'],
    WF: ['C-클래스', 'W205', '2014~2021'],
    GF: ['C-클래스', 'W204', '2007~2014'],
    '6G': ['S-클래스', 'W223', '2020~'],
    '5J': ['CLA', 'C118', '2019~'],
    MJ: ['CLE 쿠페', 'C236', '2023~'],
    MK: ['CLE 카브리올레', 'A236', '2023~'],
    VK: ['SL-클래스', 'R232', '2021~'],
    '4N': ['GLA', 'H247', '2019~'],
    '4M': ['GLB', 'X247', '2019~'],
    KM: ['GLC', 'X254', '2022~'],
    KJ: ['GLC 쿠페', 'C254', '2023~'],
    FB: ['GLE', 'V167', '2019~'],
    FD: ['GLE 쿠페', 'C167', '2019~'],
    FF: ['GLS', 'X167', '2019~'],
    GM: ['EQE SUV', 'X294', '2022~'],
    DM: ['EQS SUV', 'X296', '2022~']
  };

  /* 10번째 자리 연식 코드 (최신 형식) */
  const YEAR_LETTER = {
    A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017,
    J: 2018, K: 2019, L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025,
    T: 2026, V: 2027, W: 2028, X: 2029, Y: 2030
  };

  /* 11번째 자리 생산 공장 (유럽·기타 공장) */
  const PLANT = {
    A: '독일 진델핑겐 (Sindelfingen)',
    B: '독일 진델핑겐 (Sindelfingen)',
    C: '독일 진델핑겐 (Sindelfingen)',
    D: '독일 진델핑겐 (Sindelfingen)',
    E: '브라질 주이스지포라 (Juiz de Fora) 또는 독일 진델핑겐(구형)',
    F: '독일 브레멘 (Bremen)',
    G: '독일 브레멘 (Bremen)',
    H: '독일 브레멘 (Bremen)',
    J: '독일 라슈타트 (Rastatt)',
    K: '독일 라슈타트 (Rastatt)',
    N: '헝가리 케치케메트 (Kecskemét)',
    R: '남아프리카공화국 이스트런던 (East London)',
    V: '핀란드 우시카우푼키 (Uusikaupunki)',
    W: '멕시코 아과스칼리엔테스 (Aguascalientes)',
    X: '오스트리아 그라츠 (Graz)',
    P: '독일 뒤셀도르프 (Düsseldorf · 밴)',
    '5': '독일 뒤셀도르프 (Düsseldorf · 밴)',
    '9': '독일 루트비히스펠데 (Ludwigsfelde · 밴)',
    T: '미국 사우스캐롤라이나 찰스턴 (Charleston · 밴)'
  };
  /* 미국 앨라배마(밴스/터스컬루사) 생산 SUV — WMI 4JG·55S */
  const US_PLANT = {
    A: '미국 앨라배마주 밴스 (Vance, Tuscaloosa)',
    B: '미국 앨라배마주 밴스 (Vance, Tuscaloosa)',
    U: '미국 앨라배마주 밴스 (Vance, Tuscaloosa)',
    M: '미국 앨라배마주 밴스 (Vance, Tuscaloosa)'
  };

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cleanVin = v => String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 17);

  const input = $('vinInput');
  const form = $('vinForm');
  const resultBox = $('vinResult');
  const statusEl = $('vinStatus');
  let currentVin = '';
  let lookupToken = 0;

  function setStatus(msg, kind) {
    if (!statusEl) return;
    statusEl.textContent = msg || '';
    statusEl.className = 'vin-status' + (kind ? ' ' + kind : '');
  }

  let toastTimer = null;
  function toast(msg, ok) {
    let el = $('vinToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'vinToast';
      el.className = 'vin-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = 'vin-toast show' + (ok === false ? ' fail' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'vin-toast'; }, 2400);
  }

  function decodeVin(vin) {
    const wmiCode = vin.slice(0, 3);
    const wmi = WMI[wmiCode] || null;
    const vds = vin.slice(3, 9);
    const isUS = wmiCode === '4JG' || wmiCode === '55S';

    /* 1) 등록된 신형 2자리 코드(영문·숫자 포함: LF, 6G, 5J, 4N, 4M …)를 먼저 대조 */
    const key2 = vin.slice(3, 5);
    /* 2) 다음으로 기존 3자리 숫자 모델 코드를 대조 */
    const key3 = vin.slice(3, 6);

    let seriesName = '', seriesCode = '', seriesYears = '', variant = '', known = false;
    let modelFormat = 'unknown';
    const s2 = LETTER_SERIES[key2];
    if (s2) {
      modelFormat = 'modern';
      variant = vin.slice(5, 9);
      seriesName = s2[0]; seriesCode = s2[1]; seriesYears = s2[2]; known = true;
    } else if (/^[0-9]{3}$/.test(key3) && SERIES[key3]) {
      const s3 = SERIES[key3];
      modelFormat = 'numeric';
      variant = vin.slice(6, 9);
      seriesName = s3[0]; seriesCode = s3[1]; seriesYears = s3[2]; known = true;
    } else {
      /* 둘 다 미등록 — 구형으로 단정하지 않고 차종 확인 필요로 둔다 */
      modelFormat = 'unknown';
      known = false;
      seriesName = '';
      seriesCode = /^[0-9]{3}$/.test(key3) ? key3 : key2;
      variant = vin.slice(6, 9);
    }
    const isLetterFormat = modelFormat === 'modern';

    const yearChar = vin.slice(9, 10);
    let yearValue = null;
    if (/[A-Z]/.test(yearChar) && YEAR_LETTER[yearChar]) yearValue = YEAR_LETTER[yearChar];

    const plantChar = vin.slice(10, 11);
    const plantText = (isUS && US_PLANT[plantChar]) || PLANT[plantChar] || '';
    const serial = vin.slice(11, 17);

    return { vin, wmiCode, wmi, vds, isLetterFormat, modelFormat, isUS, seriesName, seriesCode, seriesYears, variant, known, yearChar, yearValue, plantChar, plantText, serial };
  }

  function yearDescription(d) {
    if (d.yearValue) {
      return d.yearValue + '년형 (연식 코드 ' + d.yearChar + ') · 10번째 자리 기준이라 등록증의 모델연도와 1년 정도 차이 날 수 있어요.';
    }
    if (/[0-9]/.test(d.yearChar)) {
      if (d.modelFormat === 'unknown') {
        return '10번째 자리가 숫자(' + d.yearChar + ')라 연식 코드로 읽지 못했어요. 정확한 연식은 자동차등록증의 모델연도를 확인해 주세요.';
      }
      return '10번째 자리가 숫자(' + d.yearChar + ')인 기존 숫자 모델 코드 형식이에요. 이 형식에서는 보통 연식 자리가 아니라 좌핸들 등 구분 표시(보통 1)라서, 정확한 연식은 자동차등록증의 모델연도를 확인해 주세요.';
    }
    return '연식 코드로 읽을 수 없는 문자예요. 자동차등록증의 모델연도를 확인해 주세요.';
  }

  function renderResult(d) {
    const titleSuffix = d.seriesName
      ? d.seriesName
      : (d.wmi ? '차종 확인 필요 (' + esc(d.seriesCode) + ')' : '차대번호 해독 결과');
    const title = d.seriesName ? '메르세데스-벤츠 ' + d.seriesName : (d.wmi ? '메르세데스-벤츠 · ' + titleSuffix : '차대번호 해독 결과');
    const sub = d.known ? d.seriesCode + ' · ' + d.seriesYears : (d.wmi ? '차종 확인 필요 · 등록된 차종 코드와 일치하지 않음' : '벤츠 차대번호가 아닐 수 있음');

    const wmiDesc = d.wmi
      ? d.wmi[0] + ' · ' + d.wmi[1]
      : '등록되지 않은 제조사 코드예요. 벤츠 차대번호(WDB·WDD·W1K·W1N·4JG 등)가 아닐 수 있어요.';

    let modelDesc;
    if (d.known && d.modelFormat === 'modern') {
      modelDesc = d.seriesName + ' (' + d.seriesCode + ', ' + d.seriesYears + ') · 신형 2자리 코드 형식(' + d.vds.slice(0, 2) + ') · 세부 코드 ' + d.variant;
    } else if (d.known) {
      modelDesc = d.seriesName + ' (' + d.seriesCode + ', ' + d.seriesYears + ') · 기존 3자리 숫자 모델 코드 ' + d.vds.slice(0, 3) + '.' + d.variant + ' (세부 트림·사양 코드 ' + d.variant + ')';
    } else {
      modelDesc = '등록된 차종 계열 코드(' + (d.seriesCode || '없음') + ')와 일치하지 않아 차종 확인이 필요해요. 차대번호를 다시 확인하시고 NHTSA 보조 정보·최형안 부장에게 문의해 주세요.';
    }

    const plantDesc = d.plantText || '목록에 없는 공장 코드(' + esc(d.plantChar) + ')예요. NHTSA 보조 정보 또는 최형안 부장에게 확인해 주세요.';

    const badges = [];
    if (d.modelFormat === 'modern') {
      badges.push('<span class="vin-badge ice">신형 2자리 코드 형식</span>');
    } else if (d.modelFormat === 'numeric') {
      badges.push('<span class="vin-badge gold">기존 숫자 모델 코드</span>');
    } else {
      badges.push('<span class="vin-badge">차종 확인 필요</span>');
    }
    if (d.yearValue) badges.push('<span class="vin-badge red">' + d.yearValue + '년형</span>');

    const browserTitle = '메르세데스-벤츠 ' + (d.seriesName || (d.wmi ? '차종 확인 필요' : '차대번호 조회'));

    resultBox.innerHTML =
      '<div class="vin-result-head">' +
        '<div class="vin-result-title">' +
          '<span class="eyebrow vin-eyebrow">DECODE RESULT</span>' +
          '<h2 id="vinResultTitle">' + esc(title) + '</h2>' +
          '<p class="vin-result-sub">' + esc(sub) + '</p>' +
          '<p class="vin-result-vin"><span class="vin-code" aria-label="차대번호 ' + esc(d.vin) + '"><span class="seg-wmi">' + esc(d.wmiCode) + '</span><span class="seg-model">' + esc(d.vds) + '</span><span class="seg-year">' + esc(d.yearChar) + '</span><span class="seg-plant">' + esc(d.plantChar) + '</span><span class="seg-serial">' + esc(d.serial) + '</span></span></p>' +
          '<p class="vin-result-badges">' + badges.join('') + '</p>' +
        '</div>' +
        '<div class="vin-result-actions"><button type="button" class="btn primary" data-vin-copy>차대번호 복사</button></div>' +
      '</div>' +
      '<div class="vin-breakdown">' +
        '<div class="vin-part p-wmi"><span class="vin-pos">1~3</span><strong>' + esc(d.wmiCode) + '</strong><h3>제조사 · 차량 구분</h3><p>' + esc(wmiDesc) + '</p></div>' +
        '<div class="vin-part p-model"><span class="vin-pos">4~9</span><strong>' + esc(d.vds) + '</strong><h3>차종 계열 · 모델 번호</h3><p>' + esc(modelDesc) + '</p></div>' +
        '<div class="vin-part p-year"><span class="vin-pos">10</span><strong>' + esc(d.yearChar) + '</strong><h3>연식 · 구분</h3><p>' + esc(yearDescription(d)) + '</p></div>' +
        '<div class="vin-part p-plant"><span class="vin-pos">11</span><strong>' + esc(d.plantChar) + '</strong><h3>생산 공장</h3><p>' + esc(plantDesc) + '</p></div>' +
        '<div class="vin-part p-serial"><span class="vin-pos">12~17</span><strong>' + esc(d.serial) + '</strong><h3>생산 일련번호</h3><p>차량마다 고유한 6자리 생산 번호예요.</p></div>' +
      '</div>' +
      '<div class="vin-nhtsa" id="vinNhtsa" hidden></div>' +
      '<div class="vin-actions-grid">' +
        '<article class="vin-card vin-card-recall">' +
          '<span class="vin-card-tag">01 / RECALL CHECK</span>' +
          '<h3>자동차리콜센터 리콜 조회</h3>' +
          '<p>국토교통부 자동차리콜센터에서 17자리 차대번호로 <b>리콜 대상 여부와 조치 이력</b>을 확인하세요. 조회 전 차대번호를 복사해 두면 편해요.</p>' +
          '<div class="vin-card-btns"><a class="btn primary" href="https://www.car.go.kr/ri/recall/list.do" target="_blank" rel="noopener noreferrer">리콜 조회하기 ↗</a><button type="button" class="btn" data-vin-copy>차대번호 복사</button></div>' +
          '<small>리콜 대상 확인은 평일 09:00~18:00에 가장 안정적으로 동작해요. 환경부 리콜은 조치 여부 확인이 제한될 수 있습니다.</small>' +
        '</article>' +
        '<article class="vin-card vin-card-parts">' +
          '<span class="vin-card-tag">02 / GENUINE PARTS</span>' +
          '<h3>벤츠 코리아 순정부품 가격 조회</h3>' +
          '<p>메르세데스-벤츠 코리아 공식 <b>Parts Price Korea</b>에서 순정부품 권장소비자가격(부가세 별도)을 확인하세요. 정확한 부품 번호는 차대번호로 서비스센터·부장에게 확인하는 것이 좋아요.</p>' +
          '<div class="vin-card-btns"><a class="btn primary" href="https://parts-price.mercedes-benz.co.kr/" target="_blank" rel="noopener noreferrer">순정부품 가격 조회 ↗</a></div>' +
          '<small>가격은 분기별로 업데이트되며 서비스센터마다 다를 수 있습니다.</small>' +
        '</article>' +
      '</div>' +
      '<article class="vin-card vin-card-consult">' +
        '<span class="vin-card-tag">03 / CONSULTATION</span>' +
        '<h3>세부 트림·옵션·보증·리콜 조치 예약은 최형안 부장이 확인해 드립니다</h3>' +
        '<p>메르세데스-벤츠 11년 차 · HS효성 더클래스 분당 정자 전시장 · 발렛 주차 가능</p>' +
        '<div class="vin-card-btns"><a class="btn primary" id="vinKakao" href="https://open.kakao.com/o/sPaZvFyh" target="_blank" rel="noopener noreferrer">오픈카톡으로 차대번호 보내기 ↗</a><a class="btn" href="tel:01071305788">전화 010-7130-5788</a><a class="btn" href="https://m.booking.naver.com/booking/13/bizes/1471458/items/6960733" target="_blank" rel="noopener noreferrer">네이버 예약 ↗</a></div>' +
        '<small>‘오픈카톡으로 차대번호 보내기’를 누르면 차대번호가 먼저 복사되고 오픈카톡 창이 열려요. 복사한 번호를 대화창에 붙여넣어 주세요.</small>' +
      '</article>';

    resultBox.hidden = false;

    const kakao = $('vinKakao');
    if (kakao) {
      kakao.addEventListener('click', () => { copyText(d.vin).then(ok => { if (ok) toast('차대번호가 복사되었어요. 오픈카톡에 붙여넣어 주세요.'); }); });
    }

    loadNhtsa(d, lookupToken);
    document.title = '벤츠 차대번호 조회 결과 · ' + browserTitle + ' | 판다벤츠 최형안 부장';
  }

  function loadNhtsa(d, token) {
    const box = $('vinNhtsa');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = '<h3 class="vin-nhtsa-title">NHTSA 공개 데이터 보조 확인</h3><p class="vin-nhtsa-note">미국 NHTSA vPIC API에서 차종·바디·배기량 등 추가 정보를 불러오는 중…</p>';

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/' + encodeURIComponent(d.vin) + '?format=json', { signal: ctrl.signal })
      .then(res => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(data => {
        clearTimeout(timer);
        if (token !== lookupToken) return;
        const r = data && data.Results && data.Results[0];
        if (!r) throw new Error('empty');
        const items = [];
        const add = (k, v) => {
          v = String(v == null ? '' : v).trim();
          if (!v || /^(Not Applicable|Not Available|Unknown|0|0\.0|0\.0L)$/i.test(v)) return;
          items.push([k, v]);
        };
        add('제조사', r.Manufacturer || r.Make);
        add('차종', r.Model);
        if (d.yearValue) add('모델연도(NHTSA)', r.ModelYear);
        add('차체', r.BodyClass);
        if (r.DisplacementL) {
          const n = parseFloat(r.DisplacementL);
          add('배기량', isNaN(n) ? r.DisplacementL : (n >= 10 ? String(Math.round(n)) : n.toFixed(1)) + 'L');
        }
        add('연료', r.FuelTypePrimary);
        const plant = [r.PlantCity, r.PlantCountry].filter(Boolean).join(', ');
        add('생산지', plant);
        add('차량 유형', r.VehicleType);
        if (!items.length) {
          box.innerHTML = '<h3 class="vin-nhtsa-title">NHTSA 공개 데이터 보조 확인</h3><p class="vin-nhtsa-note">NHTSA에서 추가로 확인된 정보가 없어요. 위 해독 결과만으로 확인할 수 있습니다.</p>';
          return;
        }
        box.innerHTML = '<h3 class="vin-nhtsa-title">NHTSA 공개 데이터 보조 확인 <small>vpic.nhtsa.dot.gov</small></h3>' +
          '<ul class="vin-nhtsa-list">' + items.map(it => '<li><span class="k">' + esc(it[0]) + '</span><span class="v">' + esc(it[1]) + '</span></li>').join('') + '</ul>' +
          '<p class="vin-nhtsa-note">미국 NHTSA vPIC 공공 데이터 기준이라 국내 출시 사양과 다를 수 있어요. 정확한 트림·옵션은 최형안 부장에게 확인해 주세요.</p>';
      })
      .catch(() => {
        clearTimeout(timer);
        if (token !== lookupToken) return;
        box.innerHTML = '<h3 class="vin-nhtsa-title">NHTSA 공개 데이터 보조 확인</h3><p class="vin-nhtsa-note">보조 API가 응답하지 않았어요. 위 해독 결과만으로 확인할 수 있습니다.</p>';
      });
  }

  function runLookup(options) {
    const opts = options || {};
    const vin = cleanVin(input.value);
    input.value = vin;

    if (!vin) {
      setStatus('차대번호 17자리를 입력해 주세요.', 'error');
      if (!opts.silent) input.focus();
      return;
    }
    if (/[IOQ]/.test(vin)) {
      setStatus('차대번호에는 I, O, Q 문자가 쓰이지 않아요. 0·1과 헷갈리지 않게 다시 확인해 주세요.', 'error');
      return;
    }
    if (vin.length !== 17) {
      setStatus('차대번호는 17자리인데 지금 ' + vin.length + '자리예요. 앞뒤 번호를 한 번 더 확인해 주세요.', 'error');
      return;
    }

    lookupToken += 1;
    currentVin = vin;
    const d = decodeVin(vin);
    if (!d.wmi) {
      setStatus('벤츠 차대번호 시작 코드(WDB·WDD·WDC·W1K·W1N·4JG 등)와 달라요. 해독 결과를 참고용으로 보여 드릴게요.', 'warn');
    } else if (!d.known) {
      setStatus('차대번호를 해독했지만 차종 계열 코드가 목록에 없어 차종 확인이 필요해요. NHTSA 보조 정보를 함께 확인해 주세요.', 'warn');
    } else {
      setStatus('차대번호 ' + vin + '를 해독했어요.', 'ok');
    }

    renderResult(d);

    try { history.replaceState(null, '', './?vin=' + encodeURIComponent(vin)); } catch (e) { /* ignore */ }
    if (!opts.noScroll) {
      resultBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function copyText(text) {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (e) { ok = false; }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
    }
    return ok;
  }

  document.addEventListener('click', function (e) {
    const btn = e.target.closest ? e.target.closest('[data-vin-copy]') : null;
    if (btn) {
      e.preventDefault();
      if (!currentVin) { toast('먼저 차대번호를 조회해 주세요.', false); return; }
      const orig = btn.dataset.label || btn.textContent;
      btn.dataset.label = orig;
      copyText(currentVin).then(ok => {
        if (ok) {
          btn.textContent = '복사됨 ✓';
          clearTimeout(btn._copyTimer);
          btn._copyTimer = setTimeout(() => { btn.textContent = orig; }, 1800);
          toast('차대번호 ' + currentVin + '가 복사되었어요.');
        } else {
          toast('복사가 되지 않았어요. 차대번호를 길게 눌러 직접 복사해 주세요.', false);
        }
      });
      return;
    }
    const chip = e.target.closest ? e.target.closest('.vin-ex-chip') : null;
    if (chip) {
      e.preventDefault();
      input.value = cleanVin(chip.dataset.vin);
      runLookup();
    }
  });

  if (input) {
    input.addEventListener('input', function () {
      const cleaned = cleanVin(input.value);
      if (input.value !== cleaned) input.value = cleaned;
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { /* form submit handles it */ }
    });
  }
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      runLookup();
    });
  }

  /* URL ?vin= 파라미터 자동 조회 */
  try {
    const q = new URLSearchParams(location.search).get('vin');
    if (q) {
      input.value = cleanVin(q);
      if (input.value.length === 17) runLookup({ noScroll: true, silent: true });
      else setStatus('주소에 있는 차대번호가 17자리가 아니에요. 번호를 확인해 주세요.', 'error');
    }
  } catch (e) { /* ignore */ }
})();
