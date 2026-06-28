import * as THREE from 'three';

const DEFAULTS = {
  topColor: '#5227FF',
  bottomColor: '#FF9FFC',
  intensity: 1,
  rotationSpeed: 0.3,
  interactive: false,
  glowAmount: 0.002,
  pillarWidth: 3,
  pillarHeight: 0.4,
  noiseIntensity: 0.5,
  mixBlendMode: 'screen',
  pillarRotation: 25,
  quality: 'high'
};

class LightPillarBackground {
  constructor(container, options = {}) {
    this.container = container;
    this.options = { ...DEFAULTS, ...options };
    this.renderer = null;
    this.material = null;
    this.scene = null;
    this.camera = null;
    this.geometry = null;
    this.host = null;
    this.rafId = null;
    this.resizeTimer = null;
    this.lastFrameTime = performance.now();
    this.time = 0;
    this.mouse = new THREE.Vector2(0, 0);

    this.handleResize = this.handleResize.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.animate = this.animate.bind(this);

    if (!this.supportsWebGL()) {
      this.renderFallback();
      return;
    }

    this.init();
  }

  supportsWebGL() {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  }

  getQualitySettings() {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
    const isLowEndDevice = isMobile || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

    let effectiveQuality = this.options.quality;
    if (isLowEndDevice && effectiveQuality === 'high') effectiveQuality = 'medium';
    if (isMobile && effectiveQuality !== 'low') effectiveQuality = 'low';

    const presets = {
      low: { iterations: 24, waveIterations: 1, pixelRatio: 0.5, precision: 'mediump', stepMultiplier: 1.5 },
      medium: { iterations: 40, waveIterations: 2, pixelRatio: 0.65, precision: 'mediump', stepMultiplier: 1.2 },
      high: {
        iterations: 80,
        waveIterations: 4,
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        precision: 'highp',
        stepMultiplier: 1
      }
    };

    return {
      effectiveQuality,
      settings: presets[effectiveQuality] || presets.medium
    };
  }

  parseColor(hex) {
    const color = new THREE.Color(hex);
    return new THREE.Vector3(color.r, color.g, color.b);
  }

  init() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const { effectiveQuality, settings } = this.getQualitySettings();

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: effectiveQuality === 'high' ? 'high-performance' : 'low-power',
        precision: settings.precision,
        stencil: false,
        depth: false
      });
    } catch (error) {
      this.renderFallback();
      return;
    }

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(settings.pixelRatio);
    this.renderer.domElement.className = 'light-pillar-canvas';

    this.host = document.createElement('div');
    this.host.className = 'light-pillar-container';
    this.host.style.mixBlendMode = this.options.mixBlendMode;
    this.host.appendChild(this.renderer.domElement);
    this.container.appendChild(this.host);

    const vertexShader = `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      precision ${settings.precision} float;

      uniform float uTime;
      uniform vec2 uResolution;
      uniform vec2 uMouse;
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform float uIntensity;
      uniform bool uInteractive;
      uniform float uGlowAmount;
      uniform float uPillarWidth;
      uniform float uPillarHeight;
      uniform float uNoiseIntensity;
      uniform float uRotCos;
      uniform float uRotSin;
      uniform float uPillarRotCos;
      uniform float uPillarRotSin;
      uniform float uWaveSin;
      uniform float uWaveCos;
      varying vec2 vUv;

      const float STEP_MULT = ${settings.stepMultiplier.toFixed(1)};
      const int MAX_ITER = ${settings.iterations};
      const int WAVE_ITER = ${settings.waveIterations};

      void main() {
        vec2 uv = (vUv * 2.0 - 1.0) * vec2(uResolution.x / uResolution.y, 1.0);
        uv = vec2(
          uPillarRotCos * uv.x - uPillarRotSin * uv.y,
          uPillarRotSin * uv.x + uPillarRotCos * uv.y
        );

        vec3 ro = vec3(0.0, 0.0, -10.0);
        vec3 rd = normalize(vec3(uv, 1.0));

        float rotC = uRotCos;
        float rotS = uRotSin;
        if (uInteractive && (uMouse.x != 0.0 || uMouse.y != 0.0)) {
          float a = uMouse.x * 6.283185;
          rotC = cos(a);
          rotS = sin(a);
        }

        vec3 col = vec3(0.0);
        float t = 0.1;

        for (int i = 0; i < MAX_ITER; i++) {
          vec3 p = ro + rd * t;
          p.xz = vec2(rotC * p.x - rotS * p.z, rotS * p.x + rotC * p.z);

          vec3 q = p;
          q.y = p.y * uPillarHeight + uTime;

          float freq = 1.0;
          float amp = 1.0;
          for (int j = 0; j < WAVE_ITER; j++) {
            q.xz = vec2(uWaveCos * q.x - uWaveSin * q.z, uWaveSin * q.x + uWaveCos * q.z);
            q += cos(q.zxy * freq - uTime * float(j) * 2.0) * amp;
            freq *= 2.0;
            amp *= 0.5;
          }

          float d = length(cos(q.xz)) - 0.2;
          float bound = length(p.xz) - uPillarWidth;
          float k = 4.0;
          float h = max(k - abs(d - bound), 0.0);
          d = max(d, bound) + h * h * 0.0625 / k;
          d = abs(d) * 0.15 + 0.01;

          float grad = clamp((15.0 - p.y) / 30.0, 0.0, 1.0);
          col += mix(uBottomColor, uTopColor, grad) / d;

          t += d * STEP_MULT;
          if (t > 50.0) break;
        }

        float widthNorm = uPillarWidth / 3.0;
        col = tanh(col * uGlowAmount / widthNorm);
        col -= fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 15.0 * uNoiseIntensity;

        gl_FragColor = vec4(col * uIntensity, 1.0);
      }
    `;

    const pillarRotRad = (this.options.pillarRotation * Math.PI) / 180;
    const waveSin = Math.sin(0.4);
    const waveCos = Math.cos(0.4);

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(width, height) },
        uMouse: { value: this.mouse },
        uTopColor: { value: this.parseColor(this.options.topColor) },
        uBottomColor: { value: this.parseColor(this.options.bottomColor) },
        uIntensity: { value: this.options.intensity },
        uInteractive: { value: this.options.interactive },
        uGlowAmount: { value: this.options.glowAmount },
        uPillarWidth: { value: this.options.pillarWidth },
        uPillarHeight: { value: this.options.pillarHeight },
        uNoiseIntensity: { value: this.options.noiseIntensity },
        uRotCos: { value: 1 },
        uRotSin: { value: 0 },
        uPillarRotCos: { value: Math.cos(pillarRotRad) },
        uPillarRotSin: { value: Math.sin(pillarRotRad) },
        uWaveSin: { value: waveSin },
        uWaveCos: { value: waveCos }
      },
      transparent: true,
      depthWrite: false,
      depthTest: false
    });

    this.geometry = new THREE.PlaneGeometry(2, 2);
    this.scene.add(new THREE.Mesh(this.geometry, this.material));

    if (this.options.interactive) {
      this.container.addEventListener('mousemove', this.handleMouseMove, { passive: true });
    }

    window.addEventListener('resize', this.handleResize, { passive: true });
    this.rafId = requestAnimationFrame(this.animate);
  }

  handleMouseMove(event) {
    const rect = this.container.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.mouse.set(x, y);
  }

  handleResize() {
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => {
      if (!this.renderer || !this.material) return;
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.renderer.setSize(width, height);
      this.material.uniforms.uResolution.value.set(width, height);
    }, 120);
  }

  animate(currentTime) {
    if (!this.renderer || !this.material || !this.scene || !this.camera) return;

    const targetFPS = this.options.quality === 'low' ? 30 : 60;
    const frameTime = 1000 / targetFPS;
    const deltaTime = currentTime - this.lastFrameTime;

    if (deltaTime >= frameTime) {
      this.time += 0.016 * this.options.rotationSpeed;
      this.material.uniforms.uTime.value = this.time;
      this.material.uniforms.uRotCos.value = Math.cos(this.time * 0.3);
      this.material.uniforms.uRotSin.value = Math.sin(this.time * 0.3);
      this.renderer.render(this.scene, this.camera);
      this.lastFrameTime = currentTime - (deltaTime % frameTime);
    }

    this.rafId = requestAnimationFrame(this.animate);
  }

  renderFallback() {
    this.container.classList.add('light-pillar-fallback');
  }

  destroy() {
    window.removeEventListener('resize', this.handleResize);
    this.container.removeEventListener('mousemove', this.handleMouseMove);
    window.clearTimeout(this.resizeTimer);

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.geometry) {
      this.geometry.dispose();
      this.geometry = null;
    }

    if (this.material) {
      this.material.dispose();
      this.material = null;
    }

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      if (this.host && this.host.contains(this.renderer.domElement)) {
        this.host.removeChild(this.renderer.domElement);
      }
      this.renderer = null;
    }

    if (this.host && this.host.parentNode) {
      this.host.parentNode.removeChild(this.host);
      this.host = null;
    }

    this.scene = null;
    this.camera = null;
  }
}

const backgroundRoot = document.getElementById('light-pillar-background');

if (backgroundRoot) {
  const lightPillar = new LightPillarBackground(backgroundRoot);
  window.addEventListener(
    'beforeunload',
    () => {
      lightPillar.destroy();
    },
    { once: true }
  );
}
