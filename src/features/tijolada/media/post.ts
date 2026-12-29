import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** Borrão de movimento da câmera e separação de cores ao levar dano. O centro (a mira) fica sempre nítido. */
const LensShader = {
  uniforms: {
    tDiffuse: { value: null },
    move: { value: new THREE.Vector2() },
    pain: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 move; uniform float pain; varying vec2 vUv;
    void main(){
      vec2 c = vUv - .5;
      float edge = smoothstep(.04, .5, length(c));
      vec2 stepBy = move * edge / 6.;
      vec4 sum = vec4(0.);
      for (int i = 0; i < 7; i++) sum += texture2D(tDiffuse, vUv + stepBy * (float(i) - 3.));
      sum /= 7.;
      vec2 split = c * pain * .035 * edge;
      sum.r = mix(sum.r, texture2D(tDiffuse, vUv + split).r, step(.001, pain));
      sum.b = mix(sum.b, texture2D(tDiffuse, vUv - split).b, step(.001, pain));
      gl_FragColor = sum;
    }`,
};

/** Mapa → lente → mãos → brilho → tons. Só na qualidade alta. */
export class Post {
  private readonly composer: EffectComposer;
  private readonly lens = new ShaderPass(LensShader);
  private readonly hands: RenderPass;
  private readonly bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.55, 1);

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly world: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly handScene: THREE.Scene,
    private readonly handCamera: THREE.Camera,
  ) {
    this.composer = new EffectComposer(
      renderer,
      new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        samples: 4,
      }),
    );
    this.hands = new RenderPass(handScene, handCamera);
    this.hands.clear = false;
    this.hands.clearDepth = true;
    this.composer.addPass(new RenderPass(world, camera));
    this.composer.addPass(this.lens);
    this.composer.addPass(this.hands);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  /** Compila os materiais para o alvo do compositor: fora dele o programa seria outro. */
  warm(): void {
    this.renderer.setRenderTarget(this.composer.readBuffer);
    this.renderer.compile(this.world, this.camera);
    this.renderer.compile(this.handScene, this.handCamera);
    this.renderer.setRenderTarget(null);
  }

  setSize(w: number, h: number, ratio: number): void {
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
  }

  /** `x` e `y`: quanto a imagem andou, em fração da tela. */
  render(x: number, y: number, pain: number, hands: boolean): void {
    this.lens.enabled = pain > 0.02 || Math.hypot(x, y) > 0.006;
    (this.lens.uniforms.move.value as THREE.Vector2).set(x, y).clampLength(0, 0.045);
    this.lens.uniforms.pain.value = pain;
    this.hands.enabled = hands;
    this.composer.render();
  }

  dispose(): void {
    for (const p of this.composer.passes) p.dispose();
    this.composer.dispose();
  }
}
