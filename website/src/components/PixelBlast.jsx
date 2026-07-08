import { Effect, EffectComposer, EffectPass, RenderPass } from 'postprocessing';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import './PixelBlast.css';

// ---------- touch / click texture ----------------------------------------
function createTouchTexture(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;

  const points = [];

  function addPoint(x, y, force = 1) {
    points.push({ x, y, force, age: 0 });
  }

  function update() {
    ctx.clearRect(0, 0, size, size);
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i];
      p.age += 0.04;
      if (p.age >= 1) { points.splice(i, 1); continue; }
      const alpha = (1 - p.age) * p.force;
      const radius = size * 0.15 * (1 + p.age * 0.5);
      const grad = ctx.createRadialGradient(
        p.x * size, p.y * size, 0,
        p.x * size, p.y * size, radius
      );
      grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x * size, p.y * size, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    tex.needsUpdate = true;
  }

  return { texture: tex, addPoint, update };
}

// ---------- liquid / ripple post-process effect ---------------------------
class LiquidEffect extends Effect {
  constructor({ speed = 0.5, rippleSpeed = 0.5, rippleThickness = 0.08, rippleIntensityScale = 1.0 } = {}) {
    const fragment = `
      uniform float uTime;
      uniform sampler2D uTouchTexture;
      uniform float uRippleSpeed;
      uniform float uRippleThickness;
      uniform float uRippleIntensityScale;

      void mainUv(inout vec2 uv) {
        vec4 touch = texture2D(uTouchTexture, uv);
        float intensity = touch.r * uRippleIntensityScale;
        if (intensity > 0.001) {
          float dist = length(uv - 0.5);
          float wave = sin(dist * 40.0 - uTime * uRippleSpeed * 10.0) * uRippleThickness * intensity;
          uv += normalize(uv - 0.5) * wave;
        }
      }
    `;
    super('LiquidEffect', fragment, {
      uniforms: new Map([
        ['uTime', new THREE.Uniform(0)],
        ['uTouchTexture', new THREE.Uniform(null)],
        ['uRippleSpeed', new THREE.Uniform(rippleSpeed)],
        ['uRippleThickness', new THREE.Uniform(rippleThickness)],
        ['uRippleIntensityScale', new THREE.Uniform(rippleIntensityScale)],
      ]),
    });
    this._speed = speed;
  }

  update(_renderer, _inputBuffer, deltaTime) {
    this.uniforms.get('uTime').value += deltaTime * this._speed;
  }
}

function createLiquidEffect(opts) {
  return new LiquidEffect(opts);
}

// ---------- shape map -------------------------------------------------------
const SHAPE_MAP = {
  circle:   0,
  square:   1,
  triangle: 2,
  diamond:  3,
  cross:    4,
  star:     5,
  ring:     6,
};

// ---------- shaders ---------------------------------------------------------
const VERTEX_SRC = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SRC = `
  precision highp float;

  uniform float uTime;
  uniform vec2  uResolution;
  uniform float uPixelSize;
  uniform float uPixelSizeJitter;
  uniform int   uShape;
  uniform vec3  uColor;
  uniform float uPatternScale;
  uniform float uPatternDensity;
  uniform float uSpeed;
  uniform float uEdgeFade;
  uniform sampler2D uTouchTexture;
  uniform bool  uEnableRipples;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453 * 1.0);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
  }

  float noiseAmount(vec2 uv) {
    float n = 0.0;
    n += 0.5   * noise(uv * vec2(3.0,  3.0) + uTime * 0.3);
    n += 0.25  * noise(uv * vec2(7.0,  7.0) - uTime * 0.2);
    n += 0.125 * noise(uv * vec2(15.0, 15.0) + uTime * 0.15);
    return n;
  }

  float sdCircle(vec2 p, float r) { return length(p) - r; }
  float sdSquare(vec2 p, float r) { return max(abs(p.x), abs(p.y)) - r; }
  float sdTriangle(vec2 p, float r) {
    const float k = sqrt(3.0);
    p.x = abs(p.x) - r;
    p.y = p.y + r / k;
    if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
    p.x -= clamp(p.x, -2.0 * r, 0.0);
    return -length(p) * sign(p.y);
  }
  float sdDiamond(vec2 p, float r) { return (abs(p.x) + abs(p.y)) - r; }
  float sdCross(vec2 p, float r) {
    vec2 q = abs(p);
    return min(max(q.x - r * 0.25, q.y - r), max(q.y - r * 0.25, q.x - r));
  }
  float sdStar(vec2 p, float r) {
    float a = atan(p.y, p.x);
    float n = 5.0;
    a = mod(a, 2.0 * 3.14159 / n) - 3.14159 / n;
    float s = length(p);
    float d = cos(3.14159 / n) * s / cos(a) - r;
    return d;
  }
  float sdRing(vec2 p, float r) { return abs(length(p) - r * 0.7) - r * 0.15; }

  float shapeSDF(vec2 p, int shape, float r) {
    if (shape == 0) return sdCircle(p, r);
    if (shape == 1) return sdSquare(p, r);
    if (shape == 2) return sdTriangle(p, r);
    if (shape == 3) return sdDiamond(p, r);
    if (shape == 4) return sdCross(p, r);
    if (shape == 5) return sdStar(p, r);
    if (shape == 6) return sdRing(p, r);
    return sdCircle(p, r);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / uResolution.y;

    // pixel grid
    float ps = uPixelSize / min(uResolution.x, uResolution.y);
    vec2 grid = floor(uv / ps);
    vec2 cellUv = fract(uv / ps) - 0.5;

    // jitter
    float jitter = uPixelSizeJitter;
    float jx = (hash(grid + 0.1) - 0.5) * jitter;
    float jy = (hash(grid + 0.7) - 0.5) * jitter;
    cellUv += vec2(jx, jy);

    vec2 cellCenter = (grid + 0.5) * ps;

    // animated noise field
    vec2 noiseUv = cellCenter * uPatternScale + vec2(uTime * uSpeed * 0.1);
    float n = noiseAmount(noiseUv);

    // density threshold
    float density = uPatternDensity;
    float show = step(1.0 - density, n);

    // shape radius modulated by noise
    float r = 0.28 + n * 0.15;
    float d = shapeSDF(cellUv, uShape, r);
    float shape = 1.0 - smoothstep(-0.02, 0.02, d);

    // edge fade
    float ef = uEdgeFade;
    float edgeMask = 1.0;
    if (ef > 0.0) {
      edgeMask  = smoothstep(0.0, ef, uv.x)
                * smoothstep(0.0, ef, 1.0 - uv.x)
                * smoothstep(0.0, ef, uv.y)
                * smoothstep(0.0, ef, 1.0 - uv.y);
    }

    // ripple / touch
    float touchInfluence = 0.0;
    if (uEnableRipples) {
      vec4 touch = texture2D(uTouchTexture, cellCenter);
      touchInfluence = touch.r * 0.5;
    }

    float alpha = show * shape * edgeMask * (0.6 + n * 0.4 + touchInfluence);
    gl_FragColor = vec4(uColor, alpha);
  }
`;

// ---------- component -------------------------------------------------------
export default function PixelBlast({
  variant = 'circle',
  pixelSize = 6,
  pixelSizeJitter = 0.3,
  color = '#3ECF8E',
  patternScale = 3,
  patternDensity = 1.0,
  speed = 0.5,
  edgeFade = 0.25,
  enableRipples = true,
  rippleSpeed = 0.5,
  rippleThickness = 0.08,
  rippleIntensityScale = 1.0,
  transparent = true,
  className,
}) {
  const mountRef = useRef(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    // renderer
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: transparent });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, transparent ? 0 : 1);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 1;

    // color
    const col = new THREE.Color(color);

    // geometry
    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SRC,
      fragmentShader: FRAGMENT_SRC,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime:            { value: 0 },
        uResolution:      { value: new THREE.Vector2(el.clientWidth, el.clientHeight) },
        uPixelSize:       { value: pixelSize },
        uPixelSizeJitter: { value: pixelSizeJitter },
        uShape:           { value: SHAPE_MAP[variant] ?? 0 },
        uColor:           { value: new THREE.Vector3(col.r, col.g, col.b) },
        uPatternScale:    { value: patternScale },
        uPatternDensity:  { value: patternDensity },
        uSpeed:           { value: speed },
        uEdgeFade:        { value: edgeFade },
        uTouchTexture:    { value: null },
        uEnableRipples:   { value: enableRipples },
      },
    });

    const mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);

    // touch texture
    const touch = createTouchTexture(128);
    mat.uniforms.uTouchTexture.value = touch.texture;

    // postprocessing composer
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    let liquidEffect = null;
    if (enableRipples) {
      liquidEffect = createLiquidEffect({ speed, rippleSpeed, rippleThickness, rippleIntensityScale });
      liquidEffect.uniforms.get('uTouchTexture').value = touch.texture;
      composer.addPass(new EffectPass(camera, liquidEffect));
    }

    // resize
    function resize() {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      mat.uniforms.uResolution.value.set(w, h);
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // pointer events
    function onPointer(e) {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = 1 - (e.clientY - rect.top) / rect.height;
      touch.addPoint(x, y, 1.0);
    }
    el.addEventListener('click', onPointer);
    el.addEventListener('pointermove', (e) => {
      if (e.buttons > 0) onPointer(e);
    });

    // animation
    let raf;
    let last = performance.now();
    function animate(now) {
      raf = requestAnimationFrame(animate);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      mat.uniforms.uTime.value += dt * speed;
      touch.update();
      composer.render(dt);
    }
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('click', onPointer);
      composer.dispose();
      renderer.dispose();
      geo.dispose();
      mat.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={mountRef}
      className={`pixel-blast-container ${className ?? ''}`}
    />
  );
}
