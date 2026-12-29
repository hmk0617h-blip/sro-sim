// 언리얼에 쓴 에스로 모형의 결·그늘을 앱에 입힌다. cell_*.jpg: 한 칸(151.5mm)을 위에서 구운 그림(RG 결, B 그늘). 나머지는 언리얼 재질 그림.
import * as THREE from 'three';
export const H = { water:.0245, elec:.020 }, UPH = .0033; // 하판 높이(공식 도면), 상판 두께
const PLANK = [1.2, .19], SEG = 40;
export const walls = { n:{ value:0 }, s:{ value:Array.from({ length:SEG }, () => new THREE.Vector4()) } }; // 지금 방의 벽: 바닥과 벽이 만나는 곳에 그늘이 진다
export function setWalls(poly){ const n = Math.min(SEG, poly.length); for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i+1) % poly.length]; walls.s.value[i].set(a[0]/1000, a[1]/1000, b[0]/1000, b[1]/1000); } walls.n.value = n; }
const ROOM = `uniform vec4 uSeg[${SEG}]; uniform int uSegN; varying vec3 vWp;
float roomAO(vec3 w){ float d = 9.; for (int i = 0; i < ${SEG}; i++) { if (i >= uSegN) break; vec2 a = uSeg[i].xy, e = uSeg[i].zw-a, p = w.xz-a; d = min(d, length(p-e*clamp(dot(p, e)/max(dot(e, e), 1e-6), 0., 1.))); } return 1.-.42*exp(-d*7.)-.16*exp(-d*1.6); }`;
const hash = `float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); } vec2 h2(vec2 p){ return vec2(h1(p), h1(p+vec2(7.31, 3.77))); }`;
const wpV = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nq = instanceMatrix*q;\n#endif\nvWp = (modelMatrix*q).xyz; }'); };
const uni = s => { s.uniforms.uSeg = walls.s; s.uniforms.uSegN = walls.n; };
// 그늘은 간접빛에 다 먹이고 직접빛에는 조금만 먹인다
const AO = (ao, dir = '.35') => `{ float ao = ${ao}; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao*ao; reflectedLight.directDiffuse *= mix(1., ao, ${dir}); reflectedLight.directSpecular *= ao; }`;
const hook = (m, k, f) => { m.onBeforeCompile = f; m.customProgramCacheKey = () => 'real-'+k; return m; };

// 그림을 다 받은 뒤에 앱이 시작한다(제품 사진도 이 그림으로 찍는다)
const TL = new THREE.TextureLoader(), at = import.meta.url.replace(/[^/]*$/, '')+'real/', grey = () => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#8080ff'; g.fillRect(0, 0, 4, 4); return new THREE.CanvasTexture(c); },
  get = async (n, rgb) => { let x = null; for (let k = 0; k < 3 && !x; k++) x = await TL.loadAsync(at+n+'.jpg').catch(() => new Promise(r => setTimeout(r, 400*(k+1), null))); x ||= grey(); // 그림 하나를 못 받아도 앱은 열린다
    x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (rgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
const NAMES = { char:['char', 1], charN:['char_nr'], low:['cell_low'], lowE:['cell_lowE'], up:['cell_up'], sheet:['sheet', 1], foil:['foil_n'], wood:['wood', 1], conc:['conc', 1] };
export const tx = Object.fromEntries(await Promise.all(Object.entries(NAMES).map(async ([k, v]) => [k, await get(...v)])));
// 차콜 판. cell이 있으면 칸마다 구운 결과 그늘을 쓰고, 없으면(터미널) 꼭짓점 색을 그늘로 쓴다. 판마다 무늬 자리와 방향이 다르다
export function charMat(tx, cell, { tint = 1, ...o } = {}){
  const m = new THREE.MeshStandardMaterial({ map:tx.char, roughness:1, metalness:0, vertexColors:!cell, ...o }), vc = m.vertexColors;
  return hook(m, 'char'+(cell ? 'c' : vc ? 't' : 'k')+tint, s => { uni(s); wpV(s); s.uniforms.tNR = { value:tx.charN }; if (cell) s.uniforms.tCell = { value:cell };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCell; varying vec3 vPiece; varying vec3 vOn; varying vec2 vPl; varying vec2 vOff;\n'+hash).replace('#include <begin_vertex>', `#include <begin_vertex>
      vCell = uv; vOn = normal; vPiece = vec3(1., 0., .37); vPl = position.xz;
      #ifdef USE_INSTANCING
      vPl += instanceMatrix[3].xz;
      #endif
      #ifdef USE_INSTANCING_COLOR
      vPiece = instanceColor;
      #endif
      vOff = h2(vec2(vPiece.z*91.7, vPiece.z*37.1));`).replace('#include <color_vertex>', cell ? '' : '#include <color_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform mat3 normalMatrix; uniform sampler2D tNR; uniform sampler2D tCell; varying vec2 vCell; varying vec3 vPiece; varying vec3 vOn; varying vec2 vPl; varying vec2 vOff;\n${ROOM}\nvec2 cuv; vec3 bk; float flatTop;`)
      .replace('#include <map_fragment>', `flatTop = smoothstep(.85, .97, vOn.y); cuv = (vPiece.y > .5 ? vPl.yx : vPl)*1.25+vOff; if (flatTop < .5) cuv += vec2(vWp.y*1.25);
      bk = ${cell ? 'texture2D(tCell, vCell).rgb' : 'vec3(.5, .5, 1.)'}; vec3 ch = texture2D(map, cuv).rgb; float lum = dot(ch, vec3(.33)); ch = mix(ch, vec3(lum), .35)*vec3(1.03, 1., .965); diffuseColor.rgb *= ch*vPiece.x*${tint.toFixed(2)}; diffuseColor.rgb *= mix(.55, 1., bk.b*bk.b);`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'vec3 nr = texture2D(tNR, cuv).rgb; float roughnessFactor = clamp(.34+nr.b*.62, .3, 1.);')
      .replace('#include <normal_fragment_maps>', `{ vec2 g = (bk.rg*2.-1.); vec2 d = (nr.rg*2.-1.)*.55; vec3 n = normalize(vec3(g.x+d.x, sqrt(max(.05, 1.-dot(g, g))), g.y-d.y)); vec3 gn = normalize(vOn+vec3(d.x, 0., d.y)*.5); normal = normalize(normalMatrix*mix(gn, n, flatTop)); }`)
      .replace('#include <aomap_fragment>', AO(`${cell ? 'mix(.42, 1., bk.b)*mix(.55, 1., flatTop)' : vc ? 'mix(.3, 1., clamp(vColor.g*1.25, 0., 1.))' : '1.'}*roomAO(vWp)`, '.3')); });
}
// 배관과 전열선: 홈에 잠긴 아래쪽은 어둡다
export function pipeMat(m){ return hook(m, 'pipe', s => { uni(s); wpV(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNy = normal.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vNy;\n${ROOM}`).replace('#include <aomap_fragment>', AO('mix(.16, 1., smoothstep(-.55, .95, vNy))*roomAO(vWp)', '.6')); }); }
export const sheetMat = tx => hook(new THREE.MeshStandardMaterial({ color:'#d2d4d6', map:tx.sheet, normalMap:tx.foil, normalScale:new THREE.Vector2(.55, .55), roughness:.36, metalness:.72, side:THREE.DoubleSide }), 'sheet', s => { uni(s); wpV(s);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${ROOM}`).replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/vNormalMapUv/g, '(vNormalMapUv*3.)')).replace('#include <aomap_fragment>', AO('roomAO(vWp)', '.5')); });
// 강마루: 1200×190 한 장마다 나뭇결 자리와 밝기가 다르고, 이음은 살짝 꺾여 있다
export const woodMat = tx => hook(new THREE.MeshStandardMaterial({ map:tx.wood, roughness:.42, metalness:0, side:THREE.DoubleSide }), 'wood', s => { uni(s); wpV(s);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform mat3 normalMatrix;\n${hash}\n${ROOM}\nvec2 pe; float jn;`)
    .replace('#include <map_fragment>', `{ vec2 P = vec2(${PLANK[0]}, ${PLANK[1]}); float r = floor(vWp.z/P.y), x = vWp.x+h1(vec2(r, 3.))*P.x, c = floor(x/P.x); vec2 f = vec2(fract(x/P.x), fract(vWp.z/P.y)), id = vec2(c, r), h = h2(id); float row = floor(h.x*8.);
      vec2 q = vec2((f.x*P.x)*.8+h.y*3.7, (row+.06+f.y*.88)/8.); vec3 w = textureGrad(map, q, dFdx(vWp.xz)*.8, dFdy(vWp.xz)*.8).rgb; diffuseColor.rgb *= w*(.9+.2*h1(id+5.))*vec3(1.12, 1.08, 1.02);
      vec2 dm = min(f, 1.-f)*P; pe = (step(.5, f)*2.-1.)*(1.-smoothstep(vec2(.0004), vec2(.0016), dm)); float fw = max(fwidth(vWp.x), fwidth(vWp.z)); float e = min(dm.x, dm.y); jn = 1.-smoothstep(.0005, .0005+max(.0011, fw), e); jn *= clamp(.0032/max(fw, .0011), .22, 1.); diffuseColor.rgb *= 1.-.72*jn; }`)
    .replace('#include <normal_fragment_maps>', 'normal = normalize(normal+normalMatrix*vec3(pe.x, 0., pe.y)*.35);')
    .replace('#include <aomap_fragment>', AO('roomAO(vWp)', '.45')); });
export const concMat = tx => hook(new THREE.MeshStandardMaterial({ map:tx.conc, bumpMap:tx.conc, bumpScale:1.2, roughness:.92, side:THREE.DoubleSide }), 'conc', s => { uni(s); wpV(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${ROOM}`).replace('#include <aomap_fragment>', AO('roomAO(vWp)', '.5')); });
// 벽: 바닥 가까이는 살짝 어둡다
export const wallMat = o => hook(new THREE.MeshStandardMaterial(o), 'wall', s => { wpV(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <aomap_fragment>', AO('1.-.34*exp(-max(vWp.y, 0.)*5.)-.12*exp(-max(vWp.y, 0.)*1.3)', '.4')); });
