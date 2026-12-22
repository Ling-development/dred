const BASE = document.currentScript.src.replace(/[^/]*$/, ''); // папка сайту
// Плавна прокрутка до розділів — лише після першого натискання. Якщо вона діє вже під час завантаження, а в адресі лишилось #contact,
// Safari після «Оновити» повертає людину на її місце й одразу везе до контактів
addEventListener('click', () => document.documentElement.classList.add('smooth'), { capture: true, once: true });

// список мов і меню закриваються кліком поза ними, клавішею Esc, а меню — ще й після вибору пункту
document.querySelectorAll('details.lang, details.menu').forEach(d => {
  document.addEventListener('click', e => { if (!d.contains(e.target)) d.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); } });
  d.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => { d.open = false; }));
});
// «Наша школа»: назва зони перемотує стрічку до її першого фото, стрілки — на одне фото
(() => {
  const tour = document.querySelector('.tour');
  if (!tour) return;
  const film = tour.querySelector('.tour-film'), figs = [...film.children], tabs = [...tour.querySelectorAll('.tour-tabs button')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // відстань від лівого краю стрічки до фото: 0 — фото стоїть на своєму місці
  const dist = f => f.getBoundingClientRect().left - film.getBoundingClientRect().left - parseFloat(getComputedStyle(film).paddingLeft);
  const nearest = () => figs.reduce((a, b) => Math.abs(dist(b)) < Math.abs(dist(a)) ? b : a);
  // М'який рух: пружина без відскоку. Швидкість зберігається, тож другий клік посеред руху не дає ривка.
  // На час руху прилипання вимкнене, інакше браузер смикає стрічку до найближчого фото
  let soft = 5.5;                         // менше — повільніше й м'якше; далекі переходи м'якші
  let raf = 0, x = 0, v = 0, goal = null, held = false, idle = 0;
  const glide = now => {
    let last = now;
    const step = t => {
      const dt = Math.min(t - last, 50) / 1000; last = t;
      const d = x - goal, c = v + soft * d, e = Math.exp(-soft * dt);
      x = goal + (d + c * dt) * e; v = (v - soft * c * dt) * e;
      if (Math.abs(x - goal) < .4 && Math.abs(v) < 8) { film.scrollLeft = goal; raf = 0; goal = null; v = 0; film.style.scrollSnapType = ''; return; }
      film.scrollLeft = x; raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  const go = f => {
    if (!f) return;
    const i = figs.indexOf(f);
    figs.slice(Math.max(0, i - 1), i + 3).forEach(g => { g.firstElementChild.loading = 'eager'; }); // сусідні фото — заздалегідь
    const to = Math.max(0, Math.min(film.scrollWidth - film.clientWidth, film.scrollLeft + dist(f)));
    if (reduce.matches) { film.scrollTo({ left: to, behavior: 'instant' }); return; }
    clearTimeout(idle);
    if (!raf) { x = film.scrollLeft; v = 0; }
    goal = to; soft = Math.abs(to - film.scrollLeft) > film.clientWidth * 1.5 ? 4 : 5.5; film.style.scrollSnapType = 'none';
    if (!raf) glide(performance.now());
  };
  // людина сама взялася за стрічку посеред руху: зупиняємось, а коли відпустить — м'яко доводимо до найближчого фото
  const settle = () => { clearTimeout(idle); if (!raf && !held && film.style.scrollSnapType) idle = setTimeout(() => go(nearest()), 160); };
  const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; goal = null; } settle(); };
  film.addEventListener('wheel', stop, { passive: true });
  film.addEventListener('touchstart', () => { held = true; stop(); }, { passive: true });
  ['touchend', 'touchcancel'].forEach(n => film.addEventListener(n, () => { held = false; settle(); }, { passive: true }));
  film.addEventListener('scroll', () => {
    const atEnd = film.scrollLeft + film.clientWidth >= film.scrollWidth - 2;
    const cur = atEnd ? figs.at(-1) : nearest();
    settle();
    tabs.forEach((b, z) => z === +cur.dataset.zone ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  }, { passive: true });
  tabs.forEach((b, z) => b.addEventListener('click', () => go(figs.find(f => +f.dataset.zone === z))));
  const [prev, next] = tour.querySelectorAll('.tour-arrows button');
  // посеред руху рахуємо від фото, до якого стрічка вже їде: швидкі кліки не губляться
  const left = () => goal == null ? 0 : goal - film.scrollLeft;
  prev.addEventListener('click', () => go(figs.findLast(f => dist(f) < left() - 2)));
  next.addEventListener('click', () => go(figs.find(f => dist(f) > left() + 2)));
})();

// «Живе в школі, як удома»: фото номерів змінюються самі, поки блок на екрані й на фото не навели курсор
(() => {
  const box = document.querySelector('.rooms');
  if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const swap = () => {
    if (document.hidden || box.matches(':hover')) return;
    const cur = box.querySelector('.on'), next = cur.nextElementSibling || box.firstElementChild;
    next.decode().then(() => { cur.classList.remove('on'); next.classList.add('on'); }, () => {}); // ще не завантажилось — лишаємо поточне
  };
  let timer;
  new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting) timer = setInterval(swap, 4500); }, { threshold: .3 }).observe(box);
})();

// «Часті питання»: відповідь плавно розгортається і згортається. Повторний клік посеред руху повертає його з того ж місця
document.querySelectorAll('.faq details').forEach(d => {
  const [sum, text] = d.children;
  let moves = [];
  sum.addEventListener('click', e => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    const opening = !d.open || d.classList.contains('closing');
    const from = d.getBoundingClientRect().height, seen = d.open ? getComputedStyle(text).opacity : 0;
    moves.forEach(a => a.cancel());
    d.open = true; // поки згортається, відповідь ще має бути видно
    d.classList.toggle('closing', !opening);
    d.style.overflow = 'hidden';
    const to = (opening ? d : sum).getBoundingClientRect().height;
    const how = { duration: 450, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' };
    moves = [d.animate({ height: [`${from}px`, `${to}px`] }, how), text.animate({ opacity: [seen, +opening] }, how)];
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
  let width;
  const fit = () => {
    width = h.clientWidth;
    h.style.fontSize = '100px';
    const range = document.createRange();
    // перерахунок може трапитись посеред появи: шар літер .rise не рахуємо, а плашку, що падає, міряємо без її збільшення
    const lines = [...h.children].filter(s => !s.matches('.rise')), moving = lines.map(s => [s.style.scale, s.style.rotate]);
    lines.forEach(s => { s.style.scale = s.style.rotate = 'none'; });
    const widest = Math.max(...lines.map(s => { range.selectNodeContents(s.firstChild); const cs = getComputedStyle(s); return range.getBoundingClientRect().width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight); }));
    lines.forEach((s, i) => { [s.style.scale, s.style.rotate] = moving[i]; });
    const size = 100 * width / widest;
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
    x = (x - w / 30000 * Math.min(now - last, 50)) % w; last = now; // одна копія за 30 с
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
  // і сама гойдається раз на 3 секунди, щоб привернути увагу
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => pill.classList.add('bounce'), 3000);
})();

// Стрічки відгуків: пливуть самі, їх можна тягнути пальцем або мишею, з інерцією.
// Рухаємо покадрово (requestAnimationFrame): CSS-анімацію Safari заморожує, поки сторінка прокручується
document.querySelectorAll('.reviews .row').forEach(row => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // стоїть, гортається звичайною прокруткою
  const cards = [...row.children].slice(0, row.children.length / 2); // у розмітці кожна картка є двічі
  const dir = row.classList.contains('back') ? 1 : -1;
  let setW, speed, x = 0; // setW — ширина одного набору карток, на ній рух замикається; speed — px/мс
  const fill = () => {
    setW = cards.reduce((w, c) => w + c.offsetWidth + 20, 0); // 20 = gap у .row
    const n = Math.ceil(innerWidth / setW);
    speed = dir * n * setW / (dir > 0 ? 80000 : 70000);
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
    if (!moved) {
      x += (vel || speed) * dt;
      vel *= Math.pow(0.996, dt); // загасання ≈ за секунду
      if (Math.abs(vel) < 0.02) vel = 0;
    }
    x = (x % setW - setW) % setW; // завжди від -setW до 0, тож порожнеч не буває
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

// Кнопка «Перевірити на подразники»: м'яч кидають зліва згори, він б'ється об землю біля ніг тренера посередині екрана,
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
  const UNIT = 0.48, THROW = 0.245, HIT_X = 0.51; // THROW — початкова швидкість униз; HIT_X — перший удар, частка ширини екрана
  // Політ — ланцюжок парабол: між ударами діє лише тяжіння, удар забирає частину швидкості, а земля закручує м'яч
  const throwBall = (width, r) => {
    const arcs = [];
    let t = 0, x = -r, h = 1, v = -THROW, vx = 0, a = 0, w = 4, hit = 0; // a — кут, w — оберти, hit — сила удару на початку дуги
    while (x < width + r) {
      const dur = v + Math.sqrt(v * v + 2 * h), first = !arcs.length;
      if (first) vx = (HIT_X * width + r) / dur;
      arcs.push({ t, x, h, v, vx, a, w, hit });
      const impact = dur - v;
      t += dur; x += vx * dur; a += w * dur; h = 0;
      hit = impact; v = impact * (first ? 0.62 : 0.72); // пружність: більше — вищий відскок
      vx *= first ? 0.32 : 0.85;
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
    const drop = floor - size, { arcs, end } = throwBall(width, size / 2), start = performance.now();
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

// Заголовок першого екрана й заголовки розділів: літери по черзі виїжджають знизу з розмиття, абзац під заголовком м'яко проявляється. Один раз.
// Сам текст лишається на місці прозорим, літери — окремий шар поверх: верстка, перенос рядків і читання вголос не змінюються
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const TIME = 1000, GAP = 40, MAX = 800;   // мс: рух літери, пауза між літерами, найбільше на всі паузи
  const items = document.querySelectorAll('main .big, main .lead:not(.hero-text .lead)');
  items.forEach(el => el.classList.add('wait'));
  const letters = h => {
    const box = h.getBoundingClientRect(), layer = document.createElement('span'), range = document.createRange(), out = [];
    const em = parseFloat(getComputedStyle(h).fontSize); // місця в em: якщо розмір заголовка зміниться посеред руху, літери зміняться разом із ним
    layer.className = 'rise'; layer.setAttribute('aria-hidden', 'true');
    const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) for (let i = 0; i < n.length; i++) {
      if (!n.data[i].trim() || n.parentElement.closest('.pill')) continue;
      range.setStart(n, i); range.setEnd(n, i + 1);
      const r = range.getBoundingClientRect(), s = document.createElement('span');
      s.textContent = n.data[i];
      s.style.cssText = `left:${(r.left - box.left) / em}em;top:${(r.top - box.top) / em}em;line-height:${r.height / em}em;-webkit-text-fill-color:${getComputedStyle(n.parentElement).color}`;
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
  const run = (n, paint, done) => {
    const gap = Math.min(GAP, MAX / n), t0 = performance.now();
    const step = now => {
      let busy = false;
      for (let i = 0; i < n; i++) {
        const p = Math.max(0, Math.min(1, (now - t0 - i * gap) / TIME));
        if (p < 1) busy = true;
        paint(i, (1 - p) ** 3);              // 1 → 0: скільки ще лишилось
      }
      busy ? requestAnimationFrame(step) : done();
    };
    requestAnimationFrame(step);
  };
  // Кнопки першого екрана й іконки соцмереж під ними: одна за одною піднімаються на своє місце, щойно впала плашка
  const lift = (btns, delay) => btns.forEach((b, i) => {
    b.style.opacity = 0;
    setTimeout(() => run(1, (_, k) => { b.style.opacity = 1 - k; b.style.translate = `0 ${44 * k}px`; }, () => { b.style.opacity = b.style.translate = ''; }), delay + i * 160);
  });
  const show = el => {
    if (el.tagName === 'H1') {
      const late = getComputedStyle(el).opacity === '1'; // шрифти вантажились понад 3 с, заголовок уже показала страховка в style.css
      const btns = document.querySelectorAll('.hero .actions .btn, .hero .socials a');
      [el, ...btns].forEach(x => x.classList.add('on'));
      if (late) { el.classList.remove('wait'); return; }
      lift(btns, 1020);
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

  // «Умови програми»: фото виїжджає знизу збоку, нахилене, і вирівнюється. Далі, між пунктами, — звичайна зміна фото
  const photo = document.querySelector('.acc .on img');
  if (!photo) return;
  const st = photo.style, clip = photo.parentElement.style;   // на телефоні цей блок обрізав би нахилені кути
  const sec = photo.closest('section').style;                 // а кут, що виліз за край екрана, не має розширювати сторінку
  st.opacity = 0; st.transition = 'none';
  new IntersectionObserver(([e], self) => {
    if (!e.isIntersecting) return;
    self.disconnect();
    photo.decode().catch(() => {}).then(() => {
      clip.overflow = 'visible'; sec.overflowX = 'clip';
      const low = innerWidth > 860 ? 36 : 16;                 // на телефоні під фото одразу текст: не заїжджаємо на нього
      run(1, (_, k) => { st.opacity = Math.min(1, (1 - k) * 1.3); st.translate = `${12 * k}% ${low * k}%`; st.rotate = `${20 * k}deg`; },
        () => { st.opacity = st.translate = st.rotate = st.transition = clip.overflow = sec.overflowX = ''; });
    });
  }, { threshold: .2 }).observe(photo);
})();
