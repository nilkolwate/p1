class PremiumCardTilt {
  constructor() {
    this.maxTilt = 8; // Stronger tilt
    this.perspective = 1200;
    this.scale = 1.02;

    this.init();
    this.observeDynamicElements();
  }

  init() {
    const cards = document.querySelectorAll('.kpi-card, .savings-hero, .gallery-stage, .gallery-detail, .resource-card, .stepper-circle-container');
    cards.forEach(card => this.applyTilt(card));
  }

  applyTilt(card) {
    if (card.hasAttribute('data-3d-applied')) return;
    card.setAttribute('data-3d-applied', 'true');

    // Make sure card can have 3D children
    card.style.transformStyle = 'preserve-3d';
    card.style.willChange = 'transform';
    card.style.transition = 'transform 0.4s cubic-bezier(0.25, 1, 0.5, 1), box-shadow 0.4s ease';

    // Create a glare effect
    const glare = document.createElement('div');
    glare.style.position = 'absolute';
    glare.style.top = '0';
    glare.style.left = '0';
    glare.style.width = '100%';
    glare.style.height = '100%';
    glare.style.background = 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.1), transparent 60%)';
    glare.style.opacity = '0';
    glare.style.pointerEvents = 'none';
    glare.style.transition = 'opacity 0.4s ease, transform 0.1s ease';
    glare.style.transform = 'translateZ(1px)'; // Keep glare slightly above background
    card.appendChild(glare);

    // Apply 3D pop to immediate children (excluding the glare)
    const children = Array.from(card.children).filter(c => c !== glare);
    children.forEach(child => {
      child.style.transition = 'transform 0.4s cubic-bezier(0.25, 1, 0.5, 1)';
      child.style.transform = 'translateZ(20px)'; // Default slight pop
    });

    card.addEventListener('mouseenter', () => {
      card.style.transition = 'transform 0.1s ease, box-shadow 0.1s ease';
      glare.style.opacity = '1';
      children.forEach(child => {
        child.style.transition = 'transform 0.1s ease';
        child.style.transform = 'translateZ(50px)'; // Intense pop on hover
      });
    });

    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      // Calculate tilt degrees
      const tiltX = ((x - centerX) / centerX) * this.maxTilt;
      const tiltY = ((y - centerY) / centerY) * -this.maxTilt;

      card.style.transform = `perspective(${this.perspective}px) rotateX(${tiltY}deg) rotateY(${tiltX}deg) scale3d(${this.scale}, ${this.scale}, ${this.scale})`;
      
      // Move shadow dynamically opposite to the light/tilt
      card.style.boxShadow = `${-tiltX * 2}px ${tiltY * 2}px 30px rgba(0,0,0,0.5)`;

      // Move glare dynamically
      glare.style.background = `radial-gradient(circle at ${x}px ${y}px, rgba(249,115,22,0.15), transparent 70%)`;
    });

    card.addEventListener('mouseleave', () => {
      card.style.transition = 'transform 0.6s cubic-bezier(0.25, 1, 0.5, 1), box-shadow 0.6s ease';
      card.style.transform = `perspective(${this.perspective}px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`;
      card.style.boxShadow = '0 8px 32px rgba(0,0,0,0.3)';
      
      glare.style.opacity = '0';
      children.forEach(child => {
        child.style.transition = 'transform 0.6s cubic-bezier(0.25, 1, 0.5, 1)';
        child.style.transform = 'translateZ(20px)';
      });
    });
  }

  observeDynamicElements() {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            if (node.matches && node.matches('.kpi-card, .savings-hero, .gallery-stage, .gallery-detail, .resource-card')) {
              this.applyTilt(node);
            }
            const innerCards = node.querySelectorAll('.kpi-card, .savings-hero, .gallery-stage, .gallery-detail, .resource-card');
            innerCards.forEach(c => this.applyTilt(c));
          }
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

// Ensure old transforms on body/layout from the experimental script are stripped
document.body.style.transformStyle = '';
document.body.style.perspective = '';
document.body.style.overflowX = '';

const layout = document.querySelector('.layout');
if (layout) layout.style.transform = '';
const topbar = document.querySelector('.topbar');
if (topbar) topbar.style.transform = '';

// Boot the refined engine
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new PremiumCardTilt());
} else {
  new PremiumCardTilt();
}
