import * as THREE from 'three';
import { MARE_HALF, MARE_SIZE, MARE_CELL, mareDayFraction, mareSunlight, type MareMap } from '@/contracts';

const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }`;

const c = (v: number) => new THREE.Color(v);
const DAY = { top: c(0x2f7fc4), low: c(0xbfe0e6), sun: c(0xfff1d6), ground: c(0x8a8a5c) };
const DUSK = { top: c(0x4a4f8c), low: c(0xf2a071), sun: c(0xffa45e), ground: c(0x6b5550) };
const NIGHT = { top: c(0x070d1f), low: c(0x1a2c45), sun: c(0x7f9fd8), ground: c(0x1c2633) };

/** Sky dome, sea, lakes, lights and fog, all driven by the world clock. */
export class Sky {
  readonly group = new THREE.Group();
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly fog = new THREE.Fog(0xbfe0e6, 40, 170);
  /** 0..1 */
  light = 1;
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x888866, 1);
  private readonly dome: THREE.Mesh;
  private readonly shared = {
    uTime: { value: 0 },
    uTop: { value: new THREE.Color() },
    uLow: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uNight: { value: 0 },
    uNear: { value: 40 },
    uFar: { value: 170 },
    uClouds: { value: 1 },
  };
  private readonly top = new THREE.Color();
  private readonly low = new THREE.Color();

  constructor(map: MareMap, clouds: boolean) {
    this.shared.uClouds.value = clouds ? 1 : 0;
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(900, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: this.shared,
        vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
        fragmentShader: `${NOISE}
          varying vec3 vDir; uniform vec3 uTop, uLow, uSunColor, uSun; uniform float uNight, uTime, uClouds;
          void main(){
            vec3 d = normalize(vDir);
            float up = max(d.y, 0.);
            vec3 col = mix(uLow, uTop, pow(up, .55));
            float s = max(dot(d, uSun), 0.);
            col += uSunColor * (pow(s, 6.) * .16 + pow(s, 90.) * .35) * (1. - uNight * .8);
            col = mix(col, mix(uSunColor * 1.5, vec3(.92,.95,1.), uNight), smoothstep(.9988, .9993, s));
            if (uNight > .02 && d.y > 0.) {
              vec2 g = d.xz / (d.y + .35) * 70.; vec2 id = floor(g);
              float r = hash(id);
              col += step(.985, r) * smoothstep(.28, 0., length(fract(g) - .5)) * uNight * (.5 + .5 * sin(uTime * 2. + r * 90.));
            }
            if (uClouds > .5 && d.y > .03) {
              vec2 p = d.xz / (d.y + .12) * 1.5 + uTime * .006;
              float n = noise(p) * .55 + noise(p * 2.3) * .3 + noise(p * 5.1) * .15;
              float k = smoothstep(.52, .78, n) * smoothstep(.03, .25, d.y);
              col = mix(col, mix(uLow * 1.08 + uSunColor * .1, uTop, .15), k * .75);
            }
            gl_FragColor = vec4(col, 1.);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.group.add(this.dome, this.sun, this.sun.target, this.hemi);
    this.addWater(map);
  }

  private addWater(map: MareMap): void {
    // Ground height as a texture: the water knows its depth, so shallows glow and shores foam.
    const n = MARE_SIZE / MARE_CELL + 1;
    const depth = new Uint8Array(n * n);
    for (let i = 0; i < depth.length; i++) depth[i] = Math.min(255, Math.max(0, (map.heights[i] + 12) * 8));
    const tex = new THREE.DataTexture(depth, n, n, THREE.RedFormat);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    const material = (level: number, lake: boolean) =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { ...this.shared, uGround: { value: tex }, uLevel: { value: level }, uLake: { value: lake ? 1 : 0 } },
        vertexShader: `varying vec3 vPos; void main(){ vec4 w = modelMatrix * vec4(position,1.); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `${NOISE}
          varying vec3 vPos; uniform sampler2D uGround; uniform vec3 uTop, uLow, uSunColor, uSun;
          uniform float uTime, uLevel, uNear, uFar, uNight, uLake;
          void main(){
            vec2 g = (vPos.xz + ${MARE_HALF.toFixed(1)}) / ${MARE_SIZE.toFixed(1)};
            float inside = step(0., g.x) * step(g.x, 1.) * step(0., g.y) * step(g.y, 1.);
            float floorY = mix(-12., texture2D(uGround, g).r * 255. / 8. - 12., inside);
            float depth = max(0., uLevel - floorY);
            float dist = length(vPos - cameraPosition);
            vec2 p = vPos.xz * .35; float t = uTime * .6;
            float e = .35;
            float a = noise(p + t * .4) + noise(p * 2.1 - t * .5) * .5;
            float bx = noise(p + vec2(e, 0.) + t * .4) + noise((p + vec2(e, 0.)) * 2.1 - t * .5) * .5;
            float bz = noise(p + vec2(0., e) + t * .4) + noise((p + vec2(0., e)) * 2.1 - t * .5) * .5;
            vec3 nor = normalize(vec3((a - bx) * .5, 1., (a - bz) * .5));
            vec3 eye = normalize(cameraPosition - vPos);
            float fres = pow(1. - max(dot(nor, eye), 0.), 4.);
            float day = 1. - uNight * .86;
            vec3 shallow = mix(vec3(.12,.62,.58), vec3(.16,.42,.33), uLake);
            vec3 deep = mix(vec3(.012,.15,.26), vec3(.03,.16,.17), uLake);
            vec3 col = mix(shallow, deep, smoothstep(0., 5.5, depth)) * day;
            col = mix(col, mix(uLow, uTop, .35), clamp(fres * .85 + .06, 0., 1.));
            col += uSunColor * pow(max(dot(reflect(-uSun, nor), eye), 0.), 120.) * 1.1 * (1. - uNight * .6);
            float wave = sin(depth * 5. - uTime * 1.6 + noise(vPos.xz * .4) * 5.) * .5 + .5;
            float foam = (1. - smoothstep(.0, .9, depth)) * (.35 + .65 * wave) * (1. - uLake * .75);
            col = mix(col, vec3(.95,.98,1.) * (day * .9 + .1), clamp(foam, 0., .85));
            float alpha = clamp(.32 + depth * .32 + fres * .4 + foam * .4, 0., .97) * smoothstep(0., .1, depth);
            float f = smoothstep(uNear, uFar, dist);
            gl_FragColor = vec4(mix(col, uLow, f), mix(alpha, 1., f));
            #include <colorspace_fragment>
          }`,
      });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), material(0, false));
    sea.renderOrder = 1;
    this.group.add(sea);
    for (const l of map.lakes) {
      const lake = new THREE.Mesh(new THREE.CircleGeometry(l.r + 7, 40).rotateX(-Math.PI / 2), material(l.level, true));
      lake.position.set(l.x, l.level, l.z);
      lake.renderOrder = 1;
      this.group.add(lake);
    }
  }

  setRange(far: number): void {
    this.fog.near = far * 0.35;
    this.fog.far = far;
    this.shared.uNear.value = this.fog.near;
    this.shared.uFar.value = far;
  }

  update(clock: number, time: number, eye: THREE.Vector3, underwater: boolean): void {
    const s = this.shared;
    this.light = mareSunlight(clock);
    const day = this.light;
    const dusk = Math.max(0, 1 - Math.abs(day - 0.32) / 0.32);
    const blend = (out: THREE.Color, key: 'top' | 'low' | 'sun' | 'ground') => out.copy(NIGHT[key]).lerp(DAY[key], Math.min(1, day * 1.4)).lerp(DUSK[key], dusk * 0.7);
    blend(this.top, 'top');
    blend(this.low, 'low');
    s.uTop.value.copy(this.top);
    s.uLow.value.copy(this.low);
    blend(s.uSunColor.value, 'sun');
    s.uNight.value = 1 - Math.min(1, day * 2.2);
    s.uTime.value = time;
    const a = (mareDayFraction(clock) - 0.25) * Math.PI * 2;
    // At night the same light plays the moon, on the other side of the sky.
    const up = Math.sin(a) > -0.12 ? 1 : -1;
    s.uSun.value.set(Math.cos(a) * up, Math.max(0.12, Math.sin(a) * up), 0.45).normalize();
    this.sun.color.copy(s.uSunColor.value);
    this.sun.intensity = 0.45 + day * 2.1;
    this.sun.position.copy(eye).addScaledVector(s.uSun.value, 90);
    this.sun.target.position.copy(eye);
    this.hemi.color.copy(this.top).lerp(this.low, 0.6);
    blend(this.hemi.groundColor, 'ground');
    this.hemi.intensity = 1.35 + day * 0.45;
    this.fog.color.copy(this.low);
    if (underwater) this.fog.color.setRGB(0.02, 0.2 * (0.2 + day), 0.24 * (0.2 + day));
    this.dome.position.copy(eye);
  }
}
