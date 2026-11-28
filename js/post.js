import * as THREE from './three.module.js';

/** Fullscreen grade, a cheap 4-tap bloom, and an optional trail. */
export function createPost(renderer) {
  const rt = new THREE.WebGLRenderTarget(1, 1);
  const prev = new THREE.WebGLRenderTarget(1, 1);
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  prev.texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rt.texture },
      tPrev: { value: prev.texture },
      grade: { value: 1 },
      blur: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform sampler2D tPrev;
      uniform float grade;
      uniform float blur;
      varying vec2 vUv;
      void main() {
        vec4 src = texture2D(tDiffuse, vUv);
        vec3 c = src.rgb;
        vec2 o = vec2(0.0035, 0.0035);
        vec3 bloom = (
          texture2D(tDiffuse, vUv + vec2(o.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv + vec2(-o.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv + vec2(0.0, o.y)).rgb +
          texture2D(tDiffuse, vUv + vec2(0.0, -o.y)).rgb
        ) * 0.25;
        c += max(bloom - vec3(0.62), 0.0) * 0.85;
        vec3 warm = c * vec3(1.08, 0.97, 0.78) + vec3(0.035, 0.015, 0.0);
        warm.b *= 0.92;
        c = mix(c, warm, grade);
        vec3 trail = texture2D(tPrev, vUv).rgb;
        c = mix(c, trail, blur);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const blit = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture } },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec2 vUv;
      void main() { gl_FragColor = texture2D(tDiffuse, vUv); }
    `,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  const fs = new THREE.Scene();
  fs.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let blur = 0;
  let grade = 1;

  function resize(w, h) {
    rt.setSize(w, h);
    prev.setSize(w, h);
  }
  resize(renderer.domElement.width, renderer.domElement.height);

  return {
    setBlur(v) { blur = v; material.uniforms.blur.value = v; },
    setGrade(v) { grade = v; material.uniforms.grade.value = v; },
    get blur() { return blur; },
    resize,
    render(scene, camera) {
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      material.uniforms.tDiffuse.value = rt.texture;
      material.uniforms.grade.value = grade;
      material.uniforms.blur.value = blur;
      renderer.render(fs, cam);
      quad.material = blit;
      renderer.setRenderTarget(prev);
      renderer.render(fs, cam);
      renderer.setRenderTarget(null);
      quad.material = material;
    },
  };
}
