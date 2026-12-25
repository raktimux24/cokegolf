import * as THREE from 'three';

const SHAPES = { glow: 0, star: 1, bubble: 2, flake: 3, leaf: 4, bat: 5 };

const VERTEX = `
  attribute float aSize;
  attribute vec4 aColor;
  uniform float uHalfHeight;
  varying vec4 vColor;
  void main() {
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * projectionMatrix[1][1] * uHalfHeight / max(0.1, -mv.z);
  }
`;

const FRAGMENT = `
  uniform int uShape;
  varying vec4 vColor;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    float a;
    vec3 color = vColor.rgb;
    if (uShape == 1) {
      float s = sqrt(abs(p.x)) + sqrt(abs(p.y));
      a = 1.0 - smoothstep(0.82, 1.0, s);
      color = mix(color, vec3(1.0), 1.0 - smoothstep(0.0, 0.25, d));
    } else if (uShape == 2) {
      float ring = smoothstep(0.62, 0.86, d) * (1.0 - smoothstep(0.9, 1.0, d));
      float shine = 1.0 - smoothstep(0.1, 0.2, length(p - vec2(-0.38, -0.4)));
      a = max(0.16 * (1.0 - smoothstep(0.9, 1.0, d)), max(ring * 0.9, shine));
      color = mix(color, vec3(1.0), shine);
    } else if (uShape == 3) {
      float turn = mod(atan(p.y, p.x) + 0.5236, 1.0472) - 0.5236;
      vec2 arm = d * vec2(cos(turn), abs(sin(turn)));
      float stem = (1.0 - smoothstep(0.07, 0.15, arm.y)) * (1.0 - smoothstep(0.88, 0.98, arm.x));
      float twig = 1.0 - smoothstep(0.06, 0.13, abs(arm.y - (arm.x - 0.5) * 0.9));
      a = max(stem, twig * step(0.5, arm.x) * (1.0 - smoothstep(0.76, 0.84, arm.x)));
    } else if (uShape == 4) {
      vec2 q = vec2(p.x + p.y, p.y - p.x) * 0.7071;
      float wide = 0.44 * (1.0 - q.x * q.x);
      a = 1.0 - smoothstep(wide - 0.08, wide, abs(q.y));
      color = mix(color, color * 0.55, 1.0 - smoothstep(0.03, 0.09, abs(q.y)));
    } else if (uShape == 5) {
      float x = abs(p.x);
      float top = x < 0.16 ? -0.28 + 1.2 * abs(x - 0.09) * -1.0 : -0.42 * sin((x - 0.1) * 2.6) - 0.05;
      float low = 0.34 - 0.3 * x - 0.16 * abs(sin(x * 7.0));
      a = smoothstep(top - 0.05, top + 0.03, p.y) * (1.0 - smoothstep(low - 0.03, low + 0.05, p.y)) * (1.0 - smoothstep(0.93, 1.0, x));
    } else {
      a = 1.0 - smoothstep(0.35, 1.0, d);
    }
    if (a * vColor.a < 0.01) discard;
    gl_FragColor = vec4(color, a * vColor.a);
    #include <colorspace_fragment>
  }
`;

const bufferSize = new THREE.Vector2();

// A fixed number of small particles drawn in one go, which phones handle far better than one mesh each.
// When it's full, the oldest particle makes room
export class PointCloud {
  constructor(scene, shape, max) {
    this.scene = scene;
    this.max = max;
    this.items = [];
    this.geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 4);
    this.sizes = new Float32Array(max);
    this.attrs = [
      new THREE.BufferAttribute(this.positions, 3),
      new THREE.BufferAttribute(this.colors, 4),
      new THREE.BufferAttribute(this.sizes, 1),
    ];
    ['position', 'aColor', 'aSize'].forEach((name, i) => this.geo.setAttribute(name, this.attrs[i]));
    this.geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { uHalfHeight: { value: 400 }, uShape: { value: SHAPES[shape] } },
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.onBeforeRender = (renderer) => {
      this.mat.uniforms.uHalfHeight.value = renderer.getDrawingBufferSize(bufferSize).y / 2;
      this.mat.uniformsNeedUpdate = true;
    };
    scene.add(this.points);
  }

  // colors is a list of THREE.Color that the particle fades through over its life
  add({ x, y, z, vx = 0, vy = 0, vz = 0, gravity = 0, drag = 0, life, size, colors, alpha = 1, twinkle = 0, wobble = 0, endSize = 1 }) {
    if (this.items.length >= this.max) this.items.shift();
    this.items.push({
      x, y, z, vx, vy, vz, gravity, drag, life, size, colors, alpha, twinkle, wobble, endSize,
      age: 0,
      seed: Math.random() * 6.28,
    });
  }

  update(dt) {
    if (this.items.length === 0 && !this.points.visible) return;
    this.items = this.items.filter((p) => (p.age += dt) < p.life);
    this.items.forEach((p, i) => {
      const slow = Math.max(0, 1 - p.drag * dt);
      p.vx *= slow;
      p.vz *= slow;
      p.vy = p.vy * slow - p.gravity * dt;
      p.x += (p.vx + Math.sin(p.seed + p.age * 5) * p.wobble) * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = p.age / p.life;
      const step = t * (p.colors.length - 1);
      const from = p.colors[Math.floor(step)];
      const to = p.colors[Math.ceil(step)];
      const mix = step % 1;
      const fade = Math.min(1, (1 - t) * 2.5);
      const blink = 1 - p.twinkle * (0.5 + 0.5 * Math.sin(p.seed + p.age * 22));

      this.positions.set([p.x, p.y, p.z], i * 3);
      this.colors.set(
        [
          from.r + (to.r - from.r) * mix,
          from.g + (to.g - from.g) * mix,
          from.b + (to.b - from.b) * mix,
          p.alpha * fade * blink,
        ],
        i * 4
      );
      this.sizes[i] = p.size * (1 + (p.endSize - 1) * t);
    });
    this.attrs.forEach((attr) => {
      attr.needsUpdate = true;
    });
    this.geo.setDrawRange(0, this.items.length);
    this.points.visible = this.items.length > 0;
  }

  clear() {
    this.items = [];
    this.points.visible = false;
  }

  dispose() {
    this.scene.remove(this.points);
    this.geo.dispose();
    this.mat.dispose();
  }
}

export const palette = (...hexes) => hexes.map((hex) => new THREE.Color(hex));
