/**
 * magic-bento.js
 * Applies MagicBento border-glow + particle + ripple effects to existing components.
 *
 * Targets:
 *   .kpi-card      → 4 sidebar stat cards
 *   .savings-hero  → the savings summary block (whole bordered card)
 *   .resource-card → each zombie resource row (dynamically rendered)
 */
(function () {
  'use strict';

  const GLOW_COLOR       = '132, 0, 255';
  const SPOTLIGHT_RADIUS = 400;
  const PARTICLE_COUNT   = 12;
  const MOBILE_BP        = 768;

  const isMobile = () => window.innerWidth <= MOBILE_BP;

  /* ── Add effects to one element ───────────────────────────────────────── */
  function applyEffects(el) {
    if (!el || el.dataset.mbInit) return;
    el.dataset.mbInit = '1';

    el.classList.add('mb-glow-card', 'particle-container');

    setupParticles(el);
    setupRipple(el);
  }

  /* ── Particle stars ───────────────────────────────────────────────────── */
  function setupParticles(card) {
    let particles = [];
    let timeouts  = [];
    let isHovered = false;

    function makeParticle() {
      const p = document.createElement('div');
      p.style.cssText = `
        position:absolute;
        width:3px; height:3px;
        border-radius:50%;
        background:rgba(${GLOW_COLOR},0.9);
        box-shadow:0 0 5px rgba(${GLOW_COLOR},0.6);
        pointer-events:none;
        z-index:50;
        left:${Math.random() * (card.offsetWidth  || 200)}px;
        top:${Math.random()  * (card.offsetHeight || 100)}px;
      `;
      return p;
    }

    function startParticles() {
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const tid = setTimeout(() => {
          if (!isHovered) return;
          const p = makeParticle();
          card.appendChild(p);
          particles.push(p);

          gsap.fromTo(p,
            { scale: 0, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.7)' }
          );
          gsap.to(p, {
            x: (Math.random() - 0.5) * 60,
            y: (Math.random() - 0.5) * 60,
            rotation: Math.random() * 360,
            duration: 1.8 + Math.random() * 1.5,
            ease: 'none',
            repeat: -1,
            yoyo: true
          });
          gsap.to(p, {
            opacity: 0.2,
            duration: 1.2,
            ease: 'power2.inOut',
            repeat: -1,
            yoyo: true
          });
        }, i * 80);
        timeouts.push(tid);
      }
    }

    function clearParticles() {
      timeouts.forEach(clearTimeout);
      timeouts = [];
      particles.forEach(p => {
        gsap.to(p, {
          scale: 0, opacity: 0, duration: 0.25, ease: 'back.in(1.7)',
          onComplete: () => p.parentNode && p.parentNode.removeChild(p)
        });
      });
      particles = [];
    }

    card.addEventListener('mouseenter', () => { isHovered = true;  startParticles(); });
    card.addEventListener('mouseleave', () => { isHovered = false; clearParticles(); });
  }

  /* ── Click ripple ─────────────────────────────────────────────────────── */
  function setupRipple(card) {
    card.addEventListener('click', e => {
      const r    = card.getBoundingClientRect();
      const x    = e.clientX - r.left;
      const y    = e.clientY - r.top;
      const maxD = Math.max(
        Math.hypot(x, y),
        Math.hypot(x - r.width, y),
        Math.hypot(x, y - r.height),
        Math.hypot(x - r.width, y - r.height)
      );

      const ripple = document.createElement('div');
      ripple.style.cssText = `
        position:absolute;
        width:${maxD * 2}px; height:${maxD * 2}px;
        border-radius:50%;
        background:radial-gradient(circle,
          rgba(${GLOW_COLOR},0.3) 0%,
          rgba(${GLOW_COLOR},0.12) 35%,
          transparent 70%
        );
        left:${x - maxD}px; top:${y - maxD}px;
        pointer-events:none; z-index:100;
      `;
      card.appendChild(ripple);
      gsap.fromTo(ripple,
        { scale: 0, opacity: 1 },
        { scale: 1, opacity: 0, duration: 0.7, ease: 'power2.out',
          onComplete: () => ripple.remove() }
      );
    });
  }

  /* ── Global spotlight + per-card border glow on mouse move ───────────── */
  function setupSpotlight() {
    const spotlight = document.createElement('div');
    spotlight.className = 'mb-global-spotlight';
    spotlight.style.cssText = `
      position:fixed; width:700px; height:700px;
      border-radius:50%; pointer-events:none;
      background:radial-gradient(circle,
        rgba(${GLOW_COLOR},0.12) 0%,
        rgba(${GLOW_COLOR},0.06) 18%,
        rgba(${GLOW_COLOR},0.02) 35%,
        transparent 65%
      );
      z-index:200; opacity:0;
      transform:translate(-50%,-50%);
      mix-blend-mode:screen;
    `;
    document.body.appendChild(spotlight);

    const prox = SPOTLIGHT_RADIUS * 0.5;
    const fade = SPOTLIGHT_RADIUS * 0.75;

    function getCards() {
      return document.querySelectorAll('.mb-glow-card');
    }

    function onMove(e) {
      const cards = getCards();
      let minDist = Infinity;

      cards.forEach(card => {
        const cr   = card.getBoundingClientRect();
        const cx   = cr.left + cr.width  / 2;
        const cy   = cr.top  + cr.height / 2;
        // distance from cursor to nearest edge of the card
        const dist = Math.max(
          0,
          Math.hypot(e.clientX - cx, e.clientY - cy) - Math.max(cr.width, cr.height) / 2
        );
        minDist = Math.min(minDist, dist);

        // position of cursor relative to card (for gradient origin)
        const relX = ((e.clientX - cr.left) / cr.width)  * 100;
        const relY = ((e.clientY - cr.top)  / cr.height) * 100;

        // intensity: full inside card, fades out to fadeDistance
        let intensity = 0;
        if      (dist <= 0)    intensity = 1;
        else if (dist < prox)  intensity = 1 - (dist / prox) * 0.3;  // still bright near card
        else if (dist < fade)  intensity = 0.7 * (fade - dist) / (fade - prox);

        card.style.setProperty('--glow-x', `${relX}%`);
        card.style.setProperty('--glow-y', `${relY}%`);
        card.style.setProperty('--glow-intensity', String(+intensity.toFixed(3)));
        card.style.setProperty('--glow-radius', `${SPOTLIGHT_RADIUS}px`);
      });

      gsap.to(spotlight, { left: e.clientX, top: e.clientY, duration: 0.08, ease: 'none' });

      const tOpacity =
        minDist <= 0    ? 0.75 :
        minDist < prox  ? 0.75 - (minDist / prox) * 0.2 :
        minDist < fade  ? 0.55 * (fade - minDist) / (fade - prox) : 0;

      gsap.to(spotlight, {
        opacity: tOpacity,
        duration: tOpacity > 0 ? 0.12 : 0.4,
        ease: 'power2.out'
      });
    }

    function onLeave() {
      getCards().forEach(c => c.style.setProperty('--glow-intensity', '0'));
      gsap.to(spotlight, { opacity: 0, duration: 0.3 });
    }

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseleave', onLeave);
  }

  /* ── Watch resource-grid for dynamically added cards ─────────────────── */
  function watchResourceGrid() {
    const grid = document.getElementById('resource-grid');
    if (!grid) return;

    // Any already-present cards
    grid.querySelectorAll('.resource-card').forEach(applyEffects);

    const mo = new MutationObserver(mutations => {
      mutations.forEach(m =>
        m.addedNodes.forEach(node => {
          if (node.nodeType !== 1) return;
          if (node.classList?.contains('resource-card')) applyEffects(node);
          node.querySelectorAll?.('.resource-card').forEach(applyEffects);
        })
      );
    });
    mo.observe(grid, { childList: true, subtree: true });
  }

  /* ── Boot ─────────────────────────────────────────────────────────────── */
  function init() {
    // Sidebar KPI cards
    document.querySelectorAll('.kpi-card').forEach(applyEffects);

    // Savings hero — the entire bordered block
    document.querySelectorAll('.savings-hero').forEach(applyEffects);

    // Resource cards (static + dynamic)
    watchResourceGrid();

    // Spotlight (desktop only)
    if (!isMobile()) setupSpotlight();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
