/**
 * staggered-menu.js
 * Turns the existing .sidebar into a StaggeredMenu overlay.
 *
 * On init:
 *   1. Builds the StaggeredMenu wrapper (prelayers + header + panel)
 *   2. Moves the existing .sidebar element OUT of the layout grid and INTO the panel
 *   3. Dashboard JS (animateNumber, setFilter, etc.) still works — same IDs, same elements
 *
 * Trigger:  window.toggleSidebar()  — called from topbar hamburger button OR
 *           the built-in MENU/CLOSE toggle in the top-right corner of the wrapper.
 */
(function () {
  'use strict';

  /* ── Config ────────────────────────────────────────────────────────────── */
  const CFG = {
    position:          'left',      // slides in from left (natural sidebar position)
    colors:            ['#B497CF', '#5227FF'],
    accent:            '#5227FF',
    logoUrl:           'logo.png',
    menuBtnColor:      '#ffffff',
    openBtnColor:      '#ffffff',
    changeColorOnOpen: true,
  };

  /* ── State ─────────────────────────────────────────────────────────────── */
  let isOpen = false, busy = false;
  let openTl = null, closeTween = null, spinTween = null, colorTween = null, textAnim = null;

  /* ── DOM refs ──────────────────────────────────────────────────────────── */
  let wrapper, panel, preContainer, preLayerEls = [], plusH, plusV, iconEl, textInner, toggleBtn;
  let hamburgerBtn = null;  /* topbar ☰ button — gets .is-open toggle */

  /* ── Build wrapper shell (panel content comes from moved .sidebar) ──────── */
  function buildDOM() {
    const raw = CFG.colors.slice(0, 4);
    const arr = [...raw];
    if (arr.length >= 3) arr.splice(Math.floor(arr.length / 2), 1);

    wrapper = document.createElement('div');
    wrapper.className = 'staggered-menu-wrapper fixed-wrapper';
    wrapper.setAttribute('data-position', CFG.position);
    wrapper.style.setProperty('--sm-accent', CFG.accent);

    wrapper.innerHTML = `
      <!-- Prelayers: colored sheets that animate before the panel -->
      <div class="sm-prelayers" aria-hidden="true">
        ${arr.map(c => `<div class="sm-prelayer" style="background:${c}"></div>`).join('')}
      </div>

      <!-- Floating toggle button (top-right corner) -->
      <header class="staggered-menu-header" aria-label="Sidebar navigation">
        <button class="sm-toggle" type="button"
                aria-label="Open sidebar" aria-expanded="false"
                aria-controls="staggered-menu-panel">
          <span class="sm-toggle-textWrap" aria-hidden="true">
            <span class="sm-toggle-textInner">
              <span class="sm-toggle-line">Menu</span>
              <span class="sm-toggle-line">Close</span>
            </span>
          </span>
          <span class="sm-icon" aria-hidden="true">
            <span class="sm-icon-line sm-icon-h"></span>
            <span class="sm-icon-line sm-icon-line-v sm-icon-v"></span>
          </span>
        </button>
      </header>

      <!-- Slide-in panel — .sidebar will be moved here -->
      <aside id="staggered-menu-panel" class="staggered-menu-panel" aria-hidden="true">
        <div class="sm-panel-inner"></div>
      </aside>`;

    /* Insert as first child so z-index stacking is correct */
    document.body.insertBefore(wrapper, document.body.firstChild);

    /* Cache refs */
    preContainer = wrapper.querySelector('.sm-prelayers');
    panel        = wrapper.querySelector('.staggered-menu-panel');
    preLayerEls  = [...preContainer.querySelectorAll('.sm-prelayer')];
    toggleBtn    = wrapper.querySelector('.sm-toggle');
    iconEl       = wrapper.querySelector('.sm-icon');
    plusH        = wrapper.querySelector('.sm-icon-h');
    plusV        = wrapper.querySelector('.sm-icon-v');
    textInner    = wrapper.querySelector('.sm-toggle-textInner');
  }

  /* ── Move existing .sidebar into the panel ─────────────────────────────── */
  function moveSidebar() {
    const sidebar = document.querySelector('.layout .sidebar');
    if (!sidebar) return;

    /* Detach from layout — layout collapses to single column automatically */
    const panelInner = panel.querySelector('.sm-panel-inner');
    panelInner.appendChild(sidebar);

    /* The sidebar will be animated as a unit — no sticky/positioning needed */
    sidebar.classList.add('sm-sidebar-guest');
  }

  /* ── GSAP initial state ─────────────────────────────────────────────────── */
  function initGSAP() {
    const off = CFG.position === 'left' ? -100 : 100;
    gsap.set([panel, ...preLayerEls], { xPercent: off, opacity: 1 });
    gsap.set(preContainer, { xPercent: 0, opacity: 1 });
    gsap.set(plusH,   { transformOrigin: '50% 50%', rotate: 0 });
    gsap.set(plusV,   { transformOrigin: '50% 50%', rotate: 90 });
    gsap.set(iconEl,  { rotate: 0, transformOrigin: '50% 50%' });
    gsap.set(textInner, { yPercent: 0 });
    gsap.set(toggleBtn, { color: CFG.menuBtnColor });

    /* Hide the sidebar content until the panel opens */
    const sidebar = panel.querySelector('.sidebar');
    if (sidebar) gsap.set(sidebar, { opacity: 0, y: 16 });
  }

  /* ── Build open timeline ────────────────────────────────────────────────── */
  function buildOpenTl() {
    openTl?.kill();
    closeTween?.kill();
    closeTween = null;

    const off     = CFG.position === 'left' ? -100 : 100;
    const sidebar = panel.querySelector('.sidebar');
    const tl      = gsap.timeline({ paused: true });

    /* Prelayer stagger */
    preLayerEls.forEach((el, i) => {
      tl.fromTo(el, { xPercent: off }, { xPercent: 0, duration: 0.5, ease: 'power4.out' }, i * 0.07);
    });

    const lastAt   = preLayerEls.length > 0 ? (preLayerEls.length - 1) * 0.07 : 0;
    const panelAt  = lastAt + (preLayerEls.length ? 0.08 : 0);
    const panelDur = 0.6;

    /* Panel slides in */
    tl.fromTo(panel, { xPercent: off }, { xPercent: 0, duration: panelDur, ease: 'power4.out' }, panelAt);

    /* Sidebar content fades up after panel arrives */
    if (sidebar) {
      tl.to(sidebar, {
        opacity: 1, y: 0, duration: 0.45, ease: 'power2.out'
      }, panelAt + panelDur * 0.35);

      /* Stagger the individual sidebar sections slightly */
      const sections = [...sidebar.querySelectorAll('.sidebar-section')];
      if (sections.length) {
        gsap.set(sections, { opacity: 0, x: -12 });
        tl.to(sections, {
          opacity: 1, x: 0, duration: 0.4, ease: 'power2.out',
          stagger: { each: 0.07, from: 'start' }
        }, panelAt + panelDur * 0.45);
      }
    }

    openTl = tl;
    return tl;
  }

  /* ── playOpen / playClose ───────────────────────────────────────────────── */
  function playOpen() {
    if (busy) return;
    busy = true;
    const tl = buildOpenTl();
    tl.eventCallback('onComplete', () => { busy = false; });
    tl.play(0);
  }

  function playClose() {
    openTl?.kill();
    openTl = null;
    const off = CFG.position === 'left' ? -100 : 100;
    closeTween?.kill();

    /* Reset sidebar sections before close */
    const sidebar = panel.querySelector('.sidebar');
    const sections = sidebar ? [...sidebar.querySelectorAll('.sidebar-section')] : [];

    closeTween = gsap.to([...preLayerEls, panel], {
      xPercent: off, duration: 0.32, ease: 'power3.in', overwrite: 'auto',
      onComplete: () => {
        if (sidebar) gsap.set(sidebar, { opacity: 0, y: 16 });
        if (sections.length) gsap.set(sections, { opacity: 0, x: -12 });
        busy = false;
      }
    });
  }

  /* ── Icon / color / text animations ────────────────────────────────────── */
  function animIcon(opening) {
    spinTween?.kill();
    spinTween = opening
      ? gsap.to(iconEl, { rotate: 225, duration: 0.8,  ease: 'power4.out',   overwrite: 'auto' })
      : gsap.to(iconEl, { rotate: 0,   duration: 0.35, ease: 'power3.inOut', overwrite: 'auto' });
  }

  function animColor(opening) {
    if (!toggleBtn) return;
    colorTween?.kill();
    if (CFG.changeColorOnOpen) {
      colorTween = gsap.to(toggleBtn, {
        color: opening ? CFG.openBtnColor : CFG.menuBtnColor,
        delay: 0.18, duration: 0.3, ease: 'power2.out'
      });
    }
  }

  function animText(opening) {
    textAnim?.kill();
    const curr = opening ? 'Menu' : 'Close';
    const seq  = [curr];
    let last   = curr;
    for (let i = 0; i < 3; i++) {
      last = last === 'Menu' ? 'Close' : 'Menu';
      seq.push(last);
    }
    const tgt = opening ? 'Close' : 'Menu';
    if (last !== tgt) seq.push(tgt);
    seq.push(tgt);

    textInner.innerHTML = seq.map(l => `<span class="sm-toggle-line">${l}</span>`).join('');
    gsap.set(textInner, { yPercent: 0 });
    const finalShift = ((seq.length - 1) / seq.length) * 100;
    textAnim = gsap.to(textInner, {
      yPercent: -finalShift,
      duration: 0.5 + seq.length * 0.07,
      ease: 'power4.out'
    });
  }

  /* ── Toggle / close ─────────────────────────────────────────────────────── */
  function toggle() {
    isOpen = !isOpen;
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    toggleBtn.setAttribute('aria-label', isOpen ? 'Close sidebar' : 'Open sidebar');
    panel.setAttribute('aria-hidden', String(!isOpen));
    isOpen ? wrapper.setAttribute('data-open', '') : wrapper.removeAttribute('data-open');
    hamburgerBtn?.classList.toggle('is-open', isOpen);
    if (isOpen) playOpen(); else playClose();
    animIcon(isOpen);
    animColor(isOpen);
    animText(isOpen);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    toggleBtn.setAttribute('aria-expanded', 'false');
    toggleBtn.setAttribute('aria-label', 'Open sidebar');
    panel.setAttribute('aria-hidden', 'true');
    wrapper.removeAttribute('data-open');
    hamburgerBtn?.classList.remove('is-open');
    playClose();
    animIcon(false);
    animColor(false);
    animText(false);
  }

  /* ── Events ─────────────────────────────────────────────────────────────── */
  function setupEvents() {
    toggleBtn.addEventListener('click', toggle);

    /* Find the topbar hamburger button */
    hamburgerBtn = document.querySelector('.topbar-menu-btn');

    /* Click-away to close */
    document.addEventListener('mousedown', e => {
      if (isOpen && !panel.contains(e.target) && !toggleBtn.contains(e.target)) close();
    });

    /* Expose globally for topbar hamburger or any external trigger */
    window.toggleSidebar = toggle;
    window.closeSidebar  = close;
  }

  /* ── Boot ───────────────────────────────────────────────────────────────── */
  function init() {
    buildDOM();
    moveSidebar();   /* ← the key step: sidebar element moves into the panel */
    initGSAP();
    setupEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
