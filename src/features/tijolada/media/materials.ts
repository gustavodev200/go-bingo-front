import * as THREE from 'three';

/** Acabamentos: [aspereza, metal]. Metal negativo marca madeira, que ganha veio. */
export const FINISH = {
  plastic: [0.34, 0],
  skin: [0.3, 0],
  matte: [0.62, 0],
  rubber: [0.85, 0],
  cloth: [0.95, 0],
  steel: [0.34, 0.85],
  dark: [0.46, 0.7],
  brass: [0.28, 0.9],
  wood: [0.5, -1],
} as const;
export type Finish = keyof typeof FINISH;

const NOISE = `
float tjHash(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float tjNoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(tjHash(i),tjHash(i+vec3(1,0,0)),f.x),mix(tjHash(i+vec3(0,1,0)),tjHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(tjHash(i+vec3(0,0,1)),tjHash(i+vec3(1,0,1)),f.x),mix(tjHash(i+vec3(0,1,1)),tjHash(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

/**
 * PBR com cor, aspereza e metal nos vértices: uma arma de metal, madeira e borracha é uma malha só.
 * Um ruído leve no objeto tira o aspecto de cor chapada.
 */
export function surfaceMaterial(glow?: { color: string; power: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: glow?.color ?? '#000000',
    emissiveIntensity: glow?.power ?? 1,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 surf;\nvarying vec2 vSurf;\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vSurf;\nvarying vec3 vObj;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float tjWood = step(vSurf.y, -.5);
        float tjGrain = tjNoise(vObj * mix(vec3(140.), vec3(260., 260., 22.), tjWood));
        float tjWear = tjNoise(vObj * 17.);
        diffuseColor.rgb *= mix(.95 + tjGrain * .05 + tjWear * .06, .62 + tjGrain * .62, tjWood);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.x + (tjWear - .5) * .2 + (tjGrain - .5) * .1, .08, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(0., vSurf.y);');
  };
  m.customProgramCacheKey = () => 'tijolada-surface';
  return m;
}

/** Blocos do mapa: cada tijolo num tom, e escurecido perto do chão. */
export function brickShader(m: THREE.Material, side: boolean): void {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;\n${NOISE}`).replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec2 tjCell = floor(vMapUv${side ? '' : ' * .5'} + .001);
      float tjTone = tjHash(vec3(tjCell, dot(floor(vSpot * .35), vec3(1., 7., 13.))));
      float tjStain = tjNoise(vSpot * 1.3);
      diffuseColor.rgb *= .9 + tjTone * .13 + (tjStain - .5) * .12;
      ${side ? 'diffuseColor.rgb *= mix(.68, 1., smoothstep(-.1, 1.1, vSpot.y));' : ''}`,
    );
  };
  m.customProgramCacheKey = () => `tijolada-brick-${side}`;
}

export const SUN_DIR = new THREE.Vector3(-16, 30, 11).normalize();

/** Céu, sol e chão borrados: é o que o plástico e o metal refletem. */
export function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sun: { value: SUN_DIR } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 sun;
      void main(){ vec3 d = normalize(vDir);
        vec3 c = mix(vec3(.95,.97,1.), vec3(.26,.5,.92), smoothstep(0., .75, d.y));
        c = mix(c, vec3(.36,.29,.21), smoothstep(.02, -.12, d.y));
        float s = max(0., dot(d, sun));
        c += vec3(1.,.9,.7) * (pow(s, 260.) * 45. + pow(s, 12.) * .7);
        c += vec3(1.) * smoothstep(.9, .97, dot(d, normalize(vec3(.8,.35,.5)))) * 1.6;
        gl_FragColor = vec4(c, 1.); }`,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat);
  scene.add(ball);
  const gen = new THREE.PMREMGenerator(renderer);
  const target = gen.fromScene(scene, 0.01);
  gen.dispose();
  ball.geometry.dispose();
  mat.dispose();
  return target;
}
