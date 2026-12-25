/* Source Code reading chrome: native links, local table scrolling, one scroll frame. */
(() => {
  const root = document.documentElement;
  const nav = document.querySelector('.top-nav');
  const rail = document.querySelector('.chapter-rail');
  const header = document.querySelector('.topbar');
  const main = document.getElementById('main-content');
  const shifts = rail.querySelectorAll('.nav-shift');
  const navLinks = [...nav.querySelectorAll('a[href^="#"]')];
  const sections = navLinks.map(link => document.querySelector(link.hash));
  const resume = document.getElementById('resume-reading');
  const progressKey = 'psyverse.lastChapter';
  function showResume() {
    try {
      const saved = localStorage.getItem(progressKey);
      const index = sections.findIndex(section =>
        saved === '#' + section.id || saved === section.querySelector('.chapter-title-link')?.getAttribute('href')
      );
      resume.hidden = index < 0;
      if (index >= 0) {
        resume.href = saved;
        resume.querySelector('b').textContent = String(index + 1).padStart(2, '0');
      }
    } catch { /* Reading also works with storage disabled. */ }
  }
  showResume();
  addEventListener('pageshow', showResume);
  addEventListener('storage', event => {
    if (!event.key || event.key === progressKey) showResume();
  });
  const guide = document.getElementById('contents');
  guide.addEventListener('toggle', measure);
  document.querySelectorAll('a[href="#contents"]').forEach(link => {
    link.addEventListener('click', () => { guide.open = true; });
  });
  if (location.hash === '#contents') guide.open = true;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const behavior = () => reduce.matches ? 'instant' : 'smooth';
  const bar = document.createElement('div');
  bar.className = 'reading-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);
  const tools = document.createElement('nav');
  tools.className = 'reading-tools edition';
  tools.setAttribute('aria-label', '章节阅读导航 / Chapter navigation');
  tools.innerHTML = '<a class="reading-prev"><span class="cn">上一章</span><span class="en">Previous</span></a><span class="reading-current"></span><a class="reading-next"><span class="cn">下一章</span><span class="en">Next</span></a>';
  document.body.append(tools);
  const prev = tools.querySelector('.reading-prev');
  const next = tools.querySelector('.reading-next');
  const current = tools.querySelector('.reading-current');
  let active = -1, offsets = [], pending = false, needsMeasure = true, measuredHeight = 0;
  const scrollers = [...document.querySelectorAll('.reading-scroll')].map(region => {
    const hint = document.createElement('div');
    hint.className = 'overflow-hint edition';
    hint.innerHTML = '<button type="button" aria-label="向左查看表格 / Scroll table left">←</button><span class="cn">横向滑动查看完整内容</span><span class="en">Scroll to explore the full table</span><button type="button" aria-label="向右查看表格 / Scroll table right">→</button>';
    region.before(hint);
    const buttons = hint.querySelectorAll('button');
    buttons.forEach((button, index) => button.addEventListener('click', () => {
      const cell = region.querySelector('td, .matrix9-cell, .m12-cell');
      const step = cell ? cell.getBoundingClientRect().width : region.clientWidth * .75;
      region.scrollBy({ left: step * (index ? 1 : -1), behavior: behavior() });
    }));
    return { region, hint };
  });
  function navBounds() {
    const left = nav.scrollLeft, limit = nav.scrollWidth - nav.clientWidth;
    shifts[0].disabled = left < 3;
    shifts[1].disabled = left >= limit - 3;
  }
  shifts.forEach(button => {
    button.addEventListener('click', () => nav.scrollBy({ left: nav.clientWidth * .7 * Number(button.dataset.shift), behavior: behavior() }));
  });
  nav.addEventListener('scroll', navBounds, { passive: true });
  function centerChapter(index) {
    if (nav.contains(document.activeElement) || !rail.classList.contains('has-overflow')) return;
    const link = navLinks[index];
    nav.scrollTo({ left: link.offsetLeft - nav.offsetLeft - (nav.clientWidth - link.clientWidth) / 2, behavior: behavior() });
  }
  function selectChapter(index) {
    if (index === active) return;
    navLinks[active]?.removeAttribute('aria-current');
    active = index;
    navLinks[index].setAttribute('aria-current', 'location');
    centerChapter(index);
    current.textContent = `${String(index + 1).padStart(2, '0')} / 16`;
    prev.href = `#${sections[Math.max(0, index - 1)].id}`;
    next.href = index === sections.length - 1 ? '/visions' : `#${sections[index + 1].id}`;
    next.querySelector('.cn').textContent = index === sections.length - 1 ? '阅读全文' : '下一章';
    next.querySelector('.en').textContent = index === sections.length - 1 ? 'Read more' : 'Next';
    tools.classList.toggle('visible', index > 0);
    tools.inert = index === 0;
    tools.setAttribute('aria-hidden', String(index === 0));
  }
  let saveTimer;
  let readingChapter = '';
  function saveChapter() {
    if (!readingChapter) return;
    try {
      localStorage.setItem(progressKey, readingChapter);
      showResume();
    } catch { /* Storage can be unavailable. */ }
  }
  addEventListener('pagehide', () => {
    clearTimeout(saveTimer);
    if (saveTimer) saveChapter();
    saveTimer = 0;
  });
  function update() {
    pending = false;
    const changed = needsMeasure;
    if (changed) {
      needsMeasure = false;
      // Resolve overflow before reading the section positions. A visible hint moves later chapters.
      const hideHints = scrollers.map(({region}) => region.scrollWidth <= region.clientWidth + 4);
      const overflow = nav.scrollWidth > rail.clientWidth + 4;
      scrollers.forEach(({hint}, i) => { hint.hidden = hideHints[i]; });
      rail.classList.toggle('has-overflow', overflow);
      offsets = sections.map(section => section.getBoundingClientRect().top + scrollY);
      measuredHeight = main.offsetHeight;
      navBounds();
    }
    const height = root.scrollHeight - innerHeight;
    const readingLine = scrollY + header.offsetHeight + 130;
    bar.style.transform = `scaleX(${height > 0 ? Math.max(0, Math.min(1, scrollY / height)) : 0})`;
    let index = 0;
    for (let i = 1; i < offsets.length; i++) {
      if (offsets[i] <= readingLine) index = i;
      else break;
    }
    const chapter = readingLine >= offsets[0] ? navLinks[index].hash : '';
    if (chapter !== readingChapter) {
      clearTimeout(saveTimer);
      readingChapter = chapter;
      saveTimer = chapter ? setTimeout(() => {
        saveTimer = 0;
        saveChapter();
      }, 700) : 0;
    }
    if (changed && active === index) centerChapter(index);
    else selectChapter(index);
  }
  function schedule() {
    if (!pending) { pending = true; requestAnimationFrame(update); }
  }
  function measure() {
    needsMeasure = true;
    schedule();
  }
  addEventListener('scroll', schedule, { passive:true });
  // Cover controls, table tabs and delayed fonts can move later chapter headings.
  if ('ResizeObserver' in window) new ResizeObserver(() => {
    if (main.offsetHeight !== measuredHeight) measure();
  }).observe(main);
  addEventListener('resize', measure, { passive:true });
  new MutationObserver(measure).observe(root, { attributes:true, attributeFilter:['data-lang'] });
  document.fonts?.addEventListener('loadingdone', measure);
  measure();
})();
