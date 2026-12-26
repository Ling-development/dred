const BASE = document.currentScript.src.replace(/[^/]*$/, ''); // папка сайту
// Плавна прокрутка до розділів. Своя, бо Safari вбудовану завжди проходить за 0,2 с, хоч би як далеко був розділ
(() => {
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(n => addEventListener(n, stop, { passive: true })); // людина взялася сама — не заважаємо
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const el = a.hash ? document.getElementById(a.hash.slice(1)) : document.documentElement;
    if (!el) return;
    e.preventDefault(); stop();
    const clean = location.pathname + location.search; // без #розділу: інакше закладка відкриє сайт посередині
    history.pushState(null, '', clean); // до руху: «Назад» поверне на це саме місце
    const from = scrollY, t0 = performance.now();
    // ціль рахуємо щокадру: сторінка під час руху може трохи змінити висоту
    const goal = () => Math.min(el.getBoundingClientRect().top + scrollY, document.documentElement.scrollHeight - innerHeight);
    const time = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.min(1500, 23 * Math.sqrt(Math.abs(goal() - from)));
    const step = now => {
      const k = time ? Math.min(1, Math.max(0, now - t0) / time) : 1;
      scrollTo({ top: from + (goal() - from) * k * k * (3 - 2 * k), behavior: 'instant' });
      if (k < 1) raf = requestAnimationFrame(step);
      else { raf = 0; location.replace(a.hash || '#'); history.replaceState(null, '', clean); } // уже на місці: лише переносить туди фокус клавіатури
    };
    raf = requestAnimationFrame(step);
  });
})();

// список мов і меню закриваються кліком поза ними, клавішею Esc, а меню — ще й після вибору пункту; меню при цьому плавно зникає
document.querySelectorAll('details.lang, details.menu').forEach(d => {
  const panel = d.querySelector('.menu-panel'), btn = d.querySelector('summary');
  const close = () => {
    if (!d.open) return;
    if (panel && !matchMedia('(prefers-reduced-motion: reduce)').matches && panel.offsetWidth) d.classList.add('closing');
    else d.open = false;
  };
  if (panel) {
    panel.addEventListener('animationend', e => { if (e.animationName === 'menu-out') { d.open = false; d.classList.remove('closing'); } });
    btn.addEventListener('click', e => { if (d.open) { e.preventDefault(); if (d.classList.contains('closing')) d.classList.remove('closing'); else close(); } });
  }
  document.addEventListener('click', e => { if (!d.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && d.open) { close(); btn.focus(); } });
  d.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', close));
});
// «Наша школа»: назва зони перемотує стрічку до її першого фото, натискання на сусіднє фото ставить його в центр, на центральне — показує наступне. Стрічка замкнена в кільце
(() => {
  const tour = document.querySelector('.tour');
  if (!tour) return;
  const film = tour.querySelector('.tour-film'), own = [...film.children], tabs = [...tour.querySelectorAll('.tour-tabs button')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // по копії всіх фото з обох боків: ліворуч від першого видно останнє, а після останнього знову йде перше
  const twins = () => own.map(f => { const c = f.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.firstElementChild.alt = ''; return c; });
  film.prepend(...twins()); film.append(...twins());
  const figs = [...film.children];
  // відстань від середини стрічки до середини фото: 0 — фото стоїть по центру
  const mid = el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
  const dist = f => mid(f) - mid(film);
  const nearest = () => figs.reduce((a, b) => Math.abs(dist(b)) < Math.abs(dist(a)) ? b : a);
  // М'який рух: пружина без відскоку. Швидкість зберігається, тож другий клік посеред руху не дає ривка.
  // На час руху прилипання вимкнене, інакше браузер смикає стрічку до найближчого фото
  let soft = 5.5;                         // менше — повільніше й м'якше; далекі переходи м'якші
  let raf = 0, x = 0, v = 0, goal = null, held = false, idle = 0;
  // Safari прокручує лише на цілі пікселі, і наприкінці стрічка йшла ривками: частку пікселя додаємо зсувом
  const put = () => { const p = Math.round(x); film.scrollLeft = p; film.style.translate = `${(p - x).toFixed(3)}px`; };
  const glide = now => {
    let last = now;
    const step = t => {
      const dt = Math.min(t - last, 50) / 1000; last = t;
      const d = x - goal, c = v + soft * d, e = Math.exp(-soft * dt);
      x = goal + (d + c * dt) * e; v = (v - soft * c * dt) * e;
      if (Math.abs(x - goal) < .2 && Math.abs(v) < 4) { film.scrollLeft = goal; film.style.translate = ''; raf = 0; goal = null; v = 0; film.style.scrollSnapType = ''; clearTimeout(rest); rest = setTimeout(home, 150); return; } // біля краю стрічки нового scroll уже не буде
      put(); raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  // світла підкладка під назвою обраної зони (.tour-tabs::before у style.css)
  const bar = tour.querySelector('.tour-tabs'), slide = () => {
    const on = bar.querySelector('[aria-current]');
    bar.style.setProperty('--x', on.offsetLeft + 'px'); bar.style.setProperty('--w', on.offsetWidth + 'px');
  };
  addEventListener('resize', slide); document.fonts.ready.then(slide);
  const mark = f => { tabs.forEach((b, z) => z === +f.dataset.zone ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); slide(); };
  const go = f => {
    if (!f) return;
    mark(f);
    const i = figs.indexOf(f);
    figs.slice(Math.max(0, i - 1), i + 3).forEach(g => { g.firstElementChild.loading = 'eager'; }); // сусідні фото — заздалегідь
    const to = Math.round(Math.max(0, Math.min(film.scrollWidth - film.clientWidth, film.scrollLeft + dist(f))));
    if (reduce.matches) { film.scrollTo({ left: to, behavior: 'instant' }); return; }
    clearTimeout(idle);
    if (!raf) { x = film.scrollLeft; v = 0; }
    goal = to; soft = Math.abs(to - film.scrollLeft) > film.clientWidth * 1.5 ? 4 : 5.5; film.style.scrollSnapType = 'none';
    if (!raf) glide(performance.now());
  };
  // людина сама взялася за стрічку посеред руху: зупиняємось, а коли відпустить — м'яко доводимо до найближчого фото
  const settle = () => { clearTimeout(idle); if (!raf && !held && film.style.scrollSnapType) idle = setTimeout(() => go(nearest()), 160); };
  const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; goal = null; film.style.translate = ''; } settle(); };
  film.addEventListener('wheel', stop, { passive: true });
  film.addEventListener('touchstart', () => { held = true; stop(); }, { passive: true });
  ['touchend', 'touchcancel'].forEach(n => film.addEventListener(n, () => { held = false; settle(); }, { passive: true }));
  // Стрічка зупинилась на копії: непомітно переставляємо її на таке саме справжнє фото, щоб в обидва боки знову був запас.
  // Лише у спокої (на ходу iPhone обриває інерцію) і коли фото вже розпаковані, інакше вони блимнуть
  let rest = 0;
  const home = async () => {
    const cur = nearest(), real = own[figs.indexOf(cur) % own.length], shift = real.offsetLeft - cur.offsetLeft, at = film.scrollLeft;
    if (!shift || raf || held) return;
    const box = film.getBoundingClientRect();
    const seen = figs.filter(f => { const r = f.getBoundingClientRect(); return r.right - shift > box.left && r.left - shift < box.right; });
    await Promise.all(seen.map(f => f.firstElementChild).map(img => { img.loading = 'eager'; img.decoding = 'sync'; return img.decode().catch(() => {}); }));
    if (!raf && !held && film.scrollLeft === at) film.scrollLeft = at + shift;
  };
  film.addEventListener('scroll', () => {
    const cur = nearest();
    settle();
    clearTimeout(rest); rest = setTimeout(home, 150);
    if (goal == null) mark(cur); // поки стрічка їде до обраного фото, позначка вже стоїть на його зоні
  }, { passive: true });
  tabs.forEach((b, z) => b.addEventListener('click', () => go(own.find(f => +f.dataset.zone === z))));
  // посеред руху рахуємо від фото, до якого стрічка вже їде: швидкі кліки не губляться
  const left = () => goal == null ? 0 : goal - film.scrollLeft;
  // дивимось, що стоятиме під курсором, коли стрічка зупиниться: тоді й швидкі натискання по центру ведуть уперед
  film.addEventListener('click', e => {
    const at = e.clientX - mid(film) + left(), i = figs.findIndex(f => Math.abs(dist(f) - at) <= f.offsetWidth / 2);
    if (i >= 0) go(Math.abs(dist(figs[i]) - left()) < 2 ? figs[i + 1] : figs[i]);
  });
  film.scrollLeft += dist(own[0]); // починаємо зі справжнього першого фото
})();

// «Живе в школі, як удома»: фото номерів змінюються самі, поки блок на екрані й на фото не навели курсор
(() => {
  const box = document.querySelector('.rooms');
  if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const mouse = matchMedia('(hover: hover)'); // на телефоні після дотику :hover лишається на фото, і зміна зупинялась би назавжди
  const swap = () => {
    if (document.hidden || (mouse.matches && box.matches(':hover'))) return;
    const cur = box.querySelector('.on'), next = cur.nextElementSibling || box.firstElementChild;
    next.decode().then(() => { cur.classList.remove('on'); next.classList.add('on'); }, () => {}); // ще не завантажилось — лишаємо поточне
  };
  let timer;
  // кожні 3 с; перше фото чекає менше на час розчинення (.8 с у style.css), бо воно вже на екрані; на телефоні ще менше: його роздивились, поки гортали
  const wait = ms => { timer = setTimeout(() => { swap(); wait(3000); }, ms); };
  new IntersectionObserver(([e]) => { clearTimeout(timer); if (e.isIntersecting) wait(matchMedia('(max-width: 860px)').matches ? 1000 : 2200); }, { threshold: .3 }).observe(box);
})();

// «Хто тренує»: тренера обирають свайпом, крапкою або натисканням на сусіда. Порядок підписів і фото однаковий
(() => {
  const notes = [...document.querySelectorAll('.coach-list p')], photos = document.querySelectorAll('.coach-photo img');
  let now = 0;
  const phone = matchMedia('(max-width: 860px)'), strip = document.querySelector('.coach-photo'), list = document.querySelector('.coach-list');
  list.setAttribute('aria-live', 'polite');
  list.insertAdjacentHTML('afterend', `<div class="coach-dots">${notes.map((p, i) => `<button type="button" aria-label="${p.querySelector('b').textContent}" aria-pressed="${!i}"${i ? '' : ' class="on"'}></button>`).join('')}</div>`);
  const dots = [...list.nextElementSibling.children];
  // телефон: фото гортають свайпом, тренер по центру стає обраним
  const at = i => photos[i].offsetLeft - photos[0].offsetLeft;
  strip.addEventListener('scroll', () => { if (phone.matches) pick(Math.max(0, Math.min(photos.length - 1, Math.round(strip.scrollLeft / at(1))))); }, { passive: true });
  dots.forEach((d, i) => d.addEventListener('click', () => !phone.matches ? pick(i) : strip.scrollTo({ left: at(i), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })));
  // комп'ютер: тренери стоять колом, pos плавно їде до обраного найкоротшим шляхом. Хто виходить за край, гасне там і з'являється з іншого боку
  const n = photos.length, near = x => (((x + n / 2) % n) + n) % n - n / 2; // відстань по колу, від -3 до 3
  let pos = 0, raf = 0;
  const draw = () => photos.forEach((p, k) => {
    const d = near(k - pos), far = Math.abs(d), lo = Math.min(2, Math.floor(far)), light = [1, .42, .22, 0];
    p.style.transform = `translateX(${d * 88 - Math.sign(d) * Math.max(0, far - 1) * 10}%) scale(${1 - far * .14})`;
    p.style.opacity = light[lo] + (light[lo + 1] - light[lo]) * (far - lo);
    p.style.zIndex = 3 - Math.round(far);
    p.style.visibility = far > 2.98 ? 'hidden' : '';
  });
  const spin = () => {
    cancelAnimationFrame(raf);
    const from = pos, way = near(now - pos), t0 = performance.now();
    const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450 + 200 * Math.abs(way);
    strip.classList.add('moving');
    const step = time => {
      const t = ms ? Math.min(1, Math.max(0, (time - t0) / ms)) : 1;
      pos = t < 1 ? from + way * (1 - (1 - t) ** 3) : now;
      draw();
      if (t < 1) raf = requestAnimationFrame(step); else strip.classList.remove('moving');
    };
    step(t0);
  };
  // натиснути на сусіда або потягнути сцену мишею чи пальцем
  let grab = null;
  strip.addEventListener('dragstart', e => e.preventDefault());
  strip.addEventListener('pointerdown', e => { grab = phone.matches || e.button ? null : { x: e.clientX, i: [...photos].indexOf(e.target) }; });
  addEventListener('pointercancel', () => { grab = null; });
  addEventListener('pointerup', e => {
    if (!grab) return;
    const dx = e.clientX - grab.x, i = grab.i;
    grab = null;
    if (Math.abs(dx) > 40) pick((now - Math.sign(dx) + n) % n); else if (i >= 0) pick(i);
  });
  const layout = () => {
    cancelAnimationFrame(raf);
    strip.classList.remove('moving');
    if (phone.matches) { photos.forEach(p => p.removeAttribute('style')); strip.scrollLeft = at(now); }
    else { strip.scrollLeft = 0; pos = now; draw(); }
  };
  phone.addEventListener('change', layout);
  if (!phone.matches) layout();
  // сусідні фото стоять збоку за екраном, і loading="lazy" вантажив би їх лише під час свайпу
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); photos.forEach(p => { p.loading = 'eager'; }); } }, { rootMargin: '600px 0px' }).observe(strip);
  const pick = i => {
    if (i === now) return;
    now = i;
    notes.forEach((p, k) => p.classList.toggle('on', k === i));
    dots.forEach((d, k) => { d.classList.toggle('on', k === i); d.setAttribute('aria-pressed', k === i); });
    photos.forEach((p, k) => p.classList.toggle('on', k === i));
    if (!phone.matches) spin();
  };
})();

// «Часті питання»: відповідь плавно розгортається і згортається. Повторний клік посеред руху повертає його з того ж місця
document.querySelectorAll('.faq details').forEach(d => {
  const [sum, text] = d.children;
  let moves = [];
  sum.addEventListener('click', e => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    const opening = !d.open || d.classList.contains('closing');
    const from = d.getBoundingClientRect().height, seen = d.open ? getComputedStyle(text).color : 'transparent';
    moves.forEach(a => a.cancel());
    const full = getComputedStyle(text).color; // після cancel — звичайний колір відповіді
    d.open = true; // поки згортається, відповідь ще має бути видно
    d.classList.toggle('closing', !opening);
    d.style.overflow = 'hidden';
    const to = (opening ? d : sum).getBoundingClientRect().height;
    const how = { duration: 450, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' };
    moves = [d.animate({ height: [`${from}px`, `${to}px`] }, how), text.animate({ color: [seen, opening ? full : 'transparent'] }, how)]; // кольором, а не opacity: з opacity Safari виносить текст в окремий шар, і той тремтить
    moves[0].onfinish = () => {
      d.open = opening;
      d.classList.remove('closing');
      d.style.overflow = '';
      moves.forEach(a => a.cancel());
    };
  });
});

// Заголовки .fit: кожен span — один рядок, шрифт підбирається так, щоб найдовший рядок заповнив ширину
// (найбільший розмір — data-max, інакше 120px)
document.querySelectorAll('.fit').forEach(h => {
  const MAX = +h.dataset.max || 120, MIN = 22;
  const phone = matchMedia('(max-width: 560px)'); // тут на всю ширину стає кожен рядок окремо, а плашка — по центру (style.css)
  let width;
  const fit = () => {
    width = h.clientWidth;
    h.style.fontSize = '100px';
    const range = document.createRange();
    // перерахунок може трапитись посеред появи: шар літер .rise не рахуємо, а плашку, що падає, міряємо без її збільшення
    const lines = [...h.children].filter(s => !s.matches('.rise')), moving = lines.map(s => [s.style.scale, s.style.rotate]);
    lines.forEach(s => { s.style.scale = s.style.rotate = 'none'; s.style.fontSize = ''; if (!s.matches('.pill')) s.style.marginLeft = ''; });
    const widths = lines.map(s => { range.selectNodeContents(s.firstChild); const cs = getComputedStyle(s); return (range.getBoundingClientRect().width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) * 100 / parseFloat(cs.fontSize); }); // зменшену плашку рахуємо як повну, інакше слова над нею виросли б
    lines.forEach((s, i) => { [s.style.scale, s.style.rotate] = moving[i]; });
    if (phone.matches && h.querySelector('.pill')) {
      // рівняємо по самих літерах: у кожної свої порожні поля збоку, на великому розмірі це 3–5px
      const ctx = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(h);
      ctx.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
      const words = lines.map((s, i) => {
        const t = s.textContent.trim().toUpperCase(), a = ctx.measureText(t[0]), z = ctx.measureText(t.at(-1)), left = -a.actualBoundingBoxLeft;
        return { s, left, w: widths[i] - parseFloat(cs.letterSpacing) - left - (z.width - z.actualBoundingBoxRight) };
      }).filter(({ s }) => !s.matches('.pill'));
      const long = Math.max(...words.map(({ w }) => w));
      h.style.fontSize = 100 * width / long + 'px';
      const pill = lines.findIndex(s => s.matches('.pill'));
      lines[pill].style.fontSize = .9 * long / widths[pill] + 'em'; // плашка — 90% ширини, однакова всіма мовами
      words.forEach(({ s, w, left }) => { s.style.fontSize = long / w + 'em'; s.style.marginLeft = -left / 100 + 'em'; });
      return;
    }
    const size = 100 * width / Math.max(...widths);
    h.style.fontSize = Math.max(MIN, Math.min(MAX, size * 0.98)) + 'px';
  };
  fit();
  document.fonts.ready.then(fit);
  // на iPhone висота вікна міняється від кожного потягування сторінки: розмір залежить лише від ширини
  addEventListener('resize', () => { if (h.clientWidth !== width) fit(); });
});

// Фото на першому екрані піднімаємо так, щоб голова собаки була на рівні другого рядка заголовка («собака»)
(() => {
  const img = document.querySelector('.hero-photo'), pill = document.querySelector('.hero h1 > :nth-child(2)');
  if (!img || !pill) return;
  const DOG_HEAD = 0.34; // голова собаки — на 34% висоти фото (trainer-dog-*.webp)
  const align = () => {
    img.style.marginTop = '';
    if (getComputedStyle(img).gridColumnStart !== '2') return; // на телефоні фото під текстом
    const grid = img.parentElement, shift = grid.style.transform;
    grid.style.transform = ''; grid.style.animation = 'none'; // міряємо без зсуву паралаксу, інакше після resize посеред сторінки фото з'їде
    const p = pill.getBoundingClientRect(), r = img.getBoundingClientRect();
    const want = (p.top + p.height / 2) - (r.top + r.height * DOG_HEAD);
    const limit = img.closest('.hero').getBoundingClientRect().top + 16 - r.top; // не вище верху блока, інакше обрізає голову
    grid.style.transform = shift; grid.style.animation = '';
    img.style.marginTop = `${Math.min(0, Math.max(want, limit))}px`; // відступ, а не transform: блок під фото теж піднімається
  };
  align();
  img.addEventListener('load', align);
  document.fonts.ready.then(align);
  addEventListener('resize', align);
})();

// Хто просить менше руху — бачить нерухомий кадр замість відео
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const v = document.querySelector('.hero-photo video');
  v.autoplay = false; v.pause();
}

// Біжучий рядок: копій тексту стільки, щоб стрічка закривала весь екран без порожнечі.
// Рухаємо покадрово, як відгуки: CSS-анімацію Safari заморожує, поки сторінка прокручується
(() => {
  const track = document.querySelector('.ticker-track');
  if (!track) return;
  const phone = matchMedia('(max-width: 860px)');
  let w, x = 0, last, visible = false, running = false; // w — ширина однієї копії, на ній рух замикається
  const fill = () => {
    w = track.firstElementChild.getBoundingClientRect().width;
    while (track.children.length < Math.ceil(innerWidth / w) + 1) track.append(track.lastElementChild.cloneNode(true));
  };
  fill();
  document.fonts.ready.then(fill);
  addEventListener('resize', fill);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const tick = now => {
    x = (x - w / (phone.matches ? 23000 : 30000) * Math.min(now - last, 50)) % w; last = now; // одна копія за 30 с, на телефоні за 23
    track.style.transform = `translate3d(${x}px,0,0)`;
    if (visible) requestAnimationFrame(tick); else running = false;
  };
  new IntersectionObserver(([e]) => { // поза екраном не рахуємо
    visible = e.isIntersecting;
    if (visible && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
  }, { rootMargin: '200px 0px' }).observe(track.parentElement);
})();

// Паралакс першого екрана (заголовок, кнопки, фото): під час скролу він піднімається повільніше за сторінку
// (40% швидкості), а біжучий рядок і все нижче наїжджають на нього.
// Це запасний шлях для старих браузерів: нові рухають те саме через animation-timeline у style.css, без ривків
(() => {
  if (CSS.supports('animation-timeline: scroll()')) return;
  const grid = document.querySelector('.hero-grid');
  if (!grid || !document.querySelector('.hero-cover') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const h1 = grid.querySelector('h1'), btns = grid.querySelector('.actions'), pat = document.querySelector('.pat-layer');
  const phone = matchMedia('(max-width: 860px)'); // на телефоні (фото під текстом) паралаксу немає
  let queued = false;
  const move = () => {
    queued = false;
    if (phone.matches) { grid.style.transform = btns.style.transform = pat.style.transform = ''; return; }
    // візерунок «Наша школа» їде вдвічі повільніше за блок; 87 — висота плитки, тож зсув по колу без шва
    pat.style.transform = `translate3d(0,${scrollY * 0.5 % 87}px,0)`;
    const y = Math.min(scrollY, innerHeight * 1.5);   // нижче перший екран уже закритий — не рахуємо
    grid.style.transform = `translate3d(0,${y * 0.6}px,0)`;
    // кнопки підтягуються до заголовка, але не ближче ніж на 24px — щоб не наїжджали на «за місяць»
    const gap = btns.offsetTop - (h1.offsetTop + h1.offsetHeight) - 24;
    btns.style.transform = `translate3d(0,${-Math.min(y * 0.1, Math.max(0, gap))}px,0)`;
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(move); } }, { passive: true });
  phone.addEventListener('change', move);
  move();
})();

// Плашка в заголовку: при кожному наведенні (навіть мимохідь) гойдається один раз до кінця
(() => {
  const pill = document.querySelector('.hero h1 .pill');
  if (!pill) return;
  if (!matchMedia('(hover: none)').matches) pill.addEventListener('pointerenter', () => pill.classList.add('bounce')); // наведення є лише з мишею
  pill.addEventListener('animationend', () => pill.classList.remove('bounce'));
})();

// Слова заголовка й плашка ледь помітно ширяють, а коли курсор поруч — трохи тягнуться до нього.
// Рухаємо властивістю translate: поява (scale, rotate) і гойдання плашки (transform) їй не заважають
(() => {
  const h1 = document.querySelector('.hero h1');
  if (!h1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const FLOAT = .03, PULL = .14, NEAR = 170, LAG = 220; // розмах ширяння й притягання — в em заголовка; NEAR — з якої відстані тягне, px; LAG — плавність, мс
  const words = [...h1.children].map((el, i) => {
    const range = document.createRange(); range.selectNodeContents(el.firstChild); // сам span — на всю ширину, міряємо літери
    el.style.willChange = 'translate'; // інакше текст рухається стрибками по цілих пікселях
    return { el, range, i, x: 0, y: 0, px: 0, py: 0 };
  });
  let mouse = null, em = 0, power = 0, last = 0, raf = 0;
  const tick = now => {
    const dt = Math.min(now - last, 50), s = now / 1000; last = now;
    if (!h1.matches('.wait, .rising')) power = Math.min(1, power + dt / 1500); // починаємо плавно, коли заголовок уже з'явився
    const boxes = mouse && words.map(w => w.range.getBoundingClientRect()); // спершу всі заміри, потім рух
    words.forEach((w, i) => {
      let tx = 0, ty = 0;
      if (mouse) {
        const b = boxes[i], cx = b.left + b.width / 2 - w.x, cy = b.top + b.height / 2 - w.y, dx = mouse.x - cx, dy = mouse.y - cy;
        const far = Math.hypot(Math.max(0, Math.abs(dx) - b.width / 2), Math.max(0, Math.abs(dy) - b.height / 2));
        const k = Math.max(0, 1 - far / NEAR), pull = k * k * (3 - 2 * k) * PULL * em;
        tx = pull * dx / (b.width / 2 + NEAR); ty = pull * dy / (b.height / 2 + NEAR);
      }
      const e = 1 - Math.exp(-dt / LAG);
      w.px += (tx - w.px) * e; w.py += (ty - w.py) * e;
      w.x = power * (w.px + Math.sin(s * .7 + i * 2.1) * FLOAT * .3 * em);
      w.y = power * (w.py + Math.sin(s * (1.05 + i * .13) + i * 1.9) * FLOAT * em);
      w.el.style.translate = `${w.x.toFixed(2)}px ${w.y.toFixed(2)}px`;
    });
    raf = requestAnimationFrame(tick);
  };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  new ResizeObserver(() => { em = parseFloat(getComputedStyle(h1).fontSize); }).observe(h1);
  new IntersectionObserver(([e]) => { // поза екраном не рахуємо
    cancelAnimationFrame(raf); raf = 0;
    if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }).observe(h1);
})();

// Стрічки відгуків: пливуть самі, їх можна тягнути пальцем або мишею, з інерцією.
// Рухаємо покадрово (requestAnimationFrame): CSS-анімацію Safari заморожує, поки сторінка прокручується
// На телефоні ряд один: відгуки з другого йдуть у ньому слідом (на комп'ютері ці копії приховані)
{
  const [front, back] = document.querySelectorAll('.reviews .row'), own = front.children.length / 2;
  // навпаки, щоб два відгуки однієї людини не стояли поруч; друга половина ряду — повтор для безперервного руху
  const extra = repeat => [...back.children].slice(0, back.children.length / 2).reverse().map(c => {
    c = c.cloneNode(true);
    c.classList.add('phone-only');
    if (repeat) c.setAttribute('aria-hidden', 'true');
    return c;
  });
  front.children[own - 1].after(...extra(false));
  front.append(...extra(true));
}
document.querySelectorAll('.reviews .row').forEach(row => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // стоїть, гортається звичайною прокруткою
  const cards = [...row.children].slice(0, row.children.length / 2); // у розмітці кожна картка є двічі
  const dir = row.classList.contains('back') ? 1 : -1;
  let setW, speed, x = 0; // setW — ширина одного набору карток, на ній рух замикається; speed — px/мс
  const fill = () => {
    if (!row.offsetWidth) return; // на телефоні другий ряд прихований: ширина 0, і цикл нижче не закінчився б
    setW = cards.reduce((w, c) => w + (c.offsetWidth && c.offsetWidth + 20), 0); // 20 = gap у .row
    const n = Math.ceil(innerWidth / setW);
    speed = dir * n * setW / (dir > 0 ? 80000 : 70000) * (innerWidth > 860 ? 1 : .7); // на телефоні набір удвічі довший, тож .7 — це в 1,4 раза швидше
    while (row.children.length < cards.length * (n + 1)) {
      const c = row.children[row.children.length - cards.length].cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      row.append(c);
    }
  };
  fill();
  addEventListener('resize', fill);

  let lastX = null, lastT = 0, vel = 0, moved = false; // vel — px/мс
  const down = (px, t) => { lastX = px; lastT = t; vel = 0; moved = false; };
  const move = (px, t) => {
    if (lastX == null) return;
    const dx = px - lastX;
    if (!moved && Math.abs(dx) < 6) return; // дрібне тремтіння — ще не свайп
    moved = true;
    vel = 0.8 * (dx / Math.max(1, t - lastT)) + 0.2 * vel; // згладжено
    x += dx; lastX = px; lastT = t;
  };
  const end = () => {
    if (lastX == null) return;
    if (!moved || performance.now() - lastT > 100) vel = 0; // палець зупинився перед тим, як відпустити
    lastX = null; moved = false;
  };
  let visible = false, running = false, last;
  const tick = now => {
    const dt = Math.min(now - last, 50); last = now;
    if (setW && !moved) {
      x += (vel || speed) * dt;
      vel *= Math.pow(0.996, dt); // загасання ≈ за секунду
      if (Math.abs(vel) < 0.02) vel = 0;
    }
    if (setW) x = (x % setW - setW) % setW; // завжди від -setW до 0, тож порожнеч не буває
    row.style.transform = `translate3d(${x}px,0,0)`;
    if (visible) requestAnimationFrame(tick); else running = false;
  };
  new IntersectionObserver(([e]) => { // поза екраном не рахуємо
    visible = e.isIntersecting;
    if (visible && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
  }, { rootMargin: '200px 0px' }).observe(row.parentElement);

  if (matchMedia('(hover: none)').matches) { // телефон: пасивні touch-події, бо на pointer-події iPhone чекає відповіді сторінки, і прокрутка стрибає
    const opt = { passive: true };
    row.addEventListener('touchstart', e => down(e.touches[0].clientX, e.timeStamp), opt);
    row.addEventListener('touchmove', e => move(e.touches[0].clientX, e.timeStamp), opt);
    row.addEventListener('touchend', end, opt);
    row.addEventListener('touchcancel', end, opt);
  } else {
    row.addEventListener('pointerdown', e => { down(e.clientX, e.timeStamp); row.setPointerCapture(e.pointerId); });
    row.addEventListener('pointermove', e => move(e.clientX, e.timeStamp));
    row.addEventListener('pointerup', end);
    row.addEventListener('pointercancel', end);
  }
});

// Кнопка «Перевірити на подразники»: іконка робить оберт, м'яч кидають зліва з однієї з трьох висот, він б'ється об землю біля ніг тренера посередині екрана,
// ще кілька разів підстрибує, щоразу нижче, і зникає за правим краєм
(() => {
  const btn = document.querySelector('.ball-btn');
  if (!btn) return;
  const hero = btn.closest('.hero'), photo = hero.querySelector('.hero-photo'), ticker = hero.querySelector('.ticker');
  const pic = new Image(360, 360);
  pic.alt = '';
  // вантажимо, щойно курсор або фокус на кнопці: політ почнеться одразу, а телефон (кнопки немає) картинку не качає
  const load = () => { if (!pic.src) pic.src = BASE + 'img/ball.webp?v=2'; };
  btn.addEventListener('pointerenter', load);
  btn.addEventListener('focus', load);
  // Фізика в умовних одиницях: висота падіння = 1, прискорення = 1; UNIT — скільки секунд в одиниці часу (менше — швидше)
  const UNIT = 0.48, FALL = 1.19, HIT_X = 0.51; // FALL — час до першого удару; HIT_X — перший удар, частка ширини екрана
  const FROM = [1, 0.7, 0.4]; // висоти кидка: 1 — верх екрана, 0 — земля
  let from;
  // Політ — ланцюжок парабол: між ударами діє лише тяжіння, удар забирає частину швидкості, а земля закручує м'яч
  const throwBall = (width, r, from) => {
    const arcs = [];
    let t = 0, x = -r, h = from, v = FALL / 2 - from / FALL, vx = 0, a = 0, w = 4, hit = 0; // a — кут, w — оберти, hit — сила удару на початку дуги
    while (x < width + r) {
      const dur = v + Math.sqrt(v * v + 2 * h), first = !arcs.length;
      if (first) vx = (HIT_X * width + r) / dur;
      arcs.push({ t, x, h, v, vx, a, w, hit });
      const impact = dur - v;
      t += dur; x += vx * dur; a += w * dur; h = 0;
      hit = impact; v = impact * (first ? 0.62 : 0.72); // пружність: більше — вищий відскок
      vx *= first ? 0.46 / impact : 0.85; // пологий кидок менше гальмує об землю; без цього низький м'яч не докотиться до краю, і цикл не скінчиться
      w = vx / r; // після удару котиться без прослизання
    }
    const s = arcs[arcs.length - 1];
    return { arcs, end: s.t + (width + r - s.x) / s.vx };
  };
  const at = (arcs, t) => { // де м'яч у момент t
    const s = [...arcs].reverse().find(s => s.t <= t) || arcs[0], d = Math.max(0, t - s.t);
    return { x: s.x + s.vx * d, h: Math.max(0, s.h + s.v * d - d * d / 2), a: s.a + s.w * d, squash: s.hit * Math.exp(-d * UNIT / 0.035) };
  };
  btn.addEventListener('click', () => {
    load();
    // add: швидкі натискання додають оберти, а не смикають іконку на початок
    btn.firstElementChild.animate({ rotate: ['0deg', '360deg'] }, { duration: 700, easing: 'ease-out', composite: 'add' });
    const others = FROM.filter(h => h !== from); // двічі поспіль з одного місця не кидаємо
    from = others[Math.floor(Math.random() * others.length)];
    const size = Math.max(30, Math.min(54, innerWidth * 0.033)), width = hero.offsetWidth;
    const make = (cls, opacity) => {
      const el = document.createElement('div');
      el.className = cls; el.style.opacity = opacity;
      el.style.setProperty('--ball', size + 'px');
      if (cls !== 'ball-shadow') el.append(pic.cloneNode());
      return el;
    };
    const shadow = make('ball-shadow', 0), ball = make('ball', 1);
    const blur = [0.12, 0.2, 0.3].map(o => make('ball ball-blur', o)); // шлейф: на швидкості м'яч «змазаний», як на відео
    const all = [shadow, ...blur, ball];
    // земля — низ фото; якщо його закриває біжучий рядок (телефон) — верх рядка. 3% — прозорий край картинки
    const floor = Math.min(photo.getBoundingClientRect().bottom, ticker.getBoundingClientRect().top) - hero.getBoundingClientRect().top + size * 0.03;
    const drop = floor - size, { arcs, end } = throwBall(width, size / 2, from), start = performance.now();
    const put = (el, p) => {
      el.style.transform = `translate3d(${p.x - size / 2}px,${floor - size - p.h * drop}px,0) scale(${1 + p.squash * 0.12},${1 - p.squash * 0.18})`;
      el.firstElementChild.style.transform = `rotate(${p.a}rad)`;
    };
    const tick = now => {
      const sec = Math.max(0, now - start) / 1000, p = at(arcs, sec / UNIT);
      if (sec / UNIT > end) { all.forEach(el => el.remove()); return; }
      put(ball, p);
      blur.forEach((el, i) => put(el, at(arcs, Math.max(0, sec - 0.007 * (blur.length - i)) / UNIT)));
      shadow.style.transform = `translate3d(${p.x - size / 2}px,${floor - size * 0.1}px,0) scale(${1 + p.h})`;
      shadow.style.opacity = Math.max(0, 1 - p.h * 2.5);
      if (!ball.isConnected) hero.append(...all);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
})();

// умови програми: один пункт завжди відкритий; плавність — у style.css (.acc)
document.querySelectorAll('.acc').forEach(acc => acc.addEventListener('click', e => {
  const btn = e.target.closest('button'), item = btn && btn.closest('.item');
  if (!item || item.classList.contains('on')) return;
  const top = btn.getBoundingClientRect().top;
  acc.querySelectorAll('.item').forEach(i => {
    i.classList.toggle('on', i === item);
    i.querySelector('button').setAttribute('aria-expanded', i === item);
  });
  if (!matchMedia('(max-width:860px)').matches) return;
  // на телефоні натиснута назва плавно піднімається під шапку, щоб фото і текст було видно одразу. Поки пункт відкривається,
  // зсуваємо вміст, а прокрутку виправляємо один раз наприкінці: покадрову прокрутку iPhone виконує із запізненням, і назва стрибає
  const root = document.documentElement, main = acc.closest('main'), t0 = performance.now();
  const time = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 550, goal = document.querySelector('.top').getBoundingClientRect().bottom;
  let shift = 0, raf;
  const finish = () => {
    cancelAnimationFrame(raf);
    ['pointerdown', 'wheel'].forEach(t => removeEventListener(t, finish));
    main.style.translate = '';
    scrollBy({ top: -shift, behavior: 'instant' });
    root.style.overflowAnchor = '';
  };
  ['pointerdown', 'wheel'].forEach(t => addEventListener(t, finish, { passive: true })); // людина гортає чи тисне далі — відпускаємо
  root.style.overflowAnchor = 'none';
  (function hold() {
    const t = performance.now() - t0, p = Math.min(1, t / time);
    const ease = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
    shift += top + (goal - top) * ease - btn.getBoundingClientRect().top;
    if (t > time + 100) return finish(); // +100: висота пунктів (style.css) дограє трохи пізніше
    main.style.translate = `0 ${shift}px`;
    raf = requestAnimationFrame(hold);
  })();
}));

// «Умови програми» й «Живе в школі, як удома»: фото нахиляється в просторі — край під курсором іде вглиб, при натисканні глибше; на телефоні — під пальцем.
// Нахил спільний для всіх фото блока (--tilt у style.css), тож зміна фото посеред руху його не збиває
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('.acc, .rooms').forEach(block => {
  const HOVER = 8, PRESS = 13, STIFF = 170, DAMP = 17; // найбільший кут, градуси; пружина: менше DAMP — довше погойдується
  const s = { x: 0, y: 0, vx: 0, vy: 0 };
  let tx = 0, ty = 0, down = false, raf = 0, last = 0;
  const step = now => {
    const dt = Math.min((now - last) / 1000, 1 / 30) / 4; last = now;
    for (let i = 0; i < 4; i++) {
      s.vx += (STIFF * (tx - s.x) - DAMP * s.vx) * dt; s.x += s.vx * dt;
      s.vy += (STIFF * (ty - s.y) - DAMP * s.vy) * dt; s.y += s.vy * dt;
    }
    if (Math.abs(tx - s.x) + Math.abs(ty - s.y) + Math.abs(s.vx) + Math.abs(s.vy) < .02) {
      raf = 0;
      if (!tx && !ty) block.style.removeProperty('--tilt');
      return;
    }
    const far = 1 - .035 * Math.min(1, Math.hypot(s.x, s.y) / HOVER); // трохи відступає, щоб ближчий край не вилазив за рамку
    block.style.setProperty('--tilt', `perspective(1100px) rotateX(${s.x.toFixed(2)}deg) rotateY(${s.y.toFixed(2)}deg) scale(${far.toFixed(4)})`);
    raf = requestAnimationFrame(step);
  };
  const aim = e => {
    const img = block.querySelector('.on img, img.on'), box = img.offsetParent.getBoundingClientRect(); // рамка без нахилу: offset* його не враховує
    const x = (e.clientX - box.left - img.offsetLeft) / img.offsetWidth * 2 - 1, y = (e.clientY - box.top - img.offsetTop) / img.offsetHeight * 2 - 1;
    const over = Math.abs(x) <= 1 && Math.abs(y) <= 1 && (e.pointerType === 'mouse' || down), max = down ? PRESS : HOVER;
    tx = over ? -y * max : 0; ty = over ? x * max : 0;
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
  };
  const press = on => e => { down = on; aim(e); };
  block.addEventListener('pointermove', aim);
  block.addEventListener('pointerdown', press(true));
  ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => { if (down) press(false)(e); }));
  block.addEventListener('pointerleave', aim);
  block.addEventListener('dragstart', e => e.preventDefault()); // інакше браузер тягне копію фото
});

// Заголовок першого екрана й заголовки розділів: літери по черзі виїжджають знизу з розмиття, абзац під заголовком м'яко проявляється. Один раз.
// Сам текст лишається на місці прозорим, літери — окремий шар поверх: верстка, перенос рядків і читання вголос не змінюються
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const TIME = 1000, GAP = 40, MAX = 800;   // мс: рух літери, пауза між літерами, найбільше на всі паузи
  const items = document.querySelectorAll('main .big, main .lead:not(.hero-text .lead)');
  items.forEach(el => el.classList.add('wait'));
  const letters = h => {
    const box = h.getBoundingClientRect(), layer = document.createElement('span'), range = document.createRange(), out = [];
    const base = parseFloat(getComputedStyle(h).fontSize);
    layer.className = 'rise'; layer.setAttribute('aria-hidden', 'true');
    const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) for (let i = 0; i < n.length; i++) {
      if (!n.data[i].trim() || n.parentElement.closest('.pill')) continue;
      range.setStart(n, i); range.setEnd(n, i + 1);
      const r = range.getBoundingClientRect(), s = document.createElement('span');
      const em = parseFloat(getComputedStyle(n.parentElement).fontSize); // місця в em: якщо розмір заголовка зміниться посеред руху, літери зміняться разом із ним. Рядки можуть бути різного розміру
      s.textContent = n.data[i];
      s.style.cssText = `font-size:${em / base}em;left:${(r.left - box.left) / em}em;top:${(r.top - box.top) / em}em;line-height:${r.height / em}em;-webkit-text-fill-color:${getComputedStyle(n.parentElement).color}`;
      layer.append(s); out.push(s);
    }
    h.append(layer);
    return out;
  };
  // Плашка падає від глядача на своє місце: велика й розмита → різка, з розгоном, як справжнє падіння, і ледь пружинить
  const drop = (pill, delay) => {
    const FALL = 430, REST = 300, st = pill.style;
    st.webkitTextFillColor = getComputedStyle(pill).color; // сам заголовок поки прозорий
    st.position = 'relative'; st.zIndex = 1; st.opacity = 0;
    const t0 = performance.now() + delay;
    const step = now => {
      const t = now - t0, p = Math.max(0, Math.min(1, t / FALL)), far = 1 - p * p; // far: 1 біля глядача → 0 на місці
      const u = Math.max(0, Math.min(1, (t - FALL) / REST));
      st.scale = 1 / (1 - .7 * far) - .07 * Math.sin(Math.PI * u) * (1 - u);
      st.rotate = `${7 * far}deg`;
      st.filter = far > .01 ? `blur(${.16 * far}em)` : 'none';
      st.opacity = Math.min(1, p * 2.2);
      if (u < 1) requestAnimationFrame(step); else st.scale = st.rotate = st.filter = st.opacity = st.position = st.zIndex = '';
    };
    requestAnimationFrame(step);
  };
  // покадрово, а не CSS-анімацією: її Safari заморожує під час прокрутки
  const run = (n, paint, done, time = TIME) => {
    const gap = Math.min(GAP, MAX / n), t0 = performance.now();
    const step = now => {
      let busy = false;
      for (let i = 0; i < n; i++) {
        const p = Math.max(0, Math.min(1, (now - t0 - i * gap) / time));
        if (p < 1) busy = true;
        paint(i, (1 - p) ** 3);              // 1 → 0: скільки ще лишилось
      }
      busy ? requestAnimationFrame(step) : done();
    };
    requestAnimationFrame(step);
  };
  // Кнопки першого екрана й іконки соцмереж під ними: одна за одною піднімаються на своє місце, щойно впала плашка
  const lift = (btns, delay, gap, time) => btns.forEach((b, i) => {
    b.style.opacity = 0;
    setTimeout(() => run(1, (_, k) => { b.style.opacity = 1 - k; b.style.translate = `0 ${44 * k}px`; }, () => { b.style.opacity = b.style.translate = ''; }, time), delay + i * gap);
  });
  const show = el => {
    if (el.tagName === 'H1') {
      const late = getComputedStyle(el).opacity === '1'; // шрифти вантажились понад 3 с, заголовок уже показала страховка в style.css
      const btns = document.querySelectorAll('.hero .actions .btn'), icons = document.querySelectorAll('.hero .socials a');
      [el, ...btns, ...icons].forEach(x => x.classList.add('on'));
      if (late) { el.classList.remove('wait'); return; }
      lift(btns, 1020, 160);
      lift(icons, 1280, 60, 500); // іконки швидше за кнопки
    }
    if (el.matches('.lead')) {
      el.style.opacity = 0; el.classList.remove('wait');
      setTimeout(() => run(1, (i, k) => { el.style.opacity = 1 - k; }, () => { el.style.opacity = ''; }), 250);
      return;
    }
    const s = letters(el);
    el.classList.replace('wait', 'rising');
    const paint = (i, k) => { s[i].style.opacity = 1 - k; s[i].style.translate = `0 ${.55 * k}em`; s[i].style.filter = k > .01 ? `blur(${.17 * k}em)` : 'none'; };
    s.forEach((_, i) => paint(i, 1));
    const pill = el.querySelector('.pill');
    if (pill) drop(pill, s.length * GAP + 50);
    run(s.length, paint, () => {
      el.classList.remove('rising'); el.lastElementChild.remove();
      if (pill) pill.style.webkitTextFillColor = '';
    });
  };
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); show(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
  document.fonts.ready.then(() => items.forEach(el => io.observe(el)));
})();

// «Скільки коштує»: натиск на картку відкриває вікно з подробицями; закривають хрестик, клік повз вікно і кнопка запису
document.querySelector('.tariffs')?.addEventListener('click', e => {
  const dialog = e.target.closest('dialog');
  if (!dialog) {
    const next = !e.target.closest('a') && e.target.closest('.tariff')?.querySelector('dialog');
    if (next) { next.showModal(); next.focus(); } // інакше фокус і жовта рамка — на хрестику
  }
  else if (e.target === dialog || e.target.closest('.x, a')) dialog.close();
});

// Політика й оферта: посилання внизу сторінки відкривають вікно. Без скрипта і в новій вкладці — окрема сторінка
document.addEventListener('click', e => {
  const link = e.target.closest('[data-win]'), dialog = e.target.closest('#legal dialog');
  if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
    const next = document.getElementById(link.dataset.win);
    e.preventDefault(); next.showModal(); next.focus();
  }
  else if (dialog && (e.target === dialog || e.target.closest('.x'))) dialog.close();
});

// Ціни на телефоні: підсвічена картка, що перетинає середину екрана. У проміжку між картками світиться попередня, поза блоком — жодна
(() => {
  const grid = document.querySelector('.tariffs');
  if (!grid) return;
  const cards = [...grid.querySelectorAll('.tariff')];
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.target === grid ? !e.isIntersecting : e.isIntersecting) cards.forEach(c => c.classList.toggle('lit', c === e.target));
  }), { rootMargin: '-50% 0px -49% 0px' });
  [grid, ...cards].forEach(el => io.observe(el));
})();

// Карта в контактах: MapLibre малює безплатну OpenFreeMap (ключ не потрібен) у кольорах сайту. Вантажиться, коли до неї лишився екран.
// Комп'ютер: тягнути мишею, коліщатко гортає сторінку. Телефон: карту рухають два пальці, один гортає сторінку
(() => {
  const box = document.querySelector('.visit-map');
  if (!box) return;
  // кольори зняті з погодженої нерухомої карти
  const LAND='#182145', GREEN='#1E274B', WATER='#4B5478', ROAD='#8E96BD', STREET='#39426A', LANE='#29325A', TEXT='#E6EBFF', DIM='#AEB6DA', HALO='#0C1539';
  const lang=document.documentElement.lang, NAME=['coalesce',['get','name:'+lang],['get','name']], FONT=['Noto Sans Regular'];
  const src={source:'m'}, line=(id,layer,filter,color,width,extra={})=>({id,type:'line',...src,'source-layer':layer,filter,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':['interpolate',['exponential',1.5],['zoom'],...width],...extra}});
  const cls=(...a)=>['match',['get','class'],a,true,false], halo={'text-halo-color':HALO,'text-halo-width':1.4};
  const style={version:8,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
   sources:{m:{type:'vector',url:'https://tiles.openfreemap.org/planet'}},
   layers:[
    {id:'bg',type:'background',paint:{'background-color':LAND}},
    {id:'green',type:'fill',...src,'source-layer':'landcover',paint:{'fill-color':GREEN,'fill-antialias':false}},
    {id:'park',type:'fill',...src,'source-layer':'park',paint:{'fill-color':GREEN}},
    {id:'water',type:'fill',...src,'source-layer':'water',paint:{'fill-color':WATER}},
    line('river','waterway',['has','class'],WATER,[12,1,16,5]),
    {id:'house',type:'fill',...src,'source-layer':'building',minzoom:14,paint:{'fill-color':'#222B55'}},
    line('lane','transportation',cls('service','track','path'),LANE,[13,.6,17,4]),
    line('street','transportation',cls('minor'),STREET,[12,.8,17,9]),
    line('street2','transportation',cls('tertiary'),'#4B5583',[12,1.2,17,11]),
    line('rail','transportation',cls('rail'),STREET,[12,.8,17,2],{'line-dasharray':[4,3]}),
    line('road','transportation',cls('secondary'),ROAD,[12,2,14,5,17,14]),
    line('main','transportation',cls('primary','trunk','motorway'),ROAD,[12,2.4,14,6,17,16]),
    {id:'water-name',type:'symbol',...src,'source-layer':'water_name',layout:{'text-field':NAME,'text-font':FONT,'text-size':13,'text-max-width':8},paint:{'text-color':DIM,...halo}},
    {id:'river-name',type:'symbol',...src,'source-layer':'waterway',layout:{'symbol-placement':'line','text-field':NAME,'text-font':FONT,'text-size':12},paint:{'text-color':DIM,...halo}},
    {id:'street-name',type:'symbol',...src,'source-layer':'transportation_name',layout:{'symbol-placement':'line','text-field':NAME,'text-font':FONT,'text-size':13,'symbol-spacing':320},paint:{'text-color':TEXT,...halo}},
    {id:'poi',type:'symbol',...src,'source-layer':'poi',minzoom:13,filter:['all',['has','name'],['<=',['get','rank'],20],cls('grocery','shop','fuel','cafe','restaurant','fast_food','hospital','school','park','railway','attraction','lodging','college')],layout:{'icon-image':'dot','icon-allow-overlap':false,'text-field':NAME,'text-font':FONT,'text-size':12.5,'text-anchor':'left','text-offset':[.8,0],'text-justify':'left','text-max-width':9,'symbol-sort-key':['get','rank']},paint:{'text-color':DIM,...halo}},
    {id:'place',type:'symbol',...src,'source-layer':'place',filter:cls('city','town','village','suburb'),layout:{'text-field':NAME,'text-font':FONT,'text-size':16},paint:{'text-color':TEXT,...halo}}
   ]};
  const draw = () => {
    const phone = matchMedia('(max-width: 860px)').matches, school = [30.186701, 50.522994], pin = document.createElement('div');
    const map = new maplibregl.Map({
      container: box, style, center: school, zoom: phone ? 12.08 : 14, minZoom: 10, maxZoom: 18,
      cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: false },
      locale: {
        'Map.Title': box.getAttribute('aria-label'), 'Marker.Title': box.getAttribute('aria-label'),
        'CooperativeGesturesHandler.MobileHelpText': { uk: 'Рухайте карту двома пальцями', ru: 'Двигайте карту двумя пальцами', en: 'Use two fingers to move the map' }[lang]
      }
    });
    map.touchZoomRotate.disableRotation();
    map.on('styleimagemissing', e => { // кружечок біля назв місць
      if (e.id !== 'dot') return;
      const x = Object.assign(document.createElement('canvas'), { width: 28, height: 28 }).getContext('2d');
      [[14, HALO], [11, DIM], [4, HALO]].forEach(([radius, color]) => { x.fillStyle = color; x.beginPath(); x.arc(14, 14, radius, 0, 7); x.fill(); });
      map.addImage('dot', x.getImageData(0, 0, 28, 28), { pixelRatio: 2 });
    });
    pin.className = 'map-pin';
    new maplibregl.Marker({ element: pin, anchor: 'bottom' }).setLngLat(school).addTo(map);
    // телефон: посередині вся мітка, а не її кінчик. Комп'ютер: мітка на третині вільного місця від жовтої картки і трохи вище середини, як на скриншоті власника
    const card = box.previousElementSibling, center = () => {
      const left = card.offsetLeft + card.offsetWidth;
      map.setPadding(phone ? { top: pin.offsetHeight, right: 0, bottom: 0, left: 0 } : { top: 0, right: (box.offsetWidth - left) / 3, bottom: 32, left });
    };
    center();
    map.on('resize', center); // ширина картки залежить від ширини вікна
  };
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const cdn = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.0/dist/maplibre-gl';
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: cdn + '.css', crossOrigin: 'anonymous', integrity: 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK' });
    const js = Object.assign(document.createElement('script'), { src: cdn + '.js', crossOrigin: 'anonymous', integrity: 'sha384-5+cfbwT0iiub6VsQAdn6yz16nr6sDiQoHx6tm4O8OVYXHYOxcffFmCJBL0dgdvGp' });
    Promise.all([css, js].map(el => new Promise((ok, no) => { el.onload = ok; el.onerror = no; }))).then(draw, () => {}); // не завантажилось — лишаються адреса і кнопка маршруту
    document.head.append(css, js);
  }, { rootMargin: '800px 0px' }).observe(box);
})();
