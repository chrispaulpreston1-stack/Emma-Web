/* Body map 3D view. Plain WebGL2, no library.
   Draws the packed anatomy, handles turning and zooming, and says what was touched.
   Licence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), the same as the model it shows.
   The model is changed from Z-Anatomy (https://www.z-anatomy.com), CC BY-SA 4.0, which is built on BodyParts3D,
   (c) The Database Center for Life Science licensed under CC Attribution 4.0 International. What was changed: see LICENCE.txt. */
(function () {
'use strict';
const LAYERS = ['skin', 'muscles', 'ligs', 'bones'];
const SHOW = { skin: ['skin'], muscles: ['bones', 'ligs', 'muscles'], ligs: ['bones', 'ligs'], bones: ['bones'] };
const FOV = 26 * Math.PI / 180, MID = 80.5, MAXSPOT = 12;

const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const COL = {
  skin: [lin('#CFA98C'), lin('#1B6A6C')], muscles: [lin('#AE5040'), lin('#E9DBC6')],
  ligs: [lin('#3FA8A2'), lin('#5DBDB5')], ligsPale: [lin('#DCCDB6'), lin('#E9DBC6')], bones: [lin('#E3D5BD'), lin('#E3D5BD')]
};

const HAIR = lin('#5A4231'), WHORL = [[0, 166.5, -6.5, 1.0], [0, 165.2, -9.0, -.576]]; // where the hair grows from: the crown for him, the bun for her
const v3 = h => 'vec3(' + lin(h).map(v => v.toFixed(4)).join(', ') + ')', SLATE = v3('#33424C'), TEAL = v3('#1E7A7A'), PALE = v3('#D3E5E3'); // the kit

const VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aNor; layout(location=2) in vec2 aAT; layout(location=3) in uint aPart; layout(location=4) in float aFib;
uniform mat4 uVP; uniform vec3 uBB, uSpan; uniform float uMir, uPuff;
invariant gl_Position;
out vec3 vP; out vec3 vN; out vec2 vA; out float vF; flat out int vId;
vec3 dec(vec2 e){ vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
void main(){ vec3 n = dec(aNor), p = uBB + aPos * uSpan + n * uPuff; p.x *= uMir; n.x *= uMir; vP = p; vN = n; vA = aAT; vF = aFib * .02; vId = int(aPart) * 2 + (uMir < 0. ? 1 : 0); gl_Position = uVP * vec4(p, 1.); }`;

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec3 vP; in vec3 vN; in vec2 vA; in float vF; flat in int vId;
uniform sampler2D uState; uniform vec2 uCut; uniform float uTime;
float edge(){ return vP.y + sin(vP.x * .3 + vP.z * .2 + uTime * 3.) * .5; }
void clip(vec4 st){ float e = edge(); if (e < uCut.x || e > uCut.y || st.b > .98) discard; }`;

/* depth first, so the costly colouring only runs on what can be seen */
const DFS = COMMON + `
out vec4 o;
void main(){ clip(texelFetch(uState, ivec2(vId, 0), 0)); o = vec4(0.); }`;

const NOISE = `float h1(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y), mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 heat(float l){ vec3 a = vec3(.86,.42,.10), b = vec3(.80,.10,.045), c = vec3(.60,.012,.022); return l < .5 ? mix(a, b, l * 2.) : mix(b, c, l * 2. - 1.); }
`;

const FS = COMMON + `
uniform vec3 uEye, uC0, uC1, uRight, uUp; uniform int uKind, uNS; uniform vec4 uSpot[${MAXSPOT}]; uniform vec4 uSpotN[${MAXSPOT}]; uniform float uGhost; uniform vec3 uHairC; uniform vec4 uHair;
out vec4 o;
${NOISE}// one set of fibre bundles s cm wide: x = how far into the groove, y = slope across it. Fades out before it gets too fine to draw.
vec2 bundle(float v, float s, float w){ float k = v / s, q = k + .22 * sin(k * 1.93) + .11 * sin(k * 4.7 + 1.), dq = 1. + .4246 * cos(k * 1.93) + .517 * cos(k * 4.7 + 1.), f = fract(q) - .5, a = smoothstep(.62, .20, w / s); return vec2(pow(abs(f) * 2., 3.), 24. * f * abs(f) * dq / s) * a; }
float n1(float x){ float i = floor(x), f = fract(x); return mix(fract(sin(i * 12.9898) * 43758.5453), fract(sin((i + 1.) * 12.9898) * 43758.5453), f * f * (3. - 2. * f)); }
float tone(float v, float s){ float k = v / s; return fract(sin(floor(k + .22 * sin(k * 1.93) + .11 * sin(k * 4.7 + 1.)) * 12.9898) * 43758.5453) - .5; }
void main(){
  vec4 st = texelFetch(uState, ivec2(vId, 0), 0);
  vec3 V = normalize(uEye - vP), N = normalize(vN); float nv = dot(N, V); if (nv < -.15) { N = -N; } nv = max(abs(nv), 0.);
  if (uGhost > 0.) { float g = pow(1. - nv, 2.4); o = vec4(vec3(.42,.80,.78) * (.35 + g), (.05 + g * .55) * uGhost); return; }
  float ao = clamp(vA.x * 1.18, 0., 1.); ao = mix(.12, 1., ao * ao * .45 + ao * .55);
  vec3 F = normalize(cross(uRight, uUp));                       // towards the eye
  vec3 K = normalize(uRight * -.55 + uUp * .62 + F * .75), L2 = normalize(uRight * .9 + uUp * .1 + F * .25), R = normalize(uRight * .35 + uUp * .5 - F * .9);
  float t = smoothstep(.25, .75, vA.y); vec3 base = mix(uC0, uC1, t); float spec = .10;
  float skin = 0., tight = 26.; vec3 hairGlow = vec3(0.);
  int what = uKind != 0 ? 0 : vA.y > .97 ? 4 : vA.y > .66 ? 3 : vA.y > .40 ? 2 : vA.y > .10 ? 1 : 0; bool his = uHair.w > .9; float nail = uKind == 0 && what == 0 ? smoothstep(.015, .045, vA.y) : 0.;       // 0 skin, 1 shorts, 2 top, 3 hair, 4 lashes
  float cov = 0., run = 0., hf = fwidth(vP.x) + fwidth(vP.y) + fwidth(vP.z); vec2 hc = vec2(0.); // cov: how much of this point is hair. His is cropped and faded at the sides, so skin shows between short hairs; hers is combed back to a bun
  if (what == 3) { vec3 q = vP - uHair.xyz; vec2 r = vec2(q.x, dot(q, vec3(0., cos(uHair.w), -sin(uHair.w)))); run = length(q); hc = r / max(length(r), .05) * 6.;   // hc goes round a circle, so the strands meet up at the back
    float h = (vA.y - .70) / .25, f = his ? smoothstep(.09, .02, hf) : smoothstep(.16, .05, hf), n = mix(.5, his ? ns(vP * 15.) * .5 + ns(vP * 31.) * .5 : ns(vec3(hc * 7., run * .1)) * .5 + ns(vec3(hc * 16., run * .2 + 4.)) * .5, f);
    cov = his ? smoothstep(.06 + n * .14, .68 + n * .14, h) * .975 : smoothstep(.10 + n * .16, .60 + n * .12, h); }
  if (uKind == 0 && (what == 0 || what == 4 || (what == 3 && cov < .999))) { // skin: a little warmer at the hands, feet, knees, elbows, and face; faint mottling; fine texture close up
    skin = 1.; float ax = abs(vP.x), y = vP.y, z = vP.z; float warm = .55 * smoothstep(90., 80., y) * smoothstep(21., 24., ax) + .5 * smoothstep(9., 4., y) + .4 * exp(-pow((y - 48.) / 5., 2.)) * smoothstep(0., 4., z) + .35 * exp(-pow((y - 111.) / 4., 2.)) * smoothstep(-5., -8., z) * smoothstep(17., 19., ax) + .35 * smoothstep(150., 156., y) * smoothstep(5., 8., z) * smoothstep(168., 162., y);
    float m = ns(vP * .55) * .6 + ns(vP * 1.9) * .4; base = mix(uC0, uC0 * vec3(1.05, .80, .72), clamp(warm * .8 + (m - .5) * .5, 0., 1.)); base *= .97 + .06 * ns(vP * 4.);
    float w = fwidth(vP.x) + fwidth(vP.y) + fwidth(vP.z), fine = smoothstep(.10, .02, w); fine *= 1. - cov; if (fine > 0.) { vec3 e = vec3(.03, 0., 0.); float n0 = ns(vP * 16.); N = normalize(N - fine * .055 * vec3(ns(vP * 16. + e.xyy * 16.) - n0, ns(vP * 16. + e.yxy * 16.) - n0, ns(vP * 16. + e.yyx * 16.) - n0) * 3.); } spec = .13; tight = 18.;
    base = mix(base, vec3(.80, .56, .46), nail * .45); spec += nail * .22; tight += nail * 40.;
    if (his) { vec2 b = vec2(vP.x / .46, (y - 100.9) / .60); base *= 1. - .42 * exp(-dot(b, b) * 1.3) * step(0., z); } } // the navel; hers is under the waistband
  if (uKind == 0 && what != 1 && what != 2) { // brows and lashes, and hair with a soft sheen along the strands
    float ax = abs(vP.x), by = 161.75 + .50 * smoothstep(1.2, 3.8, ax) - .85 * smoothstep(3.8, 5.7, ax), bt = mix(.30, .10, smoothstep(2.2, 5.4, ax)), brow = smoothstep(bt + .16, bt * .4, abs(vP.y - by)) * smoothstep(1.0, 1.5, ax) * smoothstep(5.6, 4.9, ax) * smoothstep(5., 6.5, vP.z) * float(what == 0);
    vec2 bq = vec2(vP.y * .88 - ax * .47, ax * .88 + vP.y * .47); base = mix(base, uHairC, brow * (.36 + .44 * mix(.5, smoothstep(.20, .80, ns(vec3(bq * vec2(21., 3.2), 2.)) * .55 + ns(vec3(bq * vec2(40., 5.), 6.)) * .45), smoothstep(.12, .03, hf)))); float lips = smoothstep(1., .55, length(vec2(ax / 2.5, (vP.y - 152.85) / 1.15))) * smoothstep(7.6, 8.6, vP.z) * float(what == 0); base = mix(base, base * vec3(.98, .70, .66), lips * (his ? .50 : .66)); if (what == 4) base = mix(base, uHairC, .8);
    if (what == 3 && his) { float w = hf * .6, a = mix(.5, ns(vP * 6.5), smoothstep(.30, .08, hf)), b = mix(.5, ns(vP * 17. + 7.), smoothstep(.115, .035, hf)); base = mix(base, uHairC * (.36 + .17 * a + .17 * b), cov); skin = 1. - cov; spec *= 1. - cov; }
    else if (what == 3) { vec3 q = vP - uHair.xyz; float w = hf * .6, f2 = smoothstep(.35, .08, w), f3 = smoothstep(.13, .04, w);
      float s1 = ns(vec3(hc * 1.5, run * .13)), s2 = mix(.5, ns(vec3(hc * 5., run * .3 + 9.)), f2), s3 = mix(.5, ns(vec3(hc * 14., run * .5 + 5.)), f3);
      vec3 T = normalize(q - N * dot(q, N)), S = cross(N, T); N = normalize(N + S * cov * ((s1 - .5) * .42 + (s2 - .5) * .42 + (s3 - .5) * .30)); base = mix(base, uHairC * (.72 + .30 * s1 + .30 * s2 + .22 * s3), cov); skin = 1. - cov; spec *= 1. - cov;
      vec3 K2 = normalize(uRight * -.55 + uUp * .62 + normalize(cross(uRight, uUp)) * .75), H2 = normalize(K2 + V); float th = dot(T, H2) + (s2 - .5) * .25; hairGlow = vec3(.62, .50, .38) * pow(max(0., 1. - th * th), 34.) * .05 + uHairC * pow(max(0., 1. - th * th), 7.) * .22; hairGlow *= cov; }
  }
  if (uKind == 0 && (what == 1 || what == 2)) { // sportswear, slate with teal: elastic waistband, side panels with a fine piping, bound edges, stitching, and a knit you only see close up
    float y = vP.y, z = vP.z, ax = abs(vP.x), w = fwidth(y) + .012, e = what == 2 ? (vA.y - .44) * 10. : his ? y - 62.5 - 2.6 * smoothstep(.35, 1., (ax - 8.9) / length(vec2(ax - 8.9, z + 1.7))) : y - 67., ew = fwidth(e) + .012; vec3 slate = ${SLATE}, teal = ${TEAL}, pale = ${PALE};   // e: cm in from the cut edge
    float top = what == 1 ? (his ? 92.7 : 95.6) : 113.2, band = what == 1 ? smoothstep(top - w, top + w, y) : smoothstep(top + w, top - w, y), stitch = smoothstep(.09 + w, .02, abs(y - top)), rows, trim = 0.;
    if (what == 1) {
      float a = abs(z + (his ? 1.9 : 2.1) - 1.7 * smoothstep(86., 97., y)), aw = fwidth(a) + .02, wide = his ? mix(3.1, 1.5, smoothstep(64., 92., y)) : mix(1.5, 2.3, smoothstep(68., 84., y)) - .9 * smoothstep(86., 95., y), side = smoothstep(6., 9., ax) * smoothstep(.15, .45, abs(normalize(vN).x)) * (1. - band);
      base = mix(slate, teal, smoothstep(wide + aw, wide - aw, a) * side); base = mix(base, pale, smoothstep(.13 + aw, .13 - aw, abs(a - wide)) * side * .8); base = mix(base, slate * .74, band); if (his) base = mix(base, teal * 1.15, smoothstep(.36 + w, .36 - w, abs(y - 94.7)));
      rows = max(smoothstep(.06 + ew, .01, abs(e - 1.5)), smoothstep(.06 + ew, .01, abs(e - 1.85))); }
    else { trim = smoothstep(.75 + ew, .75 - ew, e) * smoothstep(top, top + 1.5, y); base = mix(teal, slate, max(trim, band)); rows = smoothstep(.06 + ew, .01, abs(e - .95)) * smoothstep(top, top + 1.5, y); }
    base *= 1. - .34 * max(stitch, rows * (1. - band));
    float k = y * 5.5 + vP.x * .4, knit = (abs(fract(k) - .5) * 2. - .5) * smoothstep(.6, .15, fwidth(k)), r = (vP.x + z * 1.3) * 3.2, rib = (abs(fract(r) - .5) * 2. - .5) * smoothstep(.6, .15, fwidth(r)); base *= 1. + knit * .09 * (1. - band); base *= 1. + rib * band * .24; base *= .95 + .10 * ns(vP * .7); spec = .07; tight = 9.; t = 1.; }
  if (uKind == 1 || uKind == 2) {
    vec3 X = dFdx(vP), Y = dFdy(vP); float fx = dFdx(vF), fy = dFdy(vF), w = length(vec2(fx, fy)); vec3 a = cross(Y, N), b = cross(N, X); float det = dot(X, a);
    vec3 g = abs(det) > 1e-9 ? (a * fx + b * fy) / det : vec3(0.); float gl = length(g); g *= min(1., 1.6 / max(gl, 1e-4)); float calm = smoothstep(4., 1.8, gl);
    vec2 h = uKind == 1 ? bundle(vF, 1.15, w) * .50 + bundle(vF + 7., .46, w) * .30 + bundle(vF + 3., .15, w) * .22 : bundle(vF, .42, w) * .5 + bundle(vF + 3., .16, w) * .3;
    h *= calm; float soft = uKind == 1 ? mix(1., .38, t) : .75;
    N = normalize(N - g * h.y * soft * .052); base *= 1. - min(.5, h.x * .46 * soft); if (uKind == 1) base *= 1. + tone(vF + 7., .46) * .13 * smoothstep(.5, .15, w / .46) * calm * soft + tone(vF, 1.15) * .08 * calm;
    if (uKind == 1) { base *= mix(.90 + .2 * ns(vP * 1.3), 1., t); spec = mix(.15, .24, t); } else spec = .20;
  }
  if (uKind == 3) { base *= .94 + .1 * ns(vP * 2.); spec = .08; }
  float glow = 0., lvl = st.r; vec3 hot = heat(lvl);
  if (lvl > .001) { float pulse = .9 + .1 * sin(uTime * 2.4); base = mix(base, hot, .9); glow = .32 * pulse; }
  for (int i = 0; i < uNS; i++) { float d = distance(vP, uSpot[i].xyz) / uSpot[i].w; if (d < 1.12) { float s = smoothstep(-.45, .1, dot(N, uSpotN[i].xyz)); float a = smoothstep(1., .5, d) * s, ring = smoothstep(.05, 0., abs(d - 1.)) * s; vec3 hc = heat(uSpotN[i].w); base = mix(base, hc, max(a * .84, ring * .85)); glow = max(glow, a * .24); hot = hc; } }
  base = mix(base, base * .55 + vec3(.40,.43,.40), st.g * .62);
  float kr = dot(N, K), fd = max(0., dot(N, L2)), up = N.y * .5 + .5; vec3 wr = mix(vec3(.18), vec3(.46, .24, .15), skin), kd = max(vec3(0.), (kr + wr) / (1. + wr)); kd = mix(kd, kd * sqrt(kd + .02), skin * .5); vec3 aoc = mix(vec3(ao), pow(vec3(ao), vec3(.72, 1., 1.12)), skin);
  vec3 amb = mix(vec3(.06,.11,.12), vec3(.27,.30,.30), up);
  vec3 c = base * (amb * aoc + vec3(1.08,.99,.87) * kd * mix(vec3(.35), vec3(1.), aoc) + vec3(.10,.27,.28) * fd * ao);
  vec3 H = normalize(K + V); float nh = max(0., dot(N, H)); c += spec * pow(nh, tight) * ao * vec3(1.,.96,.9); c += skin * .05 * pow(nh, 70.) * ao + hairGlow * ao;
  float fr = pow(1. - nv, 3.); c += vec3(.36,.78,.76) * fr * (.22 + .9 * max(0., dot(N, R))) * mix(.35, 1., ao);
  c += hot * glow + st.g * fr * vec3(.5,.7,.68);
  float e = edge(), w = min(abs(e - uCut.x), abs(e - uCut.y)); c += vec3(.45,1.,.95) * smoothstep(1.6, 0., w) * .9;
  c = c * (1. + c * .12) / (1. + c * .38);
  o = vec4(pow(c * 1.16, vec3(1. / 2.2)), 1.);
}`;

/* the hair itself: a stack of thin layers over the scalp, each showing only the strands long enough to reach it. His stands up and leans forward
   from the crown, short at the sides; hers lies flat, combed back to the bun, with finer hairs along the hairline */
const SVS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aNor; layout(location=2) in vec2 aAT; layout(location=3) in uint aPart;
uniform mat4 uVP; uniform vec3 uBB, uSpan; uniform float uN; uniform vec4 uHair;
out vec3 vP; out vec3 vN; out vec2 vA; out float vF; flat out int vId; out vec3 vR; out vec3 vT;
vec3 dec(vec2 e){ vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
void main(){ float mir = (gl_InstanceID & 1) == 0 ? 1. : -1.; vec3 n = dec(aNor), p = uBB + aPos * uSpan; p.x *= mir; n.x *= mir; float t = (float(gl_InstanceID >> 1) + 1.) / uN, h = clamp((aAT.y - .70) / .25, 0., 1.); bool his = uHair.w > .9;
  vec3 q = p - uHair.xyz, T = q - n * dot(q, n); T /= max(length(T), .8); float crown = smoothstep(160.5, 168., p.y + .12 * min(p.z, 0.)), len = (his ? mix(.10, .85, crown) : .13) * (.25 + .75 * smoothstep(0., .7, h)), lean = his ? .85 - .45 * smoothstep(3., 8., p.z) * crown : 0.;
  vR = p; vN = n; vA = aAT; vF = t; vId = int(aPart) * 2 + (gl_InstanceID & 1); vP = p + len * (n * t * (1. - .25 * lean * t) + T * lean * t * t); vT = his ? n + T * 2. * lean * t : T; gl_Position = uVP * vec4(vP, 1.); }`;
const SFS = COMMON + `
in vec3 vR; in vec3 vT; uniform vec3 uEye, uRight, uUp, uHairC; uniform vec4 uHair; uniform int uNS; uniform vec4 uSpot[${MAXSPOT}]; uniform vec4 uSpotN[${MAXSPOT}];
out vec4 o;
${NOISE}void main(){
  vec4 st = texelFetch(uState, ivec2(vId, 0), 0); clip(st); bool his = uHair.w > .9; float t = vF, h = clamp((vA.y - .70) / .25, 0., 1.), hf = fwidth(vR.x) + fwidth(vR.y) + fwidth(vR.z), a, b;
  if (his) { float k = smoothstep(.40, .95, h); a = mix(.5, ns(vR * 5.5), smoothstep(.36, .10, hf) * (.25 + .75 * k)); b = mix(.5, mix(ns(vR * 29. + 3.), ns(vR * 15. + 7.), k), smoothstep(mix(.07, .13, k), mix(.02, .04, k), hf)); }
  else { vec3 q = vR - uHair.xyz; vec2 r = vec2(q.x, dot(q, vec3(0., cos(uHair.w), -sin(uHair.w)))), hc = r / max(length(r), .05) * 6.; float run = length(q); a = mix(.5, ns(vec3(hc * 5., run * .3 + 9.)), smoothstep(.55, .14, hf)); b = mix(.5, ns(vec3(hc * 15., run * .55 + 5.)), smoothstep(.20, .06, hf)); }
  float s = .08 + .10 * smoothstep(.05, .22, hf), al = smoothstep(-s, s, .62 + (a - .5 + (b - .5) * 1.7) * mix(his ? .30 : .16, 1., smoothstep(.30, his ? .85 : 1., h)) - t * .92 - (1. - h) * (his ? mix(.84, .62, smoothstep(160., 155., vR.y)) : .45)); if (al < .02) discard;
  vec3 V = normalize(uEye - vP), N = normalize(vN), F = normalize(cross(uRight, uUp)), T = normalize(vT), K = normalize(uRight * -.55 + uUp * .62 + F * .75), L2 = normalize(uRight * .9 + uUp * .1 + F * .25), R = normalize(uRight * .35 + uUp * .5 - F * .9); float nv = max(dot(N, V), 0.); if (!his) al *= smoothstep(.12, .86, h + (b - .5) * .16); else al *= smoothstep(.02, .62, h + (b - .5) * .12) * mix(1., smoothstep(-.07, .07, .14 + .30 * ns(vR * 6.) - t), smoothstep(.55, .18, nv)); if (al < .02) discard;
  float ao = clamp(vA.x * 1.18, 0., 1.); ao = mix(.12, 1., ao * ao * .45 + ao * .55);
  vec3 base = uHairC * (his ? mix(.62, 1.06, t) * (.74 + .30 * b + .20 * a) : mix(.80, 1.10, t) * (.62 + .50 * b + .26 * a)), hot = vec3(0.); float glow = 0.;
  if (st.r > .001) { hot = heat(st.r); base = mix(base, hot * (.75 + .5 * b), .86); glow = .30; }
  for (int i = 0; i < uNS; i++) { float d = distance(vP, uSpot[i].xyz) / uSpot[i].w; if (d < 1.12) { float w = smoothstep(-.45, .1, dot(N, uSpotN[i].xyz)), k = max(smoothstep(1., .5, d) * .84, smoothstep(.05, 0., abs(d - 1.)) * .85) * w; vec3 q = heat(uSpotN[i].w); base = mix(base, q * (.75 + .5 * b), k); if (k > .05) { hot = q; glow = max(glow, k * .28); } } }
  base = mix(base, base * .55 + vec3(.40,.43,.40), st.g * .62);
  float kr = dot(N, K), tk = dot(T, K), kd = max(0., (kr + .30) / 1.30) * mix(1., sqrt(max(0., 1. - tk * tk)), .5); vec3 H = normalize(K + V); float th = dot(T, H) + (b - .5) * .35, sh = max(0., 1. - th * th);
  vec3 c = base * (mix(vec3(.06,.11,.12), vec3(.27,.30,.30), N.y * .5 + .5) * ao + vec3(1.08,.99,.87) * kd * mix(.35, 1., ao) + vec3(.10,.27,.28) * max(0., dot(N, L2)) * ao) + (vec3(.62,.50,.38) * pow(sh, 28.) * (his ? .05 : .16) + uHairC * pow(sh, 7.) * (his ? .22 : .40)) * kd * t * ao;
  c += vec3(.36,.78,.76) * pow(1. - nv, 3.) * (.03 + .16 * max(0., dot(N, R))) * mix(.35, 1., ao) + hot * glow; float e = edge(), w = min(abs(e - uCut.x), abs(e - uCut.y)); c += vec3(.45,1.,.95) * smoothstep(1.6, 0., w) * .9;
  c = c * (1. + c * .12) / (1. + c * .38); o = vec4(pow(c * 1.16, vec3(1. / 2.2)), 1.) * al;
}`;

const PFS = COMMON + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform int uLay;
void main(){ vec4 st = texelFetch(uState, ivec2(vId, 0), 0); clip(st); if (st.b > .4) discard; int id = vId + 1; o0 = vec4(float(id & 255), float(id >> 8), float(uLay), 255.) / 255.;
  float z = gl_FragCoord.z; vec4 p = fract(z * vec4(1., 255., 65025., 16581375.)); p -= p.yzww * vec4(1. / 255., 1. / 255., 1. / 255., 0.); o1 = p; }`;

const FVS = `#version 300 es
precision highp float; uniform mat4 uVP; out vec2 q; void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; gl_Position = uVP * vec4(q.x * 54., -.6, q.y * 54., 1.); gl_Position.z = 0.; }`; // drawn first and never in front, so how far off it is doesn't matter: this keeps its far edge from being cut off
const FFS = `#version 300 es
precision highp float; in vec2 q; out vec4 o; void main(){ float r = length(q); float a = .50 * exp(-r * r * 14.) + .16 * smoothstep(1., .1, r); float ring = smoothstep(.012, 0., abs(r - .93)) * .30; o = vec4(vec3(.01,.07,.08) * (a) + vec3(.45,.85,.82) * ring, a + ring); }`;

/* The model is a man's body. This reshapes it to a woman's proportions, the same smooth change for every layer: narrower neck, ribs, waist, and
   shoulders, wider pelvis, slimmer arms. Ratios follow published body-measurement surveys, at the same height. The build reads this block too. */
/*SHAPE*/
const womanShape = (() => {
  const tab = s => { const a = s.split(' ').map(q => q.split(':').map(Number)).sort((p, q) => p[0] - q[0]); let o = Array.from({ length: 361 }, (_, i) => { const y = i * .5; let k = 0; while (k < a.length - 2 && a[k + 1][0] < y) k++; const f = Math.max(0, Math.min(1, (y - a[k][0]) / (a[k + 1][0] - a[k][0]))); return a[k][1] + (a[k + 1][1] - a[k][1]) * f; });
    for (let n = 0; n < 10; n++) o = o.map((v, i) => (o[Math.max(0, i - 1)] + 2 * v + o[Math.min(360, i + 1)]) / 4); return y => { const f = Math.max(0, Math.min(359.99, y * 2)), i = f | 0; return o[i] + (o[i + 1] - o[i]) * (f - i); }; };
  const S = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const kx = tab('172:1 160:.985 155:.955 150:.915 146:.855 142:.885 138:.905 131:.905 124:.91 117:.905 110:.885 104:.885 98:.965 92:1.045 86:1.09 80:1.085 0:1.085'), kz = tab('172:1 160:1 155:.97 150:.92 146:.865 140:.89 131:.91 122:.91 113:.90 105:.90 98:.96 90:1.02 84:1.03 0:1.03'),
    zc = tab('172:-1 158:.2 150:.6 146:-2 140:-3 131:-.8 121:0 111:1.2 101:1.2 96:.5 91:-1.7 86:-3.3 80:-3 76:-2 64:-1.7 52:-1.1 46:-1.6 40:-3.9 34:-5.2 22:-5.4 10:-4.7 4:-1.3 0:-1'),
    lx = tab('82:8.9 76:9.1 70:9.2 64:9.1 58:8.7 52:8.2 46:7.9 40:8.9 34:9 22:9 10:8.1 4:8.3 0:8.3'), lk = tab('84:1.085 74:1.075 66:1.05 58:1.025 46:.99 34:.975 0:.97'), lr = tab('84:1.085 76:1.078 70:1.06 64:1.035 58:1 52:.965 46:.94 40:.95 34:.97 28:.96 20:.925 10:.915 4:.94 0:.945'),
    ax_ = tab('142:17.4 136:19 130:20.2 124:20.3 118:20.9 112:22.3 106:23.1 100:23.8 94:24.7 88:26 82:27.3 76:27.6 68:28.5 0:28.5'), az = tab('142:-4.6 136:-3.8 130:-4.3 124:-4 118:-3.9 112:-4.1 106:-3 100:-1.7 94:-.2 88:1.2 82:3.4 76:4.8 68:9 0:9'), ar = tab('150:.90 136:.865 124:.835 112:.845 100:.83 90:.85 84:.90 76:.93 0:.93'),
    ab = tab('150:15.6 130:15.8 124:16.4 118:16.4 112:16.3 106:16.5 100:17.3 94:18.4 88:20 82:20.2 76:20.2 72:20 67:21 0:21'), aw = tab('150:3 130:3 124:1.7 116:1.2 0:1.2');
  return (x, y, z, o) => { const s = x < 0 ? -1 : 1, q = Math.abs(x); const c = zc(y), g = S(84, 75, y), X = kx(y), Z = kz(y), m = lx(y), r = lr(y); let tx = q * X, tz = c + (z - c) * Z; if (g > 0) { tx += (m * lk(y) + (q - m) * r - tx) * g; tz += (c + (z - c) * r - tz) * g; }
    const w = aw(y), b = ab(y), A = y > 60 ? S(b - w, b + w, q) : 0; if (A > 0) { const cx = ax_(y), cz = az(y), k = ar(y); tx += (cx - 1.75 + (q - cx) * k - tx) * A; tz += (cz + (z - cz) * k - tz) * A; }
    o[0] = s * tx; o[1] = y - 1.2 * S(134, 142, y) * S(151, 143, y) * S(4, 11, q); o[2] = tz; return o; };
})();
/*END*/

/* ---- small matrix helpers, column-major ---- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
function invert(m) { const a = Array.from(m), r = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; for (let i = 0; i < 4; i++) { let p = i; for (let j = i + 1; j < 4; j++) if (Math.abs(a[i * 4 + j]) > Math.abs(a[i * 4 + p])) p = j;
  if (p !== i) for (let c = 0; c < 4; c++) { [a[c * 4 + i], a[c * 4 + p]] = [a[c * 4 + p], a[c * 4 + i]]; [r[c * 4 + i], r[c * 4 + p]] = [r[c * 4 + p], r[c * 4 + i]]; }
  const d = a[i * 4 + i]; if (!d) return null; for (let c = 0; c < 4; c++) { a[c * 4 + i] /= d; r[c * 4 + i] /= d; } for (let j = 0; j < 4; j++) if (j !== i) { const f = a[i * 4 + j]; if (f) for (let c = 0; c < 4; c++) { a[c * 4 + j] -= f * a[c * 4 + i]; r[c * 4 + j] -= f * r[c * 4 + i]; } } } return r; }

const CVS = `#version 300 es
out vec2 q; void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(q * 2. - 1., 0., 1.); }`;
const CFS = `#version 300 es
precision highp float; in vec2 q; uniform sampler2D uT; uniform vec4 uK; out vec4 o; void main(){ o = texture(uT, min(q * uK.xy, uK.zw)); }`;

window.Body3D = async function (canvas, opt) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no-webgl'); if (gl.isContextLost()) throw Object.assign(new Error('lost'), { lost: true });
  const { meta, load } = opt, parts = meta.parts, byId = new Map(parts.map((p, i) => [p.id, i])), nInst = parts.length * 2;
  const side = gl.getExtension('KHR_parallel_shader_compile');
  const make = (vs, fs) => { const p = gl.createProgram(); p.sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); return p; };
  const built = async p => { if (side) while (!gl.isContextLost() && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 12)); if (gl.isContextLost()) throw Object.assign(new Error('lost'), { lost: true }); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(p.sh.map(h => gl.getShaderInfoLog(h)).join('') + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const building = [[VS, FS], [VS, DFS], [VS, PFS], [FVS, FFS], [CVS, CFS], [SVS, SFS]].map(q => make(...q)); let main, pre, pick, floor, copy, hair;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const state = new Uint8Array(1024 * 4), aim = new Float32Array(1024 * 4), now = new Float32Array(1024 * 4), tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, state); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);

  /* everything is drawn on a hidden sheet and then laid on the page. The page's own drawing area keeps its size while the body moves:
     changing it makes some phones hitch, and one build of Safari's engine stops showing it at all */
  let samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); // smooth edges, unless the device can't
  function sheet(w, h) { const A = gl.createFramebuffer(), B = gl.createFramebuffer(), t = gl.createTexture(), rb = [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([f, at]) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, A); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; });
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); const whole = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, B); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const free = () => { gl.deleteFramebuffer(A); gl.deleteFramebuffer(B); gl.deleteTexture(t); rb.forEach(r => gl.deleteRenderbuffer(r)); }; if (!whole && samples && !gl.isContextLost()) { samples = 0; free(); return sheet(w, h); } return { w, h, A, B, t, free }; }
  let page = null, scale = 1; // the live view's sheet, and how much of it is used while a slower phone is moving

  const L = {}; // loaded layers
  /* opening a layer is done in short turns, so the page never stops answering while one arrives */
  const turns = () => { let t = performance.now(); return () => performance.now() - t < 7 ? null : new Promise(r => setTimeout(() => { t = performance.now(); r(); })); };
  async function unpack(b, m) {
    const { nv, nt, sec } = m, c = i => b.subarray(i * nv, (i + 1) * nv), K = m.fib ? 12 : 10, C = [...Array(K)].map((_, i) => c(i)), ih = b.subarray(K * nv, K * nv + 3 * nt), il = b.subarray(K * nv + 3 * nt), un = z => (z >>> 1) ^ -(z & 1);
    const P = new Uint16Array(nv * 4), A = new Uint8Array(nv * 4), I = new Uint32Array(nt * 3), G = m.fib ? new Int16Array(nv * 2) : null, S = []; let v = 0, t = 0;
    const one = ([pid, pair, n, m3, under]) => { const pi = byId.get(pid), v0 = v, t0 = t; let x = 0, y = 0, z = 0, a = 0, e = 0, g = 0, x0 = 65535, y0 = 65535, z0 = 65535, x1 = 0, y1 = 0, z1 = 0;
      for (let i = 0; i < n; i++, v++) { x = (x + un(C[0][v] << 8 | C[1][v])) & 65535; y = (y + un(C[2][v] << 8 | C[3][v])) & 65535; z = (z + un(C[4][v] << 8 | C[5][v])) & 65535; a = (a + C[6][v]) & 255; e = (e + C[7][v]) & 255; const q = v * 4; P[q] = x; P[q + 1] = y; P[q + 2] = z; P[q + 3] = pi; A[q] = a; A[q + 1] = e; A[q + 2] = C[8][v]; A[q + 3] = C[9][v]; if (G) { g = (g + un(C[10][v] << 8 | C[11][v])) & 65535; G[2 * v] = g; } if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      let pr = 0; for (let i = 0; i < 3 * m3; i++, t++) { pr = (pr + un(ih[t] << 8 | il[t])) & 65535; I[t] = v0 + pr; }
      const cm = (w, k) => meta.bb[k] + w / 65535 * meta.span[k]; S.push({ part: pi, pair, t0, nt: 3 * m3, v0, nv: n, lo: [x0, y0, z0].map(cm), hi: [x1, y1, z1].map(cm), deep: parts[pi].deep, under }); };
    const turn = turns(); for (const s of sec) { one(s); const w = turn(); if (w) await w; } return { P, A, G, I, S };
  }
  const file = (name, w) => name === 'skin' && w ? 'skinw' : name, get = (name, w) => { const l = L[file(name, w)]; return l && (name === 'skin' || !w || l.W) ? l : null; };
  const pos = (l, w) => w && l.W ? l.W : l.P, box = (s, w) => w && s.W ? s.W : s;
  const coming = {}; // downloads under way. One that fails is forgotten, so the next request asks for it again
  async function need(name) {
    if (L[name]) return L[name]; if (coming[name]) return coming[name];
    const job = coming[name] = (async () => { const d = await unpack(new Uint8Array(await load(name)), meta.layers[name]), put = (k, a) => { const b = gl.createBuffer(); gl.bindBuffer(k, b); gl.bufferData(k, a, gl.STATIC_DRAW); return b; };
      gl.bindVertexArray(null); const A = put(gl.ARRAY_BUFFER, d.A), G = d.G && put(gl.ARRAY_BUFFER, d.G), I = put(gl.ELEMENT_ARRAY_BUFFER, d.I); d.G = null;
      d.make = P => { const v = gl.createVertexArray(); gl.bindVertexArray(v); put(gl.ARRAY_BUFFER, P); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 8, 0); gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_SHORT, 8, 6);
        gl.bindBuffer(gl.ARRAY_BUFFER, A); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.BYTE, true, 4, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, true, 4, 2); if (G) { gl.bindBuffer(gl.ARRAY_BUFFER, G); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.SHORT, false, 4, 0); }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, I); gl.bindVertexArray(null); return v; };
      d.vao = d.make(d.P); d.outer = name.startsWith('skin');
      if (d.outer) { const H = [], on = v => { const g = d.A[4 * v + 3]; return g > 168 && g < 248; }; for (const s of d.S) for (let t = s.t0; t < s.t0 + s.nt; t += 3) if (on(d.I[t]) && on(d.I[t + 1]) && on(d.I[t + 2])) H.push(d.I[t], d.I[t + 1], d.I[t + 2]); d.hair = H.length && { n: H.length, I: put(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(H)), all: I }; } if (shape && !d.outer) await reshape(d); L[name] = d; dirty = true; return d; })();
    job.catch(() => 0).then(() => { delete coming[name]; }); return job;
  }
  const wanted = (m, w) => [...new Set([...SHOW[m], 'skin'].map(n => file(n, w)))]; // the outer figure is needed whatever is showing: it's where a pin lands, and the outline round the bones
  /* everything one view of one figure needs, ready to draw */
  async function bring(m, w = shape) { await Promise.all(wanted(m, w).map(need)); if (w) for (const n of ['muscles', 'ligs', 'bones']) if (L[n]) await reshape(L[n]); }
  function reshape(d) { // the woman's copy: same surface, moved by womanShape
    return d.moved = d.moved || (async () => { const W = new Uint16Array(d.P.length), P = d.P, o = [0, 0, 0], B = meta.bb, S = meta.span, turn = turns(), snap = k => { const q = Math.round((o[k] - B[k]) / S[k] * 65535); return q < 0 ? 0 : q > 65535 ? 65535 : q; };
      const one = s => { let x0 = 65535, y0 = 65535, z0 = 65535, x1 = 0, y1 = 0, z1 = 0; for (let i = 4 * s.v0, e = 4 * (s.v0 + s.nv); i < e; i += 4) { womanShape(B[0] + P[i] / 65535 * S[0], B[1] + P[i + 1] / 65535 * S[1], B[2] + P[i + 2] / 65535 * S[2], o); const x = W[i] = snap(0), y = W[i + 1] = snap(1), z = W[i + 2] = snap(2); W[i + 3] = P[i + 3]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        const cm = (q, k) => B[k] + q / 65535 * S[k]; s.W = { lo: [x0, y0, z0].map(cm), hi: [x1, y1, z1].map(cm) }; };
      for (const s of d.S) { one(s); const w = turn(); if (w) await w; } d.vaoW = d.make(W); d.W = W; })();
  }
  /* where each part is, and which way it faces, so the view can fly to it */
  const spots3 = [new Map(), new Map()], done3 = [new Set(), new Set()];
  function where(part) { const M = spots3[shape]; for (const n of LAYERS) { const d = get(n, shape), key = file(n, shape); if (!d || done3[shape].has(key)) continue; done3[shape].add(key); const P = pos(d, shape);
      for (const s of d.S) { let o = M.get(s.part); if (!o) M.set(s.part, o = { c: [0, 0, 0], n: [0, 0, 0], w: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], pair: s.pair });
        for (let v = s.v0; v < s.v0 + s.nv; v++) { const q = 4 * v, n3 = unoct(d.A[q], d.A[q + 1]), w = Math.pow(d.A[q + 2] / 255, 2) + .02; for (let k = 0; k < 3; k++) { const c = meta.bb[k] + P[q + k] / 65535 * meta.span[k]; o.n[k] += n3[k] * w; o.c[k] += c * w; if (c < o.lo[k]) o.lo[k] = c; if (c > o.hi[k]) o.hi[k] = c; } o.w += w; } } }
    return M.get(part); }
  const unoct = (a, b) => { a = (a << 24 >> 24) / 127; b = (b << 24 >> 24) / 127; let c = 1 - Math.abs(a) - Math.abs(b); if (c < 0) { const u = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); b = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1); a = u; } const g = Math.hypot(a, b, c) || 1; return [a / g, b / g, c / g]; };

  /* ---- camera ---- */
  const cam = { yaw: -.42, pitch: .04, dist: 0, tx: 0, ty: MID, tz: 0 }, to = { ...cam }; let fly = null, W = 1, H = 1, dpr = 1, dirty = true, auto = false, time = 0, mode = 'skin', shape = opt.first ? 1 : 0, prev = null, wipe = 1, spots = [], ghost = 0, alive = true, up = 0, upTo = 0, over = 0, overTo = 0; // how far the whole picture is slid up and across, as a share of its size
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fit = (h = 196, w = 92) => Math.max(h / 2 / Math.tan(FOV / 2), w / 2 / Math.tan(FOV / 2) / Math.max(.2, W / H));
  function mats(c = cam, w = W, h = H, s = up, q = over) { const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), F = [sy * cp, sp, cy * cp], R = [cy, 0, -sy], U = [-sy * sp, cp, -cy * sp], T = [c.tx, c.ty, c.tz], E = F.map((f, k) => T[k] + f * c.dist), d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const V = new Float32Array([R[0], U[0], F[0], 0, R[1], U[1], F[1], 0, R[2], U[2], F[2], 0, -d(R, E), -d(U, E), -d(F, E), 1]), f = 1 / Math.tan(FOV / 2), n = Math.max(2, c.dist - 130), z = c.dist + 130;
    const P = new Float32Array([f * h / w, 0, 0, 0, 0, f, 0, 0, -2 * q, -2 * s, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]); return { VP: mul(P, V), E, R, U, F }; }

  /* pieces wholly outside the picture are skipped, which matters most when zoomed in */
  function outside(q, m, v, w1) { const s = box(q, w1); let a = 0, b = 0, c = 0, d = 0, e = 0; for (let k = 0; k < 8; k++) { const x = m * (k & 1 ? s.hi[0] : s.lo[0]), y = k & 2 ? s.hi[1] : s.lo[1], z = k & 4 ? s.hi[2] : s.lo[2], w = v[3] * x + v[7] * y + v[11] * z + v[15], X = v[0] * x + v[4] * y + v[8] * z + v[12], Y = v[1] * x + v[5] * y + v[9] * z + v[13]; if (X < -w) a++; if (X > w) b++; if (Y < -w) c++; if (Y > w) d++; if (w < 1) e++; } return a === 8 || b === 8 || c === 8 || d === 8 || e === 8; }
  function ranges(l, mir, VP, w) { const o = []; const all = peeled > 0 || mode !== 'muscles' || wipe < 1; for (const s of l.S) { if (mir && !s.pair) continue; if (s.under && !all) continue; if (outside(s, mir ? -1 : 1, VP, w)) continue; const e = o[o.length - 1]; if (e && e[0] + e[1] === s.t0) e[1] += s.nt; else o.push([s.t0, s.nt]); } return o; }
  let peeled = 0;
  function drawLayer(P, e, VP) { const l = e.l; gl.bindVertexArray(e.w && l.vaoW ? l.vaoW : l.vao); gl.uniform2fv(P.u.uCut, e.cut); for (const m of [1, -1]) { gl.uniform1f(P.u.uMir, m); for (const [a, n] of ranges(l, m < 0, VP, e.w)) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, a * 4); } }
  const FULL = [-1e3, 1e3], KIND = { skin: 0, muscles: 1, ligs: 2, bones: 3 };
  const front = () => 178 - wipe * 184;
  /* what to draw: the new view above the sweep line, the old one below it, shared layers once */
  function scene() { const o = [], going = prev && wipe < 1; for (const n of ['bones', 'ligs', 'muscles', 'skin']) { const isNew = SHOW[mode].includes(n), isOld = going && SHOW[prev.mode].includes(n), same = isOld && prev.shape === shape;
      if (isNew) { const l = get(n, shape); if (l) o.push({ n, l, w: shape, cut: !going || same ? FULL : [front(), 1e3] }); } if (isOld && !(isNew && same)) { const l = get(n, prev.shape); if (l) o.push({ n, l, w: prev.shape, cut: [-1e3, front()] }); } } return o; }
  let pale = 1; const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  function common(P, M) { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, M.VP); gl.uniform3fv(P.u.uBB, meta.bb); gl.uniform3fv(P.u.uSpan, meta.span); gl.uniform1i(P.u.uState, 0); gl.uniform1f(P.u.uTime, time); gl.uniform1f(P.u.uPuff, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); }
  function draw(M, S, k = 1, ring = true) { const w = Math.round(S.w * k), h = Math.round(S.h * k); gl.bindFramebuffer(gl.FRAMEBUFFER, S.A); gl.viewport(0, 0, w, h); paint(M, ring); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.B); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return [w, h]; }
  function show(M) { const [w, h] = draw(M, page, scale); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(copy.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, page.t); gl.uniform1i(copy.u.uT, 0); gl.uniform4f(copy.u.uK, w / page.w, h / page.h, (w - .5) / page.w, (h - .5) / page.h); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function paint(M, withFloor = true) {
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (withFloor) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(floor.p); gl.uniformMatrix4fv(floor.u.uVP, false, M.VP); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.disable(gl.BLEND); }
    const LAY = scene();
    common(pre, M); gl.colorMask(false, false, false, false); gl.depthFunc(gl.LESS); for (const e of LAY) { drawLayer(pre, e, M.VP); }
    gl.colorMask(true, true, true, true); gl.depthMask(false); gl.depthFunc(gl.EQUAL);
    common(main, M); gl.uniform3fv(main.u.uEye, M.E); gl.uniform3fv(main.u.uRight, M.R); gl.uniform3fv(main.u.uUp, M.U); gl.uniform1f(main.u.uGhost, 0); gl.uniform1i(main.u.uNS, spots.length);
    if (spots.length) { gl.uniform4fv(main.u.uSpot, new Float32Array(spots.flatMap(s => [...s.p, s.r]))); gl.uniform4fv(main.u.uSpotN, new Float32Array(spots.flatMap(s => [...s.n, s.level]))); }
    for (const e of LAY) { gl.uniform1i(main.u.uKind, KIND[e.n]); if (e.n === 'skin') { gl.uniform3fv(main.u.uHairC, HAIR); gl.uniform4fv(main.u.uHair, WHORL[e.w]); } for (const i of [0, 1]) gl.uniform3fv(main.u['uC' + i], e.n === 'ligs' ? mix3(COL.ligs[i], COL.ligsPale[i], pale) : COL[e.n][i]); drawLayer(main, e, M.VP); }
    for (const e of LAY) if (e.n === 'skin' && e.l.hair) { // more layers the closer it is seen
      const q = e.l.hair, near = page ? page.h / 2 / Math.tan(FOV / 2) / Math.hypot(M.E[0], M.E[1] - 164, M.E[2]) : 5, n = Math.round(Math.max(5, Math.min(e.w ? 7 : 16, near * (e.w ? .5 : .9)))); common(hair, M); gl.uniform3fv(hair.u.uEye, M.E); gl.uniform3fv(hair.u.uRight, M.R); gl.uniform3fv(hair.u.uUp, M.U); gl.uniform3fv(hair.u.uHairC, HAIR); gl.uniform4fv(hair.u.uHair, WHORL[e.w]); gl.uniform1f(hair.u.uN, n); gl.uniform1i(hair.u.uNS, spots.length);
      if (spots.length) { gl.uniform4fv(hair.u.uSpot, new Float32Array(spots.flatMap(s => [...s.p, s.r]))); gl.uniform4fv(hair.u.uSpotN, new Float32Array(spots.flatMap(s => [...s.n, s.level]))); } gl.uniform2fv(hair.u.uCut, e.cut);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LESS); gl.bindVertexArray(e.l.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.I); /* both halves of a layer before the next one up, so no line shows where they meet */ gl.drawElementsInstanced(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0, 2 * n); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.all); gl.disable(gl.BLEND); gl.depthFunc(gl.EQUAL); }
    const sk = get('skin', shape); if (ghost > .01 && sk) { // the faint outline of the body round the bones and ligaments
      const g = { l: sk, w: shape, cut: [wipe >= 1 || !prev || ((prev.mode === 'ligs' || prev.mode === 'bones') && prev.shape === shape) ? -1e3 : front(), 1e3] };
      common(pre, M); gl.uniform1f(pre.u.uPuff, .15); gl.colorMask(false, false, false, false); gl.depthMask(true); gl.depthFunc(gl.LESS); drawLayer(pre, g, M.VP);
      gl.useProgram(main.p); gl.uniform1i(main.u.uKind, 0); gl.uniform1f(main.u.uPuff, .15); gl.uniform1f(main.u.uGhost, ghost); gl.colorMask(true, true, true, true); gl.depthMask(false); gl.depthFunc(gl.EQUAL); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); drawLayer(main, g, M.VP); gl.disable(gl.BLEND);
    }
    gl.depthFunc(gl.LESS); gl.depthMask(true);
  }

  /* ---- touch test: draw ids into a small tile round the pointer ---- */
  const N = 15, fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const pt = [0, 1].map(i => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, N, N); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; }); const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, N, N); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const idb = new Uint8Array(N * N * 4), zb = new Uint8Array(N * N * 4);
  function hit(x, y, reach = 1) { // x, y in CSS pixels
    const M = mats(), px = 2 * x / W - 1, py = 1 - 2 * y / H, sx = W / (N * reach), sy = H / (N * reach), T = new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, -px * sx, -py * sy, 0, 1]), VP = mul(T, M.VP);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, N, N); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); common(pick, { VP });
    for (const e of scene()) { gl.uniform1i(pick.u.uLay, LAYERS.indexOf(e.n) + 1); drawLayer(pick, e, VP); }
    gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, idb); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, zb); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    let best = null; const want = LAYERS.indexOf(mode) + 1, c0 = (N - 1) / 2; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = 4 * (j * N + i), id = idb[q] + 256 * idb[q + 1]; if (!id) continue; const d = Math.hypot(i - c0, j - c0), s = d + (idb[q + 2] === want ? 0 : 5.5); if (d <= c0 && (!best || s < best.s)) best = { s, id: id - 1, i, j, q }; }
    if (!best) return null; const z = zb[best.q] / 255 + zb[best.q + 1] / 65025 + zb[best.q + 2] / 16581375, I = invert(VP), n = [(best.i + .5) / N * 2 - 1, (best.j + .5) / N * 2 - 1, z * 2 - 1, 1], w = [0, 1, 2, 3].map(r => I[r] * n[0] + I[4 + r] * n[1] + I[8 + r] * n[2] + I[12 + r]);
    const p = w.slice(0, 3).map(v => v / w[3]), v = p.map((x, k) => M.E[k] - x), f = Math.hypot(...v); return { inst: best.id, part: best.id >> 1, left: !!(best.id & 1), p, view: v.map(x => x / f) };
  }
  /* what a straight line through the body passes, nearest first */
  function pierce(o, d, name, reach = 14, w = shape) { const l = get(name, w), res = new Map(); if (!l) return []; const X = pos(l, w), Q = (i, k, m) => (meta.bb[k] + X[4 * i + k] / 65535 * meta.span[k]) * (k ? 1 : m);
    for (const s of l.S) for (const m of s.pair ? [1, -1] : [1]) { const bx = box(s, w), lo = [...bx.lo], hi = [...bx.hi]; if (m < 0) [lo[0], hi[0]] = [-hi[0], -lo[0]]; let a = -.5, b = reach, ok = true; for (let k = 0; k < 3 && ok; k++) { if (Math.abs(d[k]) < 1e-6) { ok = o[k] >= lo[k] - .1 && o[k] <= hi[k] + .1; continue; } let t1 = (lo[k] - o[k]) / d[k], t2 = (hi[k] - o[k]) / d[k]; if (t1 > t2) [t1, t2] = [t2, t1]; a = Math.max(a, t1); b = Math.min(b, t2); ok = a <= b + .1; } if (!ok) continue;
      for (let t = s.t0; t < s.t0 + s.nt; t += 3) { const i = l.I[t], j = l.I[t + 1], k = l.I[t + 2], ax = Q(i, 0, m), ay = Q(i, 1, m), az = Q(i, 2, m), e1 = [Q(j, 0, m) - ax, Q(j, 1, m) - ay, Q(j, 2, m) - az], e2 = [Q(k, 0, m) - ax, Q(k, 1, m) - ay, Q(k, 2, m) - az], h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(det) < 1e-9) continue; const f = 1 / det, sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = f * (sx * h[0] + sy * h[1] + sz * h[2]); if (u < 0 || u > 1) continue; const q = [sy * e1[2] - sz * e1[1], sz * e1[0] - sx * e1[2], sx * e1[1] - sy * e1[0]], v = f * (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]); if (v < 0 || u + v > 1) continue; const T = f * (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]); if (T > -1 && T < reach) { const id = s.part * 2 + (m < 0 ? 1 : 0); if (!res.has(id) || res.get(id) > T) res.set(id, T); } } }
    return [...res].sort((a, b) => a[1] - b[1]).map(([inst, t]) => ({ inst, part: inst >> 1, left: !!(inst & 1), depth: t })); }
  /* the nearest point on a part's own surface, how far off it is, and which way it faces there. The left side is the right side mirrored */
  function near(inst, p, w = shape) { const pi = inst >> 1, m = inst & 1 ? -1 : 1, x = p[0] * m, y = p[1], z = p[2], B = meta.bb, S = meta.span;
    for (const k of LAYERS) { const l = get(k, w); if (!l) continue; const X = pos(l, w), I = l.I; let best = 1e9, hit = null;
      for (const s of l.S) if (s.part === pi) for (let t = s.t0; t < s.t0 + s.nt; t += 3) {
        const i = 4 * I[t], j = 4 * I[t + 1], q = 4 * I[t + 2], ax = B[0] + X[i] / 65535 * S[0], ay = B[1] + X[i + 1] / 65535 * S[1], az = B[2] + X[i + 2] / 65535 * S[2],
          bx = B[0] + X[j] / 65535 * S[0] - ax, by = B[1] + X[j + 1] / 65535 * S[1] - ay, bz = B[2] + X[j + 2] / 65535 * S[2] - az, cx = B[0] + X[q] / 65535 * S[0] - ax, cy = B[1] + X[q + 1] / 65535 * S[1] - ay, cz = B[2] + X[q + 2] / 65535 * S[2] - az, px = x - ax, py = y - ay, pz = z - az;
        const d1 = bx * px + by * py + bz * pz, d2 = cx * px + cy * py + cz * pz, bb = bx * bx + by * by + bz * bz, bc = bx * cx + by * cy + bz * cz, cc = cx * cx + cy * cy + cz * cz, d3 = d1 - bb, d4 = d2 - bc, d5 = d1 - bc, d6 = d2 - cc, va = d3 * d6 - d5 * d4, vb = d5 * d2 - d1 * d6, vc = d1 * d4 - d3 * d2; let v, u;
        if (d1 <= 0 && d2 <= 0) v = u = 0; else if (d3 >= 0 && d4 <= d3) { v = 1; u = 0; } else if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); u = 0; } else if (d6 >= 0 && d5 <= d6) { v = 0; u = 1; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { v = 0; u = d2 / (d2 - d6); } else if (va <= 0 && d4 >= d3 && d5 >= d6) { u = (d4 - d3) / (d4 - d3 + d5 - d6); v = 1 - u; } else { const f = 1 / (va + vb + vc); v = vb * f; u = vc * f; }
        const gx = bx * v + cx * u, gy = by * v + cy * u, gz = bz * v + cz * u, d = (gx - px) ** 2 + (gy - py) ** 2 + (gz - pz) ** 2; if (d < best) { best = d; hit = [i, j, q, 1 - v - u, v, u, gx + ax, gy + ay, gz + az]; } }
      if (hit) { const n = [0, 0, 0]; for (let c = 0; c < 3; c++) { const g = unoct(l.A[hit[c]], l.A[hit[c] + 1]); for (let r = 0; r < 3; r++) n[r] += g[r] * hit[3 + c]; } const f = Math.hypot(...n) || 1; return { p: [hit[6] * m, hit[7], hit[8]], n: [n[0] / f * m, n[1] / f, n[2] / f], d: Math.sqrt(best) }; } }
    return null; }
  /* carry a mark across when the figure changes: move it with the body, then set it down on the same part of the same side */
  function carry(p, n, inst, from, to) { if (from === to) return { p, n }; const o = [0, 0, 0]; let q; if (to) q = womanShape(p[0], p[1], p[2], o).slice(); else { q = p.slice(); for (let i = 0; i < 14; i++) { womanShape(q[0], q[1], q[2], o); for (let k = 0; k < 3; k++) q[k] += p[k] - o[k]; } }
    const g = near(inst, q, to), part = parts[inst >> 1]; if (!g || g.d > 9) return { p: q, n }; if (part.layer !== 'skin' || /hand|foot/.test(part.zone)) return { p: g.p, n: g.n };
    const out = t => g.p.map((v, k) => v + g.n[k] * t), h = pierce(out(2.5), g.n.map(v => -v), 'skin', 2.4, to).find(x => x.inst === inst && x.depth > 0), e = h && near(inst, out(2.5 - h.depth), to); // on top of the clothes or the hair, not under them
    return e && e.n[0] * g.n[0] + e.n[1] * g.n[1] + e.n[2] * g.n[2] > .3 ? { p: e.p, n: e.n } : { p: g.p, n: g.n }; }
  /* a patch of thirteen lines side by side, straight in through point p against direction n: everything each line meets between depths a and z */
  const RING = [[0, 0]]; for (const [r, f] of [[.45, 0], [.85, .5]]) for (let i = 0; i < 6; i++) RING.push([r * Math.cos((i + f) * Math.PI / 3), r * Math.sin((i + f) * Math.PI / 3)]);
  let flat = new Float32Array(3000);
  function bundle(p, n, R, name, a, z, all) { const l = get(name, shape), out = RING.map(() => []); if (!l) return out; const X = pos(l, shape), B = meta.bb, S = meta.span, g = Math.hypot(...n) || 1, d = n.map(v => -v / g), e = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let u = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]; const f = Math.hypot(...u); u = u.map(v => v / f); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], Q = R * .86;
    for (const s of l.S) for (const m of s.pair ? [1, -1] : [1]) { const id = s.part * 2 + (m < 0 ? 1 : 0); if (!all && aim[4 * id + 2]) continue;
      const bx = box(s, shape), c = [0, 1, 2].map(k => (bx.lo[k] + bx.hi[k]) / 2 * (k ? 1 : m) - p[k]), h = [0, 1, 2].map(k => (bx.hi[k] - bx.lo[k]) / 2 + .05), on = v => c[0] * v[0] + c[1] * v[1] + c[2] * v[2], half = v => h[0] * Math.abs(v[0]) + h[1] * Math.abs(v[1]) + h[2] * Math.abs(v[2]);
      if (Math.abs(on(u)) - half(u) > Q || Math.abs(on(w)) - half(w) > Q || on(d) + half(d) < a || on(d) - half(d) > z) continue; if (flat.length < 3 * s.nv) flat = new Float32Array(3 * s.nv);
      for (let i = 0; i < s.nv; i++) { const q = 4 * (s.v0 + i), x = (B[0] + X[q] / 65535 * S[0]) * m - p[0], y = B[1] + X[q + 1] / 65535 * S[1] - p[1], k = B[2] + X[q + 2] / 65535 * S[2] - p[2]; flat[3 * i] = x * u[0] + y * u[1] + k * u[2]; flat[3 * i + 1] = x * w[0] + y * w[1] + k * w[2]; flat[3 * i + 2] = x * d[0] + y * d[1] + k * d[2]; }
      for (let t = s.t0; t < s.t0 + s.nt; t += 3) { const i = 3 * (l.I[t] - s.v0), j = 3 * (l.I[t + 1] - s.v0), k = 3 * (l.I[t + 2] - s.v0), ax = flat[i], bx_ = flat[j], cx = flat[k]; if (ax > Q && bx_ > Q && cx > Q || ax < -Q && bx_ < -Q && cx < -Q) continue; const ay = flat[i + 1], by = flat[j + 1], cy = flat[k + 1]; if (ay > Q && by > Q && cy > Q || ay < -Q && by < -Q && cy < -Q) continue; const det = (bx_ - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(det) < 1e-10) continue;
        for (let r = 0; r < 13; r++) { const x = RING[r][0] * R - ax, y = RING[r][1] * R - ay, v = (x * (cy - ay) - y * (cx - ax)) / det; if (v < 0 || v > 1) continue; const q = ((bx_ - ax) * y - (by - ay) * x) / det; if (q < 0 || v + q > 1) continue; const D = flat[i + 2] + v * (flat[j + 2] - flat[i + 2]) + q * (flat[k + 2] - flat[i + 2]); if (D > a && D < z) out[r].push([D, id, det * m > 0]); } } }
    for (const o of out) o.sort((x, y) => x[0] - y[0]); return out; }

  /* ---- frame loop: draws only when something moves ---- */
  /* on a slower phone it draws a little coarser while it moves, and sharp again the moment it rests */
  let last = 0, gap = 16, coarse = 9, rest = 1, moving = false;
  const sharp = () => Math.min(devicePixelRatio || 1, 2);
  function resize() { const r = canvas.getBoundingClientRect(); if (!r.width) return; const d = sharp();
    if (r.width !== W || r.height !== H || d !== dpr || !page) { const k = page ? cam.dist / fit() : 1; W = r.width; H = r.height; dpr = d; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); if (page) page.free(); page = sheet(canvas.width, canvas.height); cam.dist = fit() * k; if (!fly) to.dist = cam.dist; dirty = true; }
    const s = rest < .15 ? Math.min(1, coarse / dpr) : 1; if (s !== scale) { scale = s; dirty = true; } }
  function frame(t) {
    if (!alive) return; requestAnimationFrame(frame); const raw = t - last || 0, dt = Math.min(.05, raw / 1000); last = t; if (!seen) { moving = false; return; }
    let mv = auto || !!fly || wipe < 1 || up !== upTo || over !== overTo; for (const k in to) if (Math.abs(to[k] - cam[k]) > 1e-4) mv = true;
    if (mv && moving) { gap += (Math.min(raw, 80) - gap) * .12; if (gap > 38 && Math.min(coarse, sharp()) > 1) { coarse = Math.max(1, Math.min(coarse, sharp()) * .78); gap = 16; } } moving = mv; rest = mv ? 0 : rest + dt; resize();
    if (auto) { to.yaw = cam.yaw += dt * .26; dirty = true; }
    if (fly) { fly.t = Math.min(1, fly.t + dt / fly.d); const e = fly.t < .5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2; for (const k in fly.b) cam[k] = fly.a[k] + (fly.b[k] - fly.a[k]) * e; dirty = true; if (fly.t >= 1) { Object.assign(to, cam); fly = null; } }
    else for (const k in to) { const g = to[k] - cam[k]; if (Math.abs(g) > 1e-4) { cam[k] += g * (1 - Math.exp(-dt * 16)); dirty = true; } }
    if (up !== upTo || over !== overTo) { const k = 1 - Math.exp(-dt * 7), go = (a, b) => reduced.matches || Math.abs(b - a) < .0004 ? b : a + (b - a) * k; up = go(up, upTo); over = go(over, overTo); dirty = true; }
    if (wipe < 1) { wipe = Math.min(1, wipe + dt / 1.05); dirty = true; }
    const gw = mode === 'ligs' || mode === 'bones' ? 1 : 0; if (Math.abs(ghost - gw) > .005) { ghost += (gw - ghost) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 5)); dirty = true; }
    const pw = mode === 'ligs' ? 0 : 1; if (pale !== pw) { pale = reduced.matches || Math.abs(pale - pw) < .01 ? pw : pale + (pw - pale) * (1 - Math.exp(-dt * 6)); dirty = true; }
    let ch = false; for (let i = 0; i < nInst * 4; i++) { const g = aim[i] - now[i]; if (Math.abs(g) > .4 && !reduced.matches) { now[i] += g * (1 - Math.exp(-dt * 12)); ch = true; } else now[i] = aim[i]; if (state[i] !== (now[i] | 0)) { state[i] = now[i]; ch = true; } }
    if (ch) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, state); dirty = true; }
    if (!dirty || !page) return; dirty = false; time = reduced.matches ? 0 : t / 1000; const M = mats(); show(M); opt.onFrame && opt.onFrame(M);
  }
  let seen = true; const watch = [new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen) dirty = true; }, { rootMargin: '200px' }), new ResizeObserver(() => { dirty = true; })]; watch.forEach(o => o.observe(canvas));

  let asked = 0;
  const api = {
    parts, byId, cam, gl, womanShape,
    need, mode: () => mode,
    /* true once it's shown, false if something newer was asked for meanwhile; fails only if the newest request's own download does */
    async view(m, w = shape) { w = w ? 1 : 0; const ticket = ++asked; if (m === mode && w === shape) return true; try { await bring(m, w); } catch (e) { if (ticket !== asked) return false; throw e; } if (ticket !== asked) return false;
      prev = { mode, shape }; mode = m; shape = w; wipe = reduced.matches ? 1 : 0; dirty = true; return true; },
    has: (m, w = shape) => wanted(m, w ? 1 : 0).every(n => !!L[n] && (!w || L[n].outer || !!L[n].W)), bring, shape: () => shape, carry,
    setPain(inst, l) { aim[4 * inst] = l * 255; dirty = true; }, setHover(inst) { for (let i = 0; i < nInst; i++) aim[4 * i + 1] = i === inst ? 255 : 0; dirty = true; },
    hide(inst, on) { aim[4 * inst + 2] = on ? 255 : 0; peeled = 0; for (let i = 0; i < nInst; i++) if (aim[4 * i + 2]) peeled++; dirty = true; }, showAll() { for (let i = 0; i < nInst; i++) aim[4 * i + 2] = 0; peeled = 0; dirty = true; }, hidden: i => aim[4 * i + 2] > 0,
    setSpots(s) { spots = s.slice(0, MAXSPOT); dirty = true; }, setAuto(v, asked) { auto = v && (asked || !reduced.matches); dirty = true; }, auto: () => auto,
    hit, pierce, near, bundle, touch() { dirty = true; },
    turn(dx, dy) { fly = null; to.yaw -= dx; to.pitch = Math.max(-1.35, Math.min(1.35, to.pitch + dy)); dirty = true; },
    zoom(f, x, y) { fly = null; const a = to.dist, b = Math.max(34, Math.min(fit() * 1.15, a * f)); if (x !== undefined && b < a) { const M = mats(to), k = Math.tan(FOV / 2) * (a - b), u = (2 * x / W - 1 - 2 * over) * k * W / H, v = (1 - 2 * y / H - 2 * up) * k; ['tx', 'ty', 'tz'].forEach((q, i) => to[q] += M.R[i] * u + M.U[i] * v); } to.dist = b; if (b >= fit() * .98) { to.tx = 0; to.ty = MID; to.tz = 0; } clampT(); dirty = true; },
    pan(dx, dy) { fly = null; const was = to.ty; const M = mats(to), k = 2 * Math.tan(FOV / 2) * to.dist / H; ['tx', 'ty', 'tz'].forEach((q, i) => to[q] += (-M.R[i] * dx + M.U[i] * dy) * k); clampT(); dirty = true; return to.ty !== was; }, // false when it can't go any further up or down
    fly(b, d = .95) { const t = { yaw: cam.yaw, pitch: cam.pitch, dist: fit(), tx: 0, ty: MID, tz: 0, ...b }; let y = t.yaw - cam.yaw; y = Math.atan2(Math.sin(y), Math.cos(y)); t.yaw = cam.yaw + y; if (reduced.matches) { Object.assign(cam, t); Object.assign(to, t); fly = null; } else fly = { a: { ...cam }, b: t, t: 0, d }; dirty = true; }, home(yaw) { api.fly({ yaw, pitch: .04 }); },
    centre(inst) { const s = where(inst >> 1); if (!s) return null; const m = inst & 1 ? -1 : 1; return { p: [s.c[0] / s.w * m, s.c[1] / s.w, s.c[2] / s.w], n: [s.n[0] * m, s.n[1], s.n[2]].map(v => v / (Math.hypot(...s.n) || 1)), lo: s.lo, hi: s.hi }; },
    project(p, M = mats()) { const v = M.VP, w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15]; return { x: ((v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12]) / w * .5 + .5) * W, y: (.5 - (v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13]) / w * .5) * H }; },
    /* draw one still at a chosen size, of any layer that has loaded, and hand back an image. It can show only some of the marks, for the side they're numbered on */
    still(w, h, c, kind = mode, ring = true, marks = spots, only = null) { const S = sheet(w, h), M = mats({ ...cam, ...c }, w, h, 0, 0), was = [wipe, mode, ghost, pale, spots], held = state.slice(), send = () => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, state); }, px = new Uint8Array(w * h * 4), o = document.createElement('canvas'); spots = marks.slice(0, MAXSPOT); for (let i = 0; i < nInst; i++) { state[4 * i] = only && !only.has(i) ? 0 : aim[4 * i]; state[4 * i + 1] = 0; state[4 * i + 2] = aim[4 * i + 2]; } send(); wipe = 1; mode = kind; ghost = kind === 'ligs' || kind === 'bones' ? 1 : 0; pale = kind === 'ligs' ? 0 : 1; draw(M, S, 1, ring); [wipe, mode, ghost, pale, spots] = was; state.set(held); send(); gl.bindFramebuffer(gl.FRAMEBUFFER, S.B); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); S.free(); o.width = w; o.height = h;
      const g = o.getContext('2d'), I = g.createImageData(w, h), D = I.data; for (let y = 0, q = 0; y < h; y++) for (let x = 0, s = (h - 1 - y) * w * 4; x < w; x++, q += 4, s += 4) { const a = px[s + 3]; if (!a) continue; const f = 255 / a; D[q] = px[s] * f; D[q + 1] = px[s + 1] * f; D[q + 2] = px[s + 2] * f; D[q + 3] = a; } g.putImageData(I, 0, 0); // rows come upside down, and faint colours already thinned
      return { img: o, at: p => { const v = M.VP, q = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15]; return [((v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12]) / q * .5 + .5) * w, (.5 - (v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13]) / q * .5) * h]; }, F: M.F }; },
    slide(y, x = 0) { upTo = Math.max(-.6, Math.min(.6, y / H)); overTo = Math.max(-.4, Math.min(.4, x / W)); dirty = true; }, slid: () => [upTo * H, overTo * W],
    fit, detail: () => [dpr * scale, coarse, gap], stop() { alive = false; watch.forEach(o => o.disconnect()); for (const k in L) delete L[k]; }
  };
  const clampT = () => { to.tx = Math.max(-42, Math.min(42, to.tx)); to.ty = Math.max(2, Math.min(172, to.ty)); to.tz = Math.max(-16, Math.min(16, to.tz)); };
  const first = need(file('skin', shape)); first.catch(() => 0); [main, pre, pick, floor, copy, hair] = await Promise.all(building.map(built)); await first; resize(); cam.dist = to.dist = fit(); requestAnimationFrame(frame);
  return api;
};
})();
