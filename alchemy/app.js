(() => {
  /* ==============================================================
   * 한국식 조합 연금술
   * - 실험대(board)에 원소를 끌어다 놓고 겹치면 합쳐져요 (pointer events: 마우스·터치 공통)
   * - 끌기 대신 "A 누르고 B 누르기"로도 합칠 수 있어요 (키보드·스크린리더 지원)
   * - 진행 상황은 localStorage 'wonderlab:alchemy'에 저장
   * ============================================================ */
  const { START, CATS, E, R, GOALS } = window.ALCHEMY_DATA;
  const KEY = 'wonderlab:alchemy';
  const HINT_COOLDOWN = 25; // seconds
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- data ---------- */
  const EL = new Map(E.map(([name, icon, cat, desc]) => [name, { name, icon, cat, desc }]));
  const TOTAL = EL.size;
  const pairKey = (a, b) => (a < b ? `${a}+${b}` : `${b}+${a}`);
  const RECIPE = new Map(); // "a+b" -> result
  const USES = new Map(); // element -> [{a,b,c}]
  const MAKES = new Map(); // result -> [{a,b}]
  for (const r of R) {
    const [ab, c] = r.split('=');
    const [a, b] = ab.split('+');
    RECIPE.set(pairKey(a, b), c);
    for (const x of new Set([a, b])) {
      if (!USES.has(x)) USES.set(x, []);
      USES.get(x).push({ a, b, c });
    }
    if (!MAKES.has(c)) MAKES.set(c, []);
    MAKES.get(c).push({ a, b });
  }
  const catColor = (cat) => `var(--c-${cat})`;

  /* ---------- state ---------- */
  let state = load();
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.found)) {
        s.found = s.found.filter((n) => EL.has(n));
        for (const st of START) if (!s.found.includes(st)) s.found.unshift(st);
        s.board = Array.isArray(s.board) ? s.board.filter((b) => EL.has(b.n)) : [];
        s.hints = s.hints || 0;
        return s;
      }
    } catch { /* ignore */ }
    return { v: 1, found: [...START], board: [], hints: 0, startedAt: Date.now() };
  }
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      state.board = boardItems.map((it) => { const c = itemCenter(it); return { n: it.name, x: +(c.x / boardW()).toFixed(4), y: +(c.y / boardH()).toFixed(4) }; });
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
    }, 120);
  }
  let foundSet = new Set(state.found);
  let freshSet = new Set();

  /* ---------- dom ---------- */
  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const boardEmpty = $('board-empty');
  const inv = $('inv');
  const cats = $('cats');
  const search = $('search');
  const sortSel = $('sort');
  const msg = $('msg');
  const hintOut = $('hint-out');
  const selInfo = $('sel-info');
  const selBtns = $('sel-btns');
  const hintBtn = $('btn-hint');
  const hintLabel = $('hint-label');
  const foundEl = $('found');

  let filterCat = 'all';
  let selected = null; // { name, item?: boardItem }

  function makeToken(name, tag = 'button') {
    const d = EL.get(name);
    const el = document.createElement(tag);
    if (tag === 'button') el.type = 'button';
    el.className = 'el';
    el.style.setProperty('--c', catColor(d.cat));
    el.innerHTML = `<span class="el__icon" aria-hidden="true"></span><span class="el__name"></span>`;
    el.firstChild.textContent = d.icon;
    el.lastChild.textContent = d.name;
    return el;
  }

  /* ---------- exhausted: every recipe using it already discovered ---------- */
  function isDone(name) {
    const uses = USES.get(name) || [];
    return uses.every((u) => foundSet.has(u.c));
  }

  /* ---------- progress / goals ---------- */
  function renderProgress() {
    const n = foundSet.size;
    $('prog-found').textContent = n;
    $('prog-total').textContent = TOTAL;
    const pct = Math.round((n / TOTAL) * 100);
    $('prog-fill').style.width = `${(n / TOTAL) * 100}%`;
    const bar = $('prog-bar');
    bar.setAttribute('aria-valuenow', String(pct));
    bar.setAttribute('aria-valuetext', `${TOTAL}개 중 ${n}개 발견`);

    const list = $('goals-list');
    list.innerHTML = '';
    let done = 0;
    for (const g of GOALS) {
      const d = EL.get(g);
      const ok = foundSet.has(g);
      if (ok) done++;
      const li = document.createElement('li');
      li.className = `goal${ok ? ' is-done' : ''}`;
      li.innerHTML = '<span class="goal__icon" aria-hidden="true"></span><span class="goal__name"></span><span class="goal__state"></span>';
      li.children[0].textContent = d.icon;
      li.children[1].textContent = d.name;
      li.children[2].textContent = ok ? '완료' : '도전 중';
      list.appendChild(li);
    }
    $('goals-count').textContent = `${done} / ${GOALS.length}`;
  }

  /* ---------- categories ---------- */
  function renderCats() {
    const counts = {};
    for (const n of foundSet) { const c = EL.get(n).cat; counts[c] = (counts[c] || 0) + 1; }
    const totals = {};
    for (const d of EL.values()) totals[d.cat] = (totals[d.cat] || 0) + 1;
    cats.innerHTML = '';
    const mk = (id, label, small) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cat';
      b.setAttribute('aria-pressed', String(filterCat === id));
      b.innerHTML = `${label}<small></small>`;
      b.querySelector('small').textContent = small;
      b.addEventListener('click', () => { filterCat = id; renderCats(); renderInv(); });
      cats.appendChild(b);
    };
    mk('all', '전체', `${foundSet.size}`);
    for (const c of CATS) mk(c.id, `${c.icon} ${c.id}`, `${counts[c.id] || 0}/${totals[c.id]}`);
  }

  /* ---------- inventory ---------- */
  function renderInv() {
    const q = search.value.trim();
    let names = [...state.found];
    if (sortSel.value === 'new') names.reverse();
    else if (sortSel.value === 'abc') names.sort((a, b) => a.localeCompare(b, 'ko'));
    names = names.filter((n) => (filterCat === 'all' || EL.get(n).cat === filterCat) && (!q || n.includes(q)));
    inv.innerHTML = '';
    if (!names.length) {
      const p = document.createElement('p');
      p.className = 'inv__empty';
      p.textContent = q ? `"${q}" 원소는 아직 없어요.` : '이 분류에서는 아직 찾은 원소가 없어요.';
      inv.appendChild(p);
      return;
    }
    const frag = document.createDocumentFragment();
    for (const n of names) {
      const t = makeToken(n);
      t.dataset.name = n;
      const done = isDone(n);
      if (done) t.classList.add('is-done');
      if (freshSet.has(n)) t.classList.add('is-fresh');
      t.setAttribute('aria-pressed', String(!!(selected && !selected.item && selected.name === n)));
      t.setAttribute('aria-label', `${n}${done ? ', 더 만들 것 없음' : ''}`);
      bindInvToken(t, n);
      frag.appendChild(t);
    }
    inv.appendChild(frag);
  }

  /* ---------- board items ---------- */
  let boardItems = [];
  let uid = 0;
  const boardW = () => board.clientWidth || 1;
  const boardH = () => board.clientHeight || 1;

  function setPos(item) {
    const v = `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px)`;
    item.el.style.transform = v;
    item.el.style.setProperty('--pos', v);
  }
  function clampItem(item) {
    const w = item.el.offsetWidth || 90;
    const h = item.el.offsetHeight || 42;
    item.x = Math.max(4, Math.min(boardW() - w - 4, item.x));
    item.y = Math.max(4, Math.min(boardH() - h - 4, item.y));
  }
  function addBoardItem(name, cx, cy, born = false) {
    const el = makeToken(name);
    const item = { id: ++uid, name, el, x: 0, y: 0 };
    el.dataset.bid = String(item.id);
    el.setAttribute('aria-label', `실험대 위 ${name}`);
    board.appendChild(el);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    item.x = cx - w / 2;
    item.y = cy - h / 2;
    clampItem(item);
    setPos(item);
    if (born && !reduceMotion.matches) {
      el.classList.add('is-born');
      el.addEventListener('animationend', () => el.classList.remove('is-born'), { once: true });
    }
    bindBoardToken(item);
    boardItems.push(item);
    updateEmpty();
    save();
    return item;
  }
  function removeBoardItem(item) {
    item.el.remove();
    boardItems = boardItems.filter((i) => i !== item);
    if (selected && selected.item === item) clearSelection();
    updateEmpty();
    save();
  }
  function updateEmpty() { boardEmpty.hidden = boardItems.length > 0; }
  function itemCenter(item) {
    return { x: item.x + item.el.offsetWidth / 2, y: item.y + item.el.offsetHeight / 2 };
  }
  function freeSpot() {
    // try a few random spots that don't overlap existing items
    const w = boardW();
    const h = boardH();
    for (let i = 0; i < 24; i++) {
      const x = 60 + Math.random() * Math.max(10, w - 120);
      const y = 40 + Math.random() * Math.max(10, h - 110);
      if (boardItems.every((it) => { const c = itemCenter(it); return Math.hypot(c.x - x, c.y - y) > 80; })) return { x, y };
    }
    return { x: w / 2, y: h / 2 };
  }

  /* ---------- combining ---------- */
  const FAILS = ['아무 일도 일어나지 않았어요.', '서로 데면데면하네요.', '이 둘은 아직 어색한 사이예요.', '살짝 김만 나고 끝났어요.', '조합이 맞지 않아요. 다른 짝을 찾아볼까요?'];
  function combine(a, b) {
    const c = RECIPE.get(pairKey(a, b));
    if (!c) {
      setMsg(failLine(a, b), '');
      return { result: null };
    }
    const isNew = !foundSet.has(c);
    if (isNew) {
      foundSet.add(c);
      state.found.push(c);
      freshSet.add(c);
      save();
      window.WonderLab?.record({ found: foundSet.size, total: TOTAL }, (best, cur) => cur.found > best.found);
      setMsg(`새로 발견! ${a} + ${b} = ${c}`, 'is-new');
      showFound(c, a, b, true);
      renderAll();
      if (foundSet.size === TOTAL) setTimeout(() => setMsg(`도감 완성! ${TOTAL}개를 모두 찾았어요. 정말 대단해요.`, 'is-new'), 2800);
      else if (GOALS.includes(c)) setTimeout(() => window.WonderLab?.toast(`목표 달성: ${EL.get(c).icon} ${c}`), 1600);
    } else {
      setMsg(`이미 알고 있어요: ${a} + ${b} = ${c}`, 'is-known');
    }
    return { result: c, isNew };
  }
  function failLine(a, b) {
    if (Math.random() < 0.4) {
      // gentle nudge: one of the two has an undiscovered partner that is already known
      for (const x of shuffle([a, b])) {
        const open = (USES.get(x) || []).filter((u) => !foundSet.has(u.c) && foundSet.has(u.a) && foundSet.has(u.b));
        if (open.length) return `${a} + ${b}: 아무 일도 없었어요. 그래도 ${EL.get(x).icon} ${x}에게는 아직 만나지 못한 짝이 있어요.`;
      }
    }
    return `${a} + ${b}: ${FAILS[Math.floor(Math.random() * FAILS.length)]}`;
  }
  function shuffle(arr) { return arr.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1]); }

  let msgTimer = 0;
  function setMsg(text, cls) {
    msg.textContent = text;
    msg.className = `msg ${cls || ''}`;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { if (msg.textContent === text) msg.textContent = ''; }, 6000);
  }

  function sparks(cx, cy, color) {
    if (reduceMotion.matches) return;
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('span');
      s.className = 'spark';
      const ang = (i / 14) * Math.PI * 2;
      const dist = 40 + Math.random() * 40;
      s.style.left = `${cx}px`;
      s.style.top = `${cy}px`;
      s.style.background = i % 2 ? color : '#f2b84b';
      s.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
      s.style.setProperty('--dy', `${Math.sin(ang) * dist}px`);
      board.appendChild(s);
      s.addEventListener('animationend', () => s.remove(), { once: true });
    }
  }

  /** combine two board items (b is the one dropped onto) */
  function combineOnBoard(nameA, itemA, itemB) {
    const res = combine(nameA, itemB.name);
    if (!res.result) {
      for (const it of [itemA, itemB]) {
        if (!it) continue;
        it.el.classList.remove('is-shake');
        void it.el.offsetWidth;
        it.el.classList.add('is-shake');
      }
      return false;
    }
    const c = itemCenter(itemB);
    if (itemA) removeBoardItem(itemA);
    removeBoardItem(itemB);
    addBoardItem(res.result, c.x, c.y, true);
    sparks(c.x, c.y, catColor(EL.get(res.result).cat));
    return true;
  }

  /* ---------- discovery card ---------- */
  let foundTimer = 0;
  function showFound(name, a, b, isNew) {
    const d = EL.get(name);
    foundEl.classList.toggle('is-known', !isNew);
    $('found-tag').textContent = isNew ? (GOALS.includes(name) ? '목표 달성! 새로 발견!' : '새로 발견!') : '이미 알고 있어요';
    $('found-icon').textContent = d.icon;
    $('found-name').textContent = name;
    $('found-recipe').textContent = `${EL.get(a).icon} ${a} + ${EL.get(b).icon} ${b}  ·  ${d.cat}`;
    $('found-desc').textContent = d.desc;
    foundEl.hidden = false;
    lastFocus = document.activeElement;
    $('found-ok').focus({ preventScroll: true });
    clearTimeout(foundTimer);
    foundTimer = setTimeout(hideFound, 5200);
  }
  let lastFocus = null;
  function hideFound() {
    if (foundEl.hidden) return;
    foundEl.hidden = true;
    clearTimeout(foundTimer);
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  $('found-ok').addEventListener('click', hideFound);
  foundEl.addEventListener('click', (e) => { if (e.target === foundEl) hideFound(); });

  /* ---------- selection (tap A, tap B) ---------- */
  function select(name, item = null) {
    selected = { name, item };
    const d = EL.get(name);
    selInfo.innerHTML = '<span class="selbar__icon" aria-hidden="true"></span><span class="selbar__text"><strong></strong><span></span></span>';
    selInfo.querySelector('.selbar__icon').textContent = d.icon;
    selInfo.querySelector('strong').textContent = `${name} 선택됨 · 합칠 원소를 하나 더 고르세요`;
    selInfo.querySelector('.selbar__text span').textContent = d.desc;
    selBtns.hidden = false;
    $('btn-place').hidden = !!item;
    markSelected();
  }
  function clearSelection() {
    selected = null;
    selInfo.innerHTML = '<span class="selbar__hint">원소를 하나 고르면 설명이 여기에 나와요.</span>';
    selBtns.hidden = true;
    markSelected();
  }
  function markSelected() {
    for (const t of inv.querySelectorAll('.el')) t.setAttribute('aria-pressed', String(!!(selected && !selected.item && selected.name === t.dataset.name)));
    for (const it of boardItems) it.el.setAttribute('aria-pressed', String(!!(selected && selected.item === it)));
  }
  function tapInv(name) {
    if (!selected) { select(name); return; }
    if (!selected.item && selected.name === name) { clearSelection(); return; }
    const a = selected;
    clearSelection();
    if (a.item) {
      // board item + inventory element → result appears where the board item was
      combineOnBoard(name, null, a.item);
    } else {
      const res = combine(a.name, name);
      if (res.result) {
        const p = freeSpot();
        addBoardItem(res.result, p.x, p.y, true);
      }
    }
  }
  function tapBoard(item) {
    if (!selected) { select(item.name, item); return; }
    if (selected.item === item) { clearSelection(); return; }
    const a = selected;
    clearSelection();
    combineOnBoard(a.name, a.item || null, item);
  }
  $('btn-cancel').addEventListener('click', clearSelection);
  $('btn-self').addEventListener('click', () => {
    if (!selected) return;
    const a = selected;
    clearSelection();
    if (a.item) combineOnBoard(a.name, null, a.item);
    else {
      const res = combine(a.name, a.name);
      if (res.result) { const p = freeSpot(); addBoardItem(res.result, p.x, p.y, true); }
    }
  });
  $('btn-place').addEventListener('click', () => {
    if (!selected || selected.item) return;
    const p = freeSpot();
    const it = addBoardItem(selected.name, p.x, p.y, true);
    clearSelection();
    it.el.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!foundEl.hidden) hideFound(); else if (selected) clearSelection(); }
  });

  /* ---------- dragging ---------- */
  let drag = null;
  function startDrag(e, name, srcEl, item) {
    if (item) {
      drag = { name, item, offX: 0, offY: 0, pointerId: e.pointerId };
      const r = item.el.getBoundingClientRect();
      drag.offX = e.clientX - r.left;
      drag.offY = e.clientY - r.top;
      item.el.classList.add('is-dragging');
      board.appendChild(item.el); // bring to front
    } else {
      const ghost = makeToken(name, 'div');
      ghost.classList.add('ghost');
      ghost.setAttribute('aria-hidden', 'true');
      document.body.appendChild(ghost);
      const r = srcEl.getBoundingClientRect();
      drag = { name, item: null, ghost, offX: e.clientX - r.left, offY: e.clientY - r.top, pointerId: e.pointerId };
    }
    if (selected) clearSelection();
    moveDrag(e);
  }
  function targetAt(x, y, exclude) {
    for (const it of boardItems) {
      if (it === exclude) continue;
      const r = it.el.getBoundingClientRect();
      if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) return it;
    }
    return null;
  }
  function overBoard(x, y) {
    const r = board.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }
  let lastTarget = null;
  function moveDrag(e) {
    if (!drag) return;
    const br = board.getBoundingClientRect();
    if (drag.item) {
      drag.item.x = e.clientX - br.left - drag.offX;
      drag.item.y = e.clientY - br.top - drag.offY;
      setPos(drag.item);
    } else {
      drag.ghost.style.transform = `translate(${e.clientX - drag.offX}px, ${e.clientY - drag.offY}px)`;
    }
    // hit test with the token's centre for a forgiving feel
    const t = targetAt(e.clientX, e.clientY, drag.item);
    if (t !== lastTarget) {
      lastTarget?.el.classList.remove('is-target');
      t?.el.classList.add('is-target');
      lastTarget = t;
    }
    board.classList.toggle('is-over', !drag.item && overBoard(e.clientX, e.clientY));
  }
  function endDrag(e, cancelled = false) {
    if (!drag) return;
    const d = drag;
    drag = null;
    lastTarget?.el.classList.remove('is-target');
    lastTarget = null;
    board.classList.remove('is-over');
    if (d.ghost) d.ghost.remove();
    if (d.item) d.item.el.classList.remove('is-dragging');
    if (cancelled) { if (d.item) { clampItem(d.item); setPos(d.item); save(); } return; }

    const x = e.clientX;
    const y = e.clientY;
    const target = targetAt(x, y, d.item);
    const br = board.getBoundingClientRect();
    if (target) {
      const ok = combineOnBoard(d.name, d.item, target);
      if (!ok) {
        if (d.item) { clampItem(d.item); setPos(d.item); save(); } else if (overBoard(x, y)) {
          // keep the dropped element next to the target
          addBoardItem(d.name, x - br.left + 30, y - br.top + 34);
        }
      }
      return;
    }
    if (overBoard(x, y)) {
      if (d.item) { clampItem(d.item); setPos(d.item); save(); } else addBoardItem(d.name, x - br.left, y - br.top);
    } else if (d.item) {
      // dragged off the bench → put it away
      removeBoardItem(d.item);
    }
  }

  function bindInvToken(el, name) {
    let start = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' };
    });
    el.addEventListener('pointermove', (e) => {
      if (!start || drag || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      // mouse: any small move starts a drag. touch: only sideways/upward-diagonal moves (vertical = scroll the list)
      const go = start.touch ? Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 0.8 : Math.hypot(dx, dy) > 5;
      if (go) {
        try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        startDrag(e, name, el, null);
        start = null;
      }
    });
    el.addEventListener('pointercancel', () => { start = null; });
    el.addEventListener('pointerup', () => { start = null; });
    el.addEventListener('click', (e) => {
      if (el.dataset.dragged) { delete el.dataset.dragged; e.preventDefault(); return; }
      tapInv(name);
    });
  }
  function bindBoardToken(item) {
    const el = item.el;
    let start = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (!start || e.pointerId !== start.id) return;
      if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) {
        start.moved = true;
        startDrag(e, item.name, el, item);
      }
    });
    el.addEventListener('pointerup', () => {
      if (start && !start.moved) tapBoard(item);
      start = null;
    });
    el.addEventListener('pointercancel', (e) => { start = null; endDrag(e, true); });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapBoard(item); }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeBoardItem(item); }
    });
    el.addEventListener('click', (e) => { if (e.detail === 0) return; e.preventDefault(); });
  }
  window.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.pointerId) moveDrag(e); }, { passive: true });
  window.addEventListener('pointerup', (e) => {
    if (drag && e.pointerId === drag.pointerId) {
      const src = !drag.item ? inv.querySelector(`[data-name="${CSS.escape(drag.name)}"]`) : null;
      if (src) src.dataset.dragged = '1';
      endDrag(e);
      setTimeout(() => { if (src) delete src.dataset.dragged; }, 50);
    }
  });
  window.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.pointerId) endDrag(e, true); });

  /* ---------- board tools ---------- */
  $('btn-starters').addEventListener('click', () => {
    const w = boardW();
    const h = boardH();
    START.forEach((n, i) => addBoardItem(n, w * (0.2 + 0.2 * i), (h - 64) * 0.3 + (i % 2) * Math.min(40, h * 0.2), true));
  });
  $('btn-clear').addEventListener('click', () => {
    for (const it of [...boardItems]) removeBoardItem(it);
    setMsg('실험대를 비웠어요. 도감은 그대로예요.', '');
  });

  /* ---------- hints ---------- */
  let hintReadyAt = 0;
  let hintTick = 0;
  function hintCandidates() {
    const list = [];
    for (const [k, c] of RECIPE) {
      if (foundSet.has(c)) continue;
      const [a, b] = k.split('+');
      if (foundSet.has(a) && foundSet.has(b)) list.push({ a, b, c });
    }
    return list;
  }
  function updateHintBtn() {
    const left = Math.ceil((hintReadyAt - Date.now()) / 1000);
    if (left > 0) {
      hintLabel.textContent = `힌트 ${left}초`;
      hintBtn.setAttribute('aria-disabled', 'true');
    } else {
      hintLabel.textContent = '힌트';
      hintBtn.removeAttribute('aria-disabled');
      clearInterval(hintTick);
    }
  }
  hintBtn.addEventListener('click', () => {
    if (Date.now() < hintReadyAt) { window.WonderLab?.toast('힌트는 잠시 뒤에 다시 쓸 수 있어요.'); return; }
    const list = hintCandidates();
    if (!list.length) { hintOut.textContent = foundSet.size === TOTAL ? '도감을 모두 채웠어요!' : '지금 가진 원소로 만들 수 있는 건 모두 찾았어요.'; return; }
    const pick = list[Math.floor(Math.random() * list.length)];
    const A = EL.get(pick.a);
    const B = EL.get(pick.b);
    hintOut.textContent = `💡 ${A.icon} ${pick.a} + ${B.icon} ${pick.b}${pick.a === pick.b ? ' (같은 것 두 개)' : ''} — 뭔가 생길 것 같아요.`;
    for (const t of inv.querySelectorAll('.el')) {
      if (t.dataset.name === pick.a || t.dataset.name === pick.b) {
        t.classList.remove('is-hinted');
        void t.offsetWidth;
        t.classList.add('is-hinted');
      }
    }
    state.hints++;
    save();
    hintReadyAt = Date.now() + HINT_COOLDOWN * 1000;
    clearInterval(hintTick);
    hintTick = setInterval(updateHintBtn, 1000);
    updateHintBtn();
  });

  /* ---------- share / reset ---------- */
  $('btn-share').addEventListener('click', () => {
    const goalsDone = GOALS.filter((g) => foundSet.has(g)).length;
    const last = state.found[state.found.length - 1];
    const lastD = EL.get(last);
    const text = `한국식 조합 연금술: ${TOTAL}개 중 ${foundSet.size}개 발견, 목표 ${goalsDone}/${GOALS.length} 달성! 최근 발견은 ${lastD.icon} ${last}.`;
    window.WonderLab?.share({ title: document.title, text, url: location.href.split('#')[0] });
  });
  const confirmDlg = $('confirm');
  $('btn-reset').addEventListener('click', () => {
    $('confirm-n').textContent = String(foundSet.size);
    if (typeof confirmDlg.showModal === 'function') confirmDlg.showModal();
    else if (window.confirm('처음부터 다시 할까요? 발견 기록이 지워져요.')) doReset();
  });
  confirmDlg.addEventListener('close', () => { if (confirmDlg.returnValue === 'ok') doReset(); });
  function doReset() {
    for (const it of [...boardItems]) removeBoardItem(it);
    state = { v: 1, found: [...START], board: [], hints: 0, startedAt: Date.now() };
    foundSet = new Set(state.found);
    freshSet = new Set();
    hintOut.textContent = '';
    save();
    renderAll();
    setMsg('처음부터 다시 시작해요. 물·불·흙·바람!', '');
  }

  /* ---------- filters ---------- */
  search.addEventListener('input', renderInv);
  sortSel.addEventListener('change', renderInv);

  function renderAll() {
    renderProgress();
    renderCats();
    renderInv();
  }

  /* ---------- resize: keep items inside ---------- */
  let lastSize = { w: boardW(), h: boardH() };
  new ResizeObserver(() => {
    const w = boardW();
    const h = boardH();
    if (w === lastSize.w && h === lastSize.h) return;
    for (const it of boardItems) {
      it.x *= w / lastSize.w;
      it.y *= h / lastSize.h;
      clampItem(it);
      setPos(it);
    }
    lastSize = { w, h };
  }).observe(board);

  /* ---------- boot ---------- */
  renderAll();
  if (state.board.length) {
    for (const b of state.board) addBoardItem(b.n, b.x * boardW(), b.y * boardH());
  } else {
    const w = boardW();
    const h = boardH();
    START.forEach((n, i) => addBoardItem(n, w * (0.2 + 0.2 * i), (h - 64) * 0.32 + (i % 2) * Math.min(44, h * 0.2)));
  }
  if (state.found.length > START.length) setMsg(`다시 오셨네요. 지금까지 ${foundSet.size}개를 찾았어요.`, '');
})();
