/* 도토리 대시보드 — rendering & interaction */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

  var KEYS = {
    done: 'dotori.dash.done.v1',
    collapsed: 'dotori.dash.collapsed.v1',
    notes: 'dotori.dash.notes.v1',
    filter: 'dotori.dash.filter.v1',
    banner: 'dotori.dash.banner.v1'
  };
  function load(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (e) { return fallback; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }

  var TAG = { care: '돌봄', lesson: '수업', fitness: '운동', admin: '집안일', social: '모임' };
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  var DATA = {};
  var done = load(KEYS.done, {});
  var collapsed = load(KEYS.collapsed, {});
  var memos = load(KEYS.notes, []);
  var activeFilter = load(KEYS.filter, 'all');

  /* ---------------- dates ---------------- */
  function dayStart(d) { var x = new Date(d.getTime()); x.setHours(0, 0, 0, 0); return x; }
  function parseEvent(ev) {
    var s = new Date(ev.date + 'T' + ev.start + ':00');
    var e = ev.end ? new Date(ev.date + 'T' + ev.end + ':00') : new Date(s.getTime() + 60 * 60000);
    return { ev: ev, s: s, e: e, day: dayStart(s) };
  }
  function hhmm(d) {
    return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
  }
  function dayDiff(a, b) { return Math.round((dayStart(a) - dayStart(b)) / 86400000); }
  function dateLabel(d) { return (d.getMonth() + 1) + '/' + d.getDate(); }

  /* ---------------- icons ---------------- */
  function wxIcon(kind, cls) {
    var body = '';
    if (kind === 'sun') {
      body = '<circle cx="32" cy="32" r="12" fill="#F2B441"/>' +
        '<g stroke="#E8A62E" stroke-width="3.2" stroke-linecap="round">' +
        '<line x1="32" y1="8" x2="32" y2="14"/><line x1="32" y1="50" x2="32" y2="56"/>' +
        '<line x1="8" y1="32" x2="14" y2="32"/><line x1="50" y1="32" x2="56" y2="32"/>' +
        '<line x1="15" y1="15" x2="19" y2="19"/><line x1="45" y1="45" x2="49" y2="49"/>' +
        '<line x1="49" y1="15" x2="45" y2="19"/><line x1="19" y1="45" x2="15" y2="49"/></g>';
    } else if (kind === 'cloud') {
      body = '<path d="M18 44a9 9 0 0 1 .6-18 12.5 12.5 0 0 1 23.6-2.4A9.6 9.6 0 0 1 46 44z" fill="#C7D2CB"/>' +
        '<path d="M22 38a6 6 0 0 1 1-11.9A9 9 0 0 1 40 24a6.6 6.6 0 0 1 2 14z" fill="#E8EEE8"/>';
    } else if (kind === 'rain') {
      body = '<path d="M17 38a8.4 8.4 0 0 1 .6-16.8A11.6 11.6 0 0 1 39 19a9 9 0 0 1 4 17z" fill="#B9C7C3"/>' +
        '<g stroke="#5C8DA0" stroke-width="3" stroke-linecap="round">' +
        '<line x1="23" y1="45" x2="20" y2="53"/><line x1="32" y1="45" x2="29" y2="53"/><line x1="41" y1="45" x2="38" y2="53"/></g>';
    } else {
      body = '<circle cx="24" cy="24" r="9.5" fill="#F2B441"/>' +
        '<g stroke="#E8A62E" stroke-width="2.6" stroke-linecap="round">' +
        '<line x1="24" y1="8" x2="24" y2="12"/><line x1="24" y1="36" x2="24" y2="40"/>' +
        '<line x1="8" y1="24" x2="12" y2="24"/><line x1="36" y1="24" x2="40" y2="24"/></g>' +
        '<path d="M24 48a7.6 7.6 0 0 1 .5-15.2A10.4 10.4 0 0 1 44 31a8 8 0 0 1 3 15.3z" fill="#DDE6E0"/>';
    }
    return '<svg class="' + (cls || 'wx-icon') + '" viewBox="0 0 64 64" aria-hidden="true">' + body + '</svg>';
  }

  var BOX_SVG = '<svg viewBox="0 0 120 90" aria-hidden="true">' +
    '<ellipse cx="60" cy="80" rx="36" ry="7" fill="#E9DEC9"/>' +
    '<path d="M28 38l32-12 32 12-32 12z" fill="#D9B383"/>' +
    '<path d="M28 38v30l32 12V50z" fill="#C79C67"/>' +
    '<path d="M92 38v30L60 80V50z" fill="#AF8250"/>' +
    '<path d="M54 32l12-4 12 4-12 4z" fill="#F1E3C8"/>' +
    '<path d="M64 34v8l4 1V35z" fill="#F1E3C8"/>' +
    '<rect x="38" y="50" width="16" height="11" rx="2" fill="#FBF5E8" transform="skewY(20)"/>' +
    '<circle cx="60" cy="58" r="0" fill="none"/>' +
    '</svg>';

  /* ---------------- render: header & stats ---------------- */
  function renderHeader() {
    var now = new Date();
    var dateline = $('#dateline');
    if (dateline) {
      try {
        dateline.textContent = new Intl.DateTimeFormat('ko-KR', {
          year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'
        }).format(now);
      } catch (e) { dateline.textContent = dateLabel(now); }
    }
    var g = $('#greeting');
    if (g) g.textContent = DATA.greeting || '오늘 챙길 것을 모아 두었어요.';
    var fu = $('#footUpdated');
    if (fu) fu.textContent = DATA.generated_label || '—';
    var fs = $('#footSource');
    if (fs && DATA.source_note) fs.textContent = DATA.source_note;

    var events = (DATA.schedule || []).map(parseEvent);
    var today = dayStart(now);
    var todayEvents = events.filter(function (x) { return x.day.getTime() === today.getTime(); });
    var weekEvents = events.filter(function (x) {
      var diff = dayDiff(x.day, today);
      return diff >= 0 && diff < 7;
    });
    var parcels = (DATA.parcels && DATA.parcels.active) || 0;
    var pending = 0;
    if (DATA.jobs && DATA.jobs.airline && DATA.jobs.airline.status === 'pending') pending++;

    var stats = [
      { n: todayEvents.length, label: '오늘 일정', href: '#schedule' },
      { n: weekEvents.length, label: '이번 주 일정', href: '#schedule' },
      { n: parcels, label: '배송 중', href: '#parcels' },
      { n: pending, label: '연결 대기', href: '#jobs' }
    ];
    // room tooltips follow the live numbers
    var tipData = {
      schedule: '오늘 ' + todayEvents.length + '개 · 이번 주 ' + weekEvents.length + '개',
      parcels: '배송 중 ' + parcels + '건 · 송장 등록하면 자동 갱신',
      weather: (DATA.weather && DATA.weather.now ? DATA.weather.now.temp + '°C · ' + DATA.weather.now.condition : '오늘 날씨'),
      jobs: '등록된 공고 ' + ((DATA.jobs && DATA.jobs.postings) ? DATA.jobs.postings.length : 0) + ' · ' + (pending ? '연결 대기 1' : '연결 완료')
    };
    $$('.hotspot').forEach(function (g) {
      var t = g.getAttribute('data-target');
      if (tipData[t]) g.setAttribute('data-body', tipData[t]);
    });

    var box = $('#stats');
    if (box) {
      box.innerHTML = stats.map(function (s) {
        return '<a class="stat' + (s.n === 0 ? ' is-empty' : '') + '" href="' + s.href + '">' +
          '<b>' + s.n + '</b><span>' + esc(s.label) + '</span></a>';
      }).join('');
    }
  }

  /* ---------------- render: schedule ---------------- */
  function overlapsOf(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      for (var j = i + 1; j < list.length; j++) {
        var s = new Date(Math.max(list[i].s, list[j].s));
        var e = new Date(Math.min(list[i].e, list[j].e));
        if (s < e) out.push({ s: s, e: e, a: list[i], b: list[j] });
      }
    }
    return out;
  }

  function clashNote(list) {
    var pairs = overlapsOf(list);
    if (!pairs.length) return '';
    var ids = {};
    pairs.forEach(function (p) { ids[p.a.ev.id] = p.a; ids[p.b.ev.id] = p.b; });
    var group = Object.keys(ids).map(function (k) { return ids[k]; });
    var start = new Date(Math.max.apply(null, group.map(function (x) { return x.s.getTime(); })));
    var end = new Date(Math.min.apply(null, group.map(function (x) { return x.e.getTime(); })));
    var names = group.map(function (x) { return '‘' + x.ev.title + '’'; }).join('·');
    var when = start < end ? hhmm(start) + '~' + hhmm(end) : hhmm(pairs[0].s) + '~' + hhmm(pairs[0].e);
    return '<div class="clash"><span aria-hidden="true">⏰</span><span><b>' + esc(when) + '</b>에 ' +
      esc(names) + ' 일정이 겹쳐 있어요. 겹치는 시간이 있는지만 한 번 확인해 주세요.</span></div>';
  }

  function renderSchedule() {
    var now = new Date();
    var today = dayStart(now);
    var all = (DATA.schedule || []).map(parseEvent).sort(function (a, b) { return a.s - b.s; });
    var upcoming = all.filter(function (x) { return x.day >= today; });

    var sub = $('#scheduleSub');
    if (sub) sub.textContent = DATA.schedule_note || '안드로이드 캘린더 기준';
    var chip = $('#scheduleCount');
    if (chip) chip.textContent = upcoming.length + '개';

    var body = $('#scheduleBody');
    if (!body) return;

    if (!upcoming.length) {
      body.innerHTML = '<div class="empty"><p>다가오는 일정이 없어요</p>' +
        '<p class="muted">캘린더에 일정이 생기면 아침 브리핑에서 여기에 채워집니다.</p></div>';
      return;
    }

    var groups = [];
    var map = {};
    upcoming.forEach(function (x) {
      var key = x.day.getTime();
      if (!map[key]) { map[key] = { day: x.day, items: [] }; groups.push(map[key]); }
      map[key].items.push(x);
    });

    var html = groups.map(function (g) {
      var diff = dayDiff(g.day, today);
      var badge = '';
      if (diff === 0) badge = '<span class="badge badge-today">오늘</span>';
      else if (diff === 1) badge = '<span class="badge badge-next">내일</span>';
      else if (diff === 2) badge = '<span class="badge badge-next">모레</span>';

      var rows = g.items.map(function (x) {
        var isToday = diff === 0;
        var pill = '';
        if (isToday) {
          if (now >= x.s && now < x.e) pill = '<span class="now-pill">진행 중</span>';
          else if (now >= x.e) pill = '<span class="now-pill past">지남</span>';
          else if (x.s - now <= 2 * 3600000) pill = '<span class="now-pill soon">곧</span>';
        }
        var timeHtml = '<span class="ev-time">' + esc(x.ev.start) +
          (x.ev.end ? '<small>–' + esc(x.ev.end) + '</small>' : '') + '</span>';
        var isDone = !!done[x.ev.id];
        return '<li class="event' + (isDone ? ' is-done' : '') + '">' +
          '<button class="check" type="button" role="checkbox" aria-checked="' + (isDone ? 'true' : 'false') +
          '" data-id="' + esc(x.ev.id) + '" aria-label="' + esc(x.ev.title + ' 완료 표시') + '"></button>' +
          timeHtml +
          '<div class="ev-main"><p class="ev-title">' + esc(x.ev.title) + pill + '</p>' +
          (x.ev.note ? '<p class="ev-note">' + esc(x.ev.note) + '</p>' : '') + '</div>' +
          '<span class="tag tag-' + esc(x.ev.category || 'admin') + '">' + esc(TAG[x.ev.category] || '일정') + '</span>' +
          '</li>';
      }).join('');

      return '<section class="day">' +
        '<div class="day-head"><span class="day-date">' + dateLabel(g.day) + '</span>' +
        '<span class="day-name">' + WD[g.day.getDay()] + '요일</span>' + badge + '</div>' +
        '<ul class="events">' + rows + '</ul>' + clashNote(g.items) + '</section>';
    }).join('');

    body.innerHTML = html;
  }

  /* ---------------- render: places ---------------- */
  function venueHtml(v, kind) {
    return '<div class="venue ' + kind + '">' +
      '<div class="venue-top"><span class="venue-emoji" aria-hidden="true">' + esc(v.emoji || '📍') + '</span>' +
      '<div><h3>' + esc(v.name) + '</h3><p class="kind">' + esc(v.kind) + '</p></div></div>' +
      '<dl><div><dt>주소</dt><dd>' + esc(v.address) + '</dd></div>' +
      '<div><dt>결제수단</dt><dd><span class="pay-chip">' + esc(v.payment) + '</span></dd>' +
      (v.pay_note ? '<dd style="font-weight:500;font-size:11.5px;color:#75827A;margin-top:3px">' + esc(v.pay_note) + '</dd>' : '') +
      '</div></dl>' +
      '<div class="venue-actions"><button class="btn btn-small" type="button" data-copy="' + esc(v.address) +
      '" data-copy-label="' + esc(v.name + ' 주소') + '">주소 복사</button></div>' +
      '</div>';
  }

  function renderPlaces() {
    var body = $('#placesBody');
    if (!body) return;
    var p = DATA.places || {};
    var html = '<div class="venue-grid">' + venueHtml(p.half_coffee || {}, 'coffee') + venueHtml(p.home || {}, 'home') + '</div>';
    var accounts = p.accounts || [];
    if (accounts.length) {
      html += accounts.map(function (a) {
        return '<div class="link-row"><span class="status-dot"></span><span>' + esc(a.name) + ' 연결됨 · ' +
          esc(a.host) + ' 주문과 송장을 함께 봐요</span></div>';
      }).join('');
    }
    body.innerHTML = html;
  }

  /* ---------------- render: parcels ---------------- */
  function renderParcels() {
    var body = $('#parcelsBody');
    if (!body) return;
    var p = DATA.parcels || { active: 0, items: [] };
    var chip = $('#parcelChip');
    if (chip) chip.textContent = (p.active || 0) + '건';

    var html = '';
    if (!p.items || !p.items.length) {
      html += '<div class="empty">' + BOX_SVG +
        '<p>지금 배송 중인 택배가 없어요</p>' +
        '<p class="muted">' + esc(p.note || '쿠팡 주문이나 송장이 등록되면 자동으로 채워집니다.') + '</p></div>';
    } else {
      html += '<ul class="memo-list">' + p.items.map(function (it) {
        return '<li class="memo"><p><b>' + esc(it.title) + '</b><br><span class="ev-note">' +
          esc(it.carrier || '') + ' · ' + esc(it.tracking || '') + '</span></p></li>';
      }).join('') + '</ul>';
    }
    html += '<div class="link-row"><span class="status-dot"></span><span>쿠팡 연결됨 · 주문 내역과 송장을 함께 확인해요</span></div>';
    body.innerHTML = html;
  }

  /* ---------------- render: jobs ---------------- */
  function renderJobs() {
    var body = $('#jobsBody');
    if (!body) return;
    var j = DATA.jobs || {};
    var html = '';
    if (j.airline) {
      var pending = j.airline.status === 'pending';
      html += '<div class="job-row"><div class="job-ic" aria-hidden="true">✈️</div>' +
        '<div class="job-main"><p>' + esc(j.airline.label) + '</p><small>' + esc(j.airline.detail) +
        ' · 연결하면 예약·마일리지·채용 공고를 함께 봐요</small></div>' +
        (pending ? '<span class="count-chip warn">대기</span>' : '<span class="count-chip">연결됨</span>') +
        '</div>';
      if (pending) {
        html += '<p class="job-note">채팅에서 “대한항공 연결해 줘”라고 말씀하시면 로그인부터 이어서 도와드려요.</p>';
      }
    }
    var posts = j.postings || [];
    if (!posts.length) {
      html += '<div class="empty small"><p>아직 등록된 공고가 없어요</p>' +
        '<p class="muted">관심 키워드를 알려주시면 매일 아침 새 공고를 모아 여기에 채워 둘게요.</p></div>';
    } else {
      html += '<ul class="memo-list">' + posts.map(function (p) {
        return '<li class="memo"><p><b>' + esc(p.title) + '</b><br><span class="ev-note">' +
          esc(p.company || '') + (p.url ? ' · <a href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">공고 열기</a>' : '') +
          '</span></p></li>';
      }).join('') + '</ul>';
    }
    var chip = $('#jobChip');
    if (chip) {
      var n = posts.length + (j.airline && j.airline.status === 'pending' ? 1 : 0);
      chip.textContent = n ? '대기 ' + n : '진행 0';
    }
    body.innerHTML = html;
  }

  /* ---------------- render: weather ---------------- */
  function airClass(grade) {
    if (grade === '좋음') return 'air-good';
    if (grade === '나쁨' || grade === '매우나쁨') return 'air-bad';
    return 'air-mid';
  }

  function renderWeather() {
    var body = $('#weatherBody');
    if (!body) return;
    var w = DATA.weather || {};
    var n = w.now || {};
    var air = w.air || {};
    var sub = $('#weatherSub');
    if (sub) sub.textContent = (w.place || '잠실') + ' 기준 · ' + (w.observed_at || '').slice(11, 16);
    var chip = $('#weatherChip');
    if (chip) chip.textContent = (n.temp != null ? n.temp + '°' : '—');

    var html = '<div class="wx-now">' + wxIcon(n.icon) +
      '<div><div class="wx-temp">' + (n.temp != null ? n.temp : '—') + '<sup>°</sup></div>' +
      '<p class="wx-cond">' + esc(n.condition || '') +
      ' <span style="font-weight:500;color:#75827A;font-size:12px">최고 ' + esc(n.high) + '° · 최저 ' + esc(n.low) + '°</span></p>' +
      '<p class="wx-sub">체감 ' + esc(n.feels) + '° · 습도 ' + esc(n.humidity) + '% · ' + esc(n.wind) + '</p></div></div>';

    html += '<div class="wx-meta">' +
      '<span>일출 ' + esc((w.sun || {}).rise || '—') + '</span>' +
      '<span>일몰 ' + esc((w.sun || {}).set || '—') + '</span>' +
      '<span>자외선 ' + esc(n.uv) + '</span>' +
      '<span>' + esc(air.station || '') + ' 측정 ' + esc(air.observed_at || '') + '</span>' +
      '</div>';

    if (air.pm10 || air.pm25) {
      html += '<div class="air">';
      if (air.pm10) {
        html += '<span class="air-chip ' + airClass(air.pm10.grade) + '">미세먼지 ' + esc(air.pm10.grade) +
          ' <small>' + esc(air.pm10.value) + 'µg/m³</small></span>';
      }
      if (air.pm25) {
        html += '<span class="air-chip ' + airClass(air.pm25.grade) + '">초미세먼지 ' + esc(air.pm25.grade) +
          ' <small>' + esc(air.pm25.value) + 'µg/m³</small></span>';
      }
      html += '</div>';
      if (air.grade_24h) {
        html += '<p class="attr" style="margin-top:6px">24시간 예측 기준 미세먼지·초미세먼지 모두 ' + esc(air.grade_24h) + ' 단계예요.</p>';
      }
    }

    if (w.hourly && w.hourly.length) {
      html += '<div class="wx-hours">' + w.hourly.map(function (h) {
        return '<div class="wx-hour"><b>' + esc(h.time.slice(0, 5)) + '</b>' + wxIcon(h.icon, '') +
          '<span>' + esc(h.temp) + '°</span></div>';
      }).join('') + '</div>';
    }

    if (w.daily && w.daily.length) {
      html += '<div class="week">' + w.daily.map(function (d) {
        return '<div class="week-row"><span class="wd">' + esc(d.label) + '</span>' +
          '<span class="cond">' + wxIcon(d.icon, '') + esc(d.condition) + '</span>' +
          '<span class="temps">' + esc(d.high) + '° <span>' + esc(d.low) + '°</span></span>' +
          '<span class="rain">' + (d.rain ? '☔ ' + esc(d.rain) + '%' : '') + '</span></div>';
      }).join('') + '</div>';
    }

    if (w.attribution) {
      html += '<p class="attr"><a href="' + esc(w.attribution_url || '#') + '" target="_blank" rel="noopener noreferrer">' +
        esc(w.attribution) + '</a>' +
        (w.air_attribution ? ' · <a href="' + esc(w.air_attribution_url || '#') + '" target="_blank" rel="noopener noreferrer">' +
          esc(w.air_attribution) + '</a>' : '') + '</p>';
    }
    body.innerHTML = html;
  }

  /* ---------------- render: interests ---------------- */
  function renderInterests() {
    var body = $('#interestsBody');
    if (!body) return;
    var items = DATA.interests || [];
    var html = '<div class="chips">' +
      ['하프커피', '카페 운영', '아이 과외', '건강 검진', '대한항공'].map(function (t) {
        return '<span class="chip">' + esc(t) + '</span>';
      }).join('') + '</div>';

    html += '<div class="memo-list" id="briefMemos">' + (items.length ? items.map(function (it) {
      return '<div class="memo"><span class="tag tag-lesson">' + esc(it.tag || '브리핑') + '</span><p>' + esc(it.text) + '</p></div>';
    }).join('') : '<div class="memo"><p class="muted">브리핑에서 정리된 관심사가 아직 없어요.</p></div>') + '</div>';

    html += '<div class="memo-list" id="localMemos">' + memos.map(function (m) {
      return '<div class="memo"><span class="tag tag-admin">내 메모</span><p>' + esc(m.text) + '</p>' +
        '<button class="memo-del" type="button" data-memo="' + esc(m.id) + '" aria-label="메모 삭제">✕</button></div>';
    }).join('') + '</div>';

    html += '<form class="memo-form" id="memoForm">' +
      '<input type="text" id="memoInput" maxlength="120" placeholder="떠오른 메모를 적어 두세요" aria-label="메모 입력">' +
      '<button class="btn btn-small" type="submit">추가</button></form>';

    body.innerHTML = html;
  }

  /* ---------------- cards: collapse & filter ---------------- */
  function applyCollapsed() {
    $$('.card').forEach(function (card) {
      var isC = !!collapsed[card.id];
      card.classList.toggle('is-collapsed', isC);
      var btn = $('.collapse', card);
      if (btn) btn.setAttribute('aria-expanded', String(!isC));
    });
  }

  function setFilter(cat) {
    activeFilter = cat;
    store(KEYS.filter, cat);
    $$('.tab').forEach(function (t) {
      var on = t.dataset.filter === cat;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-pressed', String(on));
    });
    $$('.card').forEach(function (card) {
      var show = cat === 'all' || card.dataset.cat === cat;
      card.hidden = !show;
    });
  }

  function toggleCollapse(card) {
    var isC = !card.classList.contains('is-collapsed');
    card.classList.toggle('is-collapsed', isC);
    collapsed[card.id] = isC;
    store(KEYS.collapsed, collapsed);
    var btn = $('.collapse', card);
    if (btn) btn.setAttribute('aria-expanded', String(!isC));
  }

  /* ---------------- navigation & tooltip ---------------- */
  var tipEl = null;
  var tipTimer = null;

  function showTip(g, clientX, clientY) {
    if (!tipEl) return;
    var title = g.getAttribute('data-title') || '';
    var body = g.getAttribute('data-body') || '';
    if (!title) return;
    tipEl.innerHTML = '<b>' + esc(title) + '</b>' + esc(body);
    var wrap = $('#roomWrap').getBoundingClientRect();
    var x = clientX != null ? clientX - wrap.left : 0;
    var y = clientY != null ? clientY - wrap.top : 0;
    if (clientX == null) {
      var r = g.getBoundingClientRect();
      x = r.left + r.width / 2 - wrap.left;
      y = r.top + r.height / 3 - wrap.top;
    }
    tipEl.style.left = clamp(x, 90, Math.max(90, wrap.width - 90)) + 'px';
    tipEl.style.top = clamp(y, 70, Math.max(70, wrap.height - 12)) + 'px';
    tipEl.hidden = false;
  }
  function hideTip() {
    if (tipEl) tipEl.hidden = true;
  }

  function go(target) {
    if (!target) return;
    if (target === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    var card = document.getElementById(target);
    if (!card) return;
    if (card.hidden) setFilter(card.dataset.cat);
    if (card.classList.contains('is-collapsed')) {
      card.classList.remove('is-collapsed');
      collapsed[card.id] = false;
      store(KEYS.collapsed, collapsed);
      var btn = $('.collapse', card);
      if (btn) btn.setAttribute('aria-expanded', 'true');
    }
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    card.classList.add('flash');
    setTimeout(function () { card.classList.remove('flash'); }, 1800);
  }

  function bindRoom() {
    tipEl = $('#roomTip');
    $$('.hotspot').forEach(function (g) {
      g.addEventListener('pointerenter', function (e) {
        if (!window.matchMedia('(hover: hover)').matches) return;
        showTip(g, e.clientX, e.clientY);
      });
      g.addEventListener('pointermove', function (e) {
        if (tipEl && !tipEl.hidden && window.matchMedia('(hover: hover)').matches) {
          var wrap = $('#roomWrap').getBoundingClientRect();
          tipEl.style.left = clamp(e.clientX - wrap.left, 90, Math.max(90, wrap.width - 90)) + 'px';
          tipEl.style.top = clamp(e.clientY - wrap.top, 70, Math.max(70, wrap.height - 12)) + 'px';
        }
      });
      g.addEventListener('pointerleave', hideTip);
      g.addEventListener('click', function () {
        hideTip();
        $$('.hotspot').forEach(function (n) { n.classList.remove('is-active'); });
        g.classList.add('is-active');
        clearTimeout(tipTimer);
        tipTimer = setTimeout(function () { g.classList.remove('is-active'); }, 1500);
        go(g.getAttribute('data-target'));
      });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go(g.getAttribute('data-target'));
        }
      });
      g.addEventListener('focus', function () { showTip(g); });
      g.addEventListener('blur', hideTip);
    });
    $$('.room-dot, .room-legend button').forEach(function (b) {
      b.addEventListener('click', function () { go(b.dataset.target); });
    });
  }

  /* ---------------- install guide ---------------- */
  var deferredPrompt = null;
  var modal = null;

  function openInstall() {
    if (!modal) modal = $('#installModal');
    if (!modal) return;
    modal.hidden = false;
    document.body.classList.add('no-scroll');
    var closeBtn = $('.modal-close', modal);
    if (closeBtn) closeBtn.focus();
    var isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
    setOS(isIOS ? 'iphone' : 'galaxy');
  }
  function closeInstall() {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove('no-scroll');
  }
  function setOS(os) {
    $$('.os-tab').forEach(function (t) {
      var on = t.dataset.os === os;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
    });
    $$('.os-panel').forEach(function (p) {
      p.hidden = p.dataset.os !== os;
    });
  }

  function bindInstall() {
    modal = $('#installModal');
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;

    if (standalone) {
      $$('[data-install], #installBtn, #installBanner').forEach(function (el) { el.hidden = true; });
    }

    $$('#installBtn, [data-install], #installBannerBtn').forEach(function (b) {
      b.addEventListener('click', openInstall);
    });
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target.hasAttribute('data-close')) closeInstall();
      });
      $$('.os-tab', modal).forEach(function (t) {
        t.addEventListener('click', function () { setOS(t.dataset.os); });
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !modal.hidden) closeInstall();
      });
    }

    var banner = $('#installBanner');
    if (banner && !standalone) {
      var hidden = load(KEYS.banner, false);
      if (!hidden) banner.hidden = false;
      var close = $('#installBannerClose');
      if (close) close.addEventListener('click', function () {
        banner.hidden = true;
        store(KEYS.banner, true);
      });
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      var native = $('#nativeInstall');
      if (native) native.hidden = false;
    });
    var nativeBtn = $('#nativeInstall');
    if (nativeBtn) nativeBtn.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt = null;
      nativeBtn.hidden = true;
      closeInstall();
    });
  }

  /* ---------------- toast & copy ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  function copyText(text, label) {
    function ok() { toast((label || '내용') + '을(를) 복사했어요'); }
    function fail() { toast('복사가 안 돼요. 길게 눌러 복사해 주세요.'); }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(ok).catch(fallback);
    } else { fallback(); }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var okc = document.execCommand('copy');
        document.body.removeChild(ta);
        okc ? ok() : fail();
      } catch (e) { fail(); }
    }
  }

  /* ---------------- global events ---------------- */
  function bindGlobal() {
    document.addEventListener('click', function (e) {
      var copyBtn = e.target.closest('[data-copy]');
      if (copyBtn) { copyText(copyBtn.getAttribute('data-copy'), copyBtn.getAttribute('data-copy-label')); return; }

      var check = e.target.closest('.check');
      if (check) {
        var id = check.getAttribute('data-id');
        var now = check.getAttribute('aria-checked') !== 'true';
        check.setAttribute('aria-checked', String(now));
        done[id] = now;
        if (!now) delete done[id];
        store(KEYS.done, done);
        var row = check.closest('.event');
        if (row) row.classList.toggle('is-done', now);
        return;
      }

      var del = e.target.closest('.memo-del');
      if (del) {
        var mid = del.getAttribute('data-memo');
        memos = memos.filter(function (m) { return m.id !== mid; });
        store(KEYS.notes, memos);
        renderInterests();
        return;
      }
    });

    document.addEventListener('submit', function (e) {
      if (e.target && e.target.id === 'memoForm') {
        e.preventDefault();
        var input = $('#memoInput');
        var v = input ? input.value.trim() : '';
        if (!v) return;
        memos.unshift({ id: 'local-' + Date.now(), text: v });
        store(KEYS.notes, memos);
        renderInterests();
        toast('메모를 저장했어요');
        var next = $('#memoInput');
        if (next) next.focus();
      }
    });

    var tabs = $('#tabs');
    if (tabs) tabs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-filter]');
      if (b) setFilter(b.dataset.filter);
    });

    $$('.collapse').forEach(function (b) {
      b.addEventListener('click', function () { toggleCollapse(b.closest('.card')); });
    });

    var refresh = $('#refreshBtn');
    if (refresh) refresh.addEventListener('click', refreshData);
  }

  /* ---------------- data ---------------- */
  function renderAll() {
    renderHeader();
    renderSchedule();
    renderPlaces();
    renderParcels();
    renderJobs();
    renderWeather();
    renderInterests();
    applyCollapsed();
    setFilter(activeFilter);
  }

  function refreshData() {
    if (location.protocol === 'file:') {
      toast('파일로 열면 자동 새로고침이 안 돼요. 저장소 주소에서 열면 최신 데이터를 받아요.');
      return;
    }
    fetch('data.json?ts=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('no data'); return r.json(); })
      .then(function (d) {
        if (!d || !d.version) throw new Error('bad data');
        DATA = d;
        renderAll();
        toast('최신 데이터로 새로고침했어요');
      })
      .catch(function () { toast('새 데이터를 못 받았어요. 잠시 뒤 다시 시도해 주세요.'); });
  }

  function boot() {
    var el = $('#dashboard-data');
    try { DATA = JSON.parse(el ? el.textContent : '{}') || {}; }
    catch (e) { DATA = {}; }
    if (!DATA.version) DATA = { version: 0, greeting: '데이터를 불러오지 못했어요.', schedule: [], places: {}, parcels: {}, jobs: {}, interests: [] };

    renderAll();
    bindRoom();
    bindGlobal();
    bindInstall();

    if (location.protocol === 'http:' || location.protocol === 'https:') {
      fetch('data.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && d.version && d.generated_at !== DATA.generated_at) { DATA = d; renderAll(); } })
        .catch(function () { /* file:// or offline: embedded data stays */ });
    }

    setInterval(function () {
      renderHeader();
      renderSchedule();
    }, 60000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
