const siteBase = new URL('../', document.currentScript.src);
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const action = (key) => $(`[data-action="${key}"]`);
const html = document.documentElement;
const menu = action('menu');
const search = $('#search');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const feature = $('.feature');
if (feature && $('.pager', feature)) {
  const tabs = $$('[data-slide]', feature);
  const leads = $$('.lead', feature);
  const caption = $('.plate-title', feature);
  let index = 0;
  function choose(n, focus = false) {
    const next = (n + leads.length) % leads.length;
    if (index !== next) {
      leads[index].hidden = true;
      tabs[index].setAttribute('aria-pressed', 'false');
      index = next;
      leads[index].hidden = false;
      tabs[index].setAttribute('aria-pressed', 'true');
      caption.textContent = leads[index].dataset.section;
    }
    if (focus) tabs[index].focus({ preventScroll: true });
  }
  tabs.forEach((tab, n) => tab.addEventListener('click', () => choose(n)));
  feature.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    choose(index + (e.key === 'ArrowRight' ? 1 : -1), true);
  });
  let start;
  feature.addEventListener(
    'touchstart',
    (e) => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    },
    { passive: true }
  );
  feature.addEventListener(
    'touchcancel',
    () => {
      start = null;
    },
    { passive: true }
  );
  feature.addEventListener(
    'touchend',
    (e) => {
      if (!start || e.touches.length) return;
      const end = e.changedTouches[0],
        delta = end.clientX - start.clientX;
      if (Math.abs(delta) > 45 && Math.abs(delta) > 1.7 * Math.abs(end.clientY - start.clientY)) {
        choose(index + (delta < 0 ? 1 : -1));
      }
      start = null;
    },
    { passive: true }
  );
}
for (const art of $$('.lead-art')) {
  let frame = 0;
  art.addEventListener(
    'pointermove',
    (event) => {
      if (motion.matches || event.pointerType !== 'mouse') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = art.getBoundingClientRect();
        art.style.setProperty('--light-x', event.clientX - box.left + 'px');
        art.style.setProperty('--light-y', event.clientY - box.top + 'px');
      });
    },
    { passive: true }
  );
}
function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem('library-' + key);
    localStorage.setItem('library-' + key, value);
  } catch {
    return null;
  }
}

function showNav(show) {
  $('#nav').classList.toggle('open', show);
  menu.setAttribute('aria-expanded', String(show));
  menu.setAttribute('aria-label', show ? '关闭导航' : '打开导航');
}
menu.addEventListener('click', () => showNav(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav,.menu') || e.target.closest('.nav a')) showNav(false);
});
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('.nav,.menu')) showNav(false);
});
function transition(change) {
  if (!document.startViewTransition || motion.matches || document.hidden) return change();
  const swap = document.startViewTransition(change);
  // The browser can skip a transition if the viewport changes mid-animation.
  swap.ready.catch(() => {});
}
function toggleTheme() {
  const next = html.dataset.theme === 'dark' ? 'light' : 'dark';
  const change = () => {
    html.dataset.theme = next;
    preference('theme', next);
  };
  transition(change);
}
action('theme').addEventListener('click', toggleTheme);
addEventListener('pageshow', () => {
  html.dataset.theme = preference('theme') === 'dark' ? 'dark' : 'light';
});

for (const modal of $$('dialog')) {
  $('[data-action=close]', modal).addEventListener('click', () => modal.close());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.close();
  });
}
let noticeTimer;
$$('[data-action=share]').forEach((btn) =>
  btn.addEventListener('click', async () => {
    const link = location.origin + location.pathname;
    try {
      await navigator.clipboard.writeText(link);
      clearTimeout(noticeTimer);
      $('#notice').textContent = '文章链接已复制';
      noticeTimer = setTimeout(() => ($('#notice').textContent = ''), 1800);
    } catch {
      window.prompt('请手动复制', link);
    }
  })
);

// Retrieve the text index only when the reader opens search.
let index;
const field = $('input', search);
const results = $('.results', search);
function renderResults() {
  if (!index) return;
  const words = field.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matched = index.filter((p) =>
    words.every((word) =>
      [p.title, p.category, p.summary, p.text, ...(p.tags || [])].join(' ').toLowerCase().includes(word)
    )
  );
  results.replaceChildren();
  for (const item of matched) {
    const a = document.createElement('a');
    a.href = item.url;
    for (const [tag, content] of [
      ['span', item.category],
      ['strong', item.title],
      ['p', item.summary],
    ]) {
      const text = document.createElement(tag);
      text.textContent = content;
      a.append(text);
    }
    results.append(a);
  }
  if (!matched.length) {
    const note = document.createElement('p');
    note.textContent = '没有找到相关文章。换个关键词试试，比如“责任”或“理解”。';
    results.append(note);
  }
}
async function showSearch() {
  if ($('dialog[open]')) return;
  showNav(false);
  field.value = '';
  search.showModal();
  field.focus();
  if (!index) {
    results.textContent = '正在载入文章…';
    try {
      const data = await fetch(new URL('assets/search.json', siteBase));
      if (!data.ok) throw Error();
      index = await data.json();
    } catch {
      const archive = document.createElement('a');
      archive.href = new URL('archives/', siteBase).href;
      archive.textContent = '暂时无法搜索，浏览所有文章';
      results.replaceChildren(archive);
      return;
    }
  }
  renderResults();
}
action('search').addEventListener('click', showSearch);
field.addEventListener('input', renderResults);
search.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  const links = $$('a', results);
  if (e.key === 'Enter' && e.target === field) {
    e.preventDefault();
    links[0]?.click();
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const list = [field, ...links];
    const i = list.indexOf(e.target);
    list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (search.open) search.close();
    else showSearch();
  }
  if (e.key === 'Escape' && !$('dialog[open]')) {
    if (menu.getAttribute('aria-expanded') === 'true') {
      showNav(false);
      menu.focus();
    }
  }
});
addEventListener('pagehide', () => {
  $$('dialog[open]').forEach((d) => d.close());
  showNav(false);
});

if ($('.filters')) {
  const options = $$('[data-filter]');
  const rows = $$('.post-row');
  function filter() {
    const key =
      options.find((b) => b.dataset.filter === location.hash.slice(1))?.dataset.filter || 'all';
    for (const b of options) b.setAttribute('aria-pressed', String(b.dataset.filter === key));
    for (const row of rows) row.hidden = key !== 'all' && key !== row.dataset.topic;
    $('#no-posts').hidden = rows.some((r) => !r.hidden);
  }
  options.forEach((b) =>
    b.addEventListener('click', () => {
      const key = b.dataset.filter;
      history.pushState(null, '', key === 'all' ? location.pathname : '#' + key);
      filter();
    })
  );
  addEventListener('popstate', filter);
  filter();
}
if ($('.reading')) {
  $$('.mobile-toc a').forEach((link) =>
    link.addEventListener('click', () => ($('.mobile-toc').open = false))
  );
  const sizes = $$('[data-size]');
  function setSize(size) {
    const value = sizes.some((btn) => btn.dataset.size === size) ? size : 'normal';
    html.dataset.readSize = value;
    for (const btn of sizes) btn.setAttribute('aria-pressed', String(btn.dataset.size === value));
  }
  sizes.forEach((btn) =>
    btn.addEventListener('click', () => {
      setSize(btn.dataset.size);
      preference('size', btn.dataset.size);
      schedule();
    })
  );
  setSize(preference('size'));
  addEventListener('pageshow', () => {
    setSize(preference('size'));
    schedule();
  });
  const titles = $$('.prose h2,.prose h3,.prose h4,.prose h5,.prose h6');
  const items = $$('.toc>a');
  const end = $('.prose');
  const progress = $('.progress');
  let scheduled = false;
  function update() {
    const total = Math.max(1, end.getBoundingClientRect().bottom + scrollY - innerHeight);
    progress.style.setProperty('--progress', Math.min(1, Math.max(0, scrollY / total)));
    const active = Math.max(
      0,
      titles.findLastIndex((h) => h.getBoundingClientRect().top <= 145)
    );
    items.forEach((a, i) => {
      a.classList.toggle('current', i === active);
      if (i === active) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    scheduled = false;
  }
  function schedule() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(update);
    }
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(end);
  update();
}
