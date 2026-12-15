import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

// Tileable microstructure shared by the ground and architecture.
export function grain(random: () => number) {
  const bytes = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes.fill(176 + random() * 79, i, i + 3);
    bytes[i + 3] = 255;
  }
  const texture = new T.DataTexture(bytes, 256, 256);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const noise = `
float hash(vec2 p){
 vec3 v=fract(p.xyx*.1031); v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise2(vec2 p){
 vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
            mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 return .52*noise2(p)+.27*noise2(p*2.13)+.14*noise2(p*4.32)+.07*noise2(p*8.6);
}`;

export function reflection(coast: boolean, color: string) {
  const mirror = new Reflector(new T.PlaneGeometry(140, 140), {
    textureWidth: 512,
    textureHeight: 384,
    multisample: 0,
    color,
    shader: {
      uniforms: {
        textureMatrix: { value: null },
        color: { value: null },
        tDiffuse: { value: null },
        clock: { value: 0 },
        wave: { value: Number(coast) },
      },
      vertexShader: `uniform mat4 textureMatrix;
        varying vec4 projected; varying vec2 p;
        void main(){
          p=position.xy;
          projected=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `uniform sampler2D tDiffuse;
        uniform vec3 color; uniform float clock,wave;
        varying vec4 projected; varying vec2 p;
        ${noise}
        void main(){
          float grain=noise2(p*42.);
          float swell=fbm(p*vec2(1.5,14.)+vec2(clock*.4,clock*1.3));
          float puddle=smoothstep(.26,.68,fbm(p*vec2(.8,2.)));
          vec2 uv=projected.xy/projected.w;
          uv.y+=(swell-.5)*(.035+.12*wave)+(grain-.5)*.018;
          vec3 reflected=texture2D(tDiffuse,uv).rgb;
          float shine=mix(.15+.55*puddle,.68,wave);
          gl_FragColor=vec4(mix(color*.32,reflected,shine)+.035*grain,mix(.82,1.,wave));
          #include <colorspace_fragment>
        }`,
    },
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = 0.004;
  (mirror.material as T.ShaderMaterial).transparent = true;
  (mirror.material as T.ShaderMaterial).depthWrite = false;
  return mirror;
}

// A single cutout for all tree instances. Four intersecting planes give each
// crown depth and let light through individual gaps in the boughs.
export function cedar() {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 768;
  const c = canvas.getContext("2d")!;
  let seed = 129;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function branch(
    x: number,
    y: number,
    dx: number,
    dy: number,
    width: number,
    level: number,
  ) {
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + dx * 0.4, y + dy * 0.78, x + dx, y + dy);
    c.stroke();
    if (!level) return;
    for (let i = 0; i < 14; i++) {
      const f = i / 14;
      const size = (0.32 + random() * 0.48) * (1 - 0.65 * f);
      branch(
        x + dx * f,
        y + dy * f * (1.4 - 0.4 * f),
        dx * size * 0.56,
        (i % 2 ? -0.43 : 0.18) * Math.abs(dx) * size,
        Math.max(1.6, width * 0.46),
        level - 1,
      );
    }
  }
  c.lineCap = "round";
  for (let j = 0; j < 88; j++) {
    const f = j / 88,
      brightness = Math.floor(146 + random() * 98);
    c.strokeStyle =
      "rgb(" + brightness + "," + brightness + "," + brightness + ")";
    for (const side of [-1, 1])
      branch(
        192,
        18 + f * 620,
        side * (4 + f * 124) * (0.5 + random() * 0.58),
        8 + f * (30 + random() * 84),
        3 + f * 4,
        2,
      );
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    alphaTest: 0.36,
    side: T.DoubleSide,
    roughness: 1,
  });
}

export function flame(clock: { value: number }) {
  return new T.Mesh(
    new T.PlaneGeometry(2.2, 2.7),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { clock },
      vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 v; uniform float clock;
      ${noise}
      void main(){
        float swirl=fbm(v*vec2(5.,3.)-vec2(0.,clock*1.5));
        float heat=1.-length(vec2((v.x-.5+.15*(swirl-.5))*2.4,v.y*1.32))+.98*(swirl-.58);
        float alpha=smoothstep(.05,.44,heat)*smoothstep(0.,.1,v.y)*(1.-smoothstep(.7,.98,v.y));
        gl_FragColor=vec4(mix(vec3(1.,.09,.008),vec3(1.,.94,.38),smoothstep(.25,.83,heat)),alpha);
        #include <colorspace_fragment>
      }`,
    }),
  );
}
