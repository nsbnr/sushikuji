const KEY = 'sushikuji.v1';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);

// edits: 同梱メニューへの変更 {id: {name, cat, price, hidden}} / added: 自分で追加した品
let state = { chain: 'sushiro', cats: [], max: 0, edits: {}, added: [] };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch {}
if (!CHAINS[state.chain]) state.chain = 'sushiro';
let editingId = null;
let lastId = null;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { alert('端末に保存できませんでした'); }
}

function items() {
  const chain = state.chain;
  const base = Object.entries(CHAINS[chain].menu).flatMap(([cat, text]) =>
    text.split('|').map((entry) => {
      const [name, price] = entry.split('=');
      const id = `${chain}/${cat}/${name}`;
      return { id, name, cat, price: Number(price), ...state.edits[id] };
    }));
  return base.concat(state.added.filter((i) => i.chain === chain));
}

const pool = () => items().filter((i) => !i.hidden
  && (!state.cats.length || state.cats.includes(i.cat))
  && (!state.max || i.price <= state.max));

function chips(box, list, isOn, onClick) {
  box.replaceChildren(...list.map(([value, label]) => {
    const b = el('button', { type: 'button', textContent: label, onclick: () => onClick(value) });
    b.setAttribute('aria-pressed', isOn(value));
    return b;
  }));
}

function render() {
  chips($('chains'), Object.entries(CHAINS).map(([k, c]) => [k, c.name]), (k) => k === state.chain, (k) => {
    state.chain = k; resetForm(); $('result').replaceChildren(); changed();
  });
  $('note').textContent = `${CHAINS[state.chain].note}（${MENU_DATE}時点の目安）`;
  chips($('cats'), CATEGORIES.map((c) => [c, c]), (c) => state.cats.includes(c), (c) => {
    state.cats = state.cats.includes(c) ? state.cats.filter((x) => x !== c) : [...state.cats, c]; changed();
  });
  chips($('prices'), [0, 120, 150, 200, 300, 500].map((p) => [p, p ? `${p}円以下` : '指定なし']),
    (p) => p === state.max, (p) => { state.max = p; changed(); });
  const n = pool().length;
  $('count').textContent = n ? `対象 ${n}品` : '条件に合うメニューがありません';
  $('draw').disabled = !n;
  $('draw').textContent = $('result').childElementCount ? 'もう一回' : '抽選する';
  renderList();
}

function changed() { save(); render(); }

function draw() {
  let list = pool();
  // 引き直しで同じ品が続かないようにする
  if (list.length > 1) list = list.filter((i) => i.id !== lastId);
  if (!list.length) return;
  const item = list[Math.floor(Math.random() * list.length)];
  lastId = item.id;
  const card = el('div', { className: 'card' });
  card.append(
    el('p', { className: 'muted', textContent: `${CHAINS[state.chain].name}・${item.cat}` }),
    el('p', { className: 'name', textContent: item.name }),
    el('p', { className: 'price', textContent: `${item.price}円` }));
  $('result').replaceChildren(card);
  render();
}

function renderList() {
  const q = $('search').value.trim();
  const list = items().filter((i) => i.name.includes(q))
    .sort((a, b) => CATEGORIES.indexOf(a.cat) - CATEGORIES.indexOf(b.cat));
  $('list').replaceChildren(...list.map((i) => {
    const li = el('li', { className: i.hidden ? 'off' : '' });
    const info = el('div');
    info.append(el('span', { textContent: i.name }),
      el('small', { textContent: `${i.cat}・${i.price}円${i.hidden ? '・非表示' : ''}` }));
    const own = state.added.some((a) => a.id === i.id);
    li.append(info,
      el('button', { type: 'button', textContent: '編集', onclick: () => startEdit(i) }),
      el('button', { type: 'button', textContent: i.hidden ? '表示' : '非表示', onclick: () => { update(i.id, { hidden: !i.hidden }); changed(); } }));
    if (own) li.append(el('button', { type: 'button', textContent: '削除', onclick: () => {
      if (!confirm(`「${i.name}」を削除しますか？`)) return;
      state.added = state.added.filter((a) => a.id !== i.id); resetForm(); changed();
    } }));
    return li;
  }));
}

function update(id, patch) {
  const own = state.added.find((a) => a.id === id);
  if (own) Object.assign(own, patch);
  else state.edits[id] = { ...state.edits[id], ...patch };
}

function startEdit(i) {
  editingId = i.id;
  $('fName').value = i.name; $('fCat').value = i.cat; $('fPrice').value = i.price;
  $('formTitle').textContent = 'メニューを編集'; $('save').textContent = '保存'; $('cancel').hidden = false;
  $('form').scrollIntoView();
}

function resetForm() {
  editingId = null;
  $('form').reset();
  $('formTitle').textContent = 'メニューを追加'; $('save').textContent = '追加'; $('cancel').hidden = true;
}

$('fCat').replaceChildren(...CATEGORIES.map((c) => el('option', { textContent: c })));
$('form').onsubmit = (e) => {
  e.preventDefault();
  const data = { name: $('fName').value.trim(), cat: $('fCat').value, price: Math.round(Number($('fPrice').value)) };
  if (!data.name) return;
  if (editingId) update(editingId, data);
  else state.added.push({ id: `own/${Date.now()}`, chain: state.chain, ...data });
  resetForm(); changed();
};
$('cancel').onclick = resetForm;
$('search').oninput = renderList;
$('draw').onclick = draw;
$('toggleView').onclick = () => {
  const editing = $('editView').hidden;
  $('editView').hidden = !editing;
  $('drawView').hidden = editing;
  $('toggleView').textContent = editing ? '抽選にもどる' : 'メニュー管理';
};

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
