/* Body map page: marking sore spots on the 3D body and turning them into a message, an email, or a PDF for Emma.
   Nothing is stored, and this website sends nothing. The WhatsApp button hands the words to WhatsApp (Meta) as soon as it's tapped;
   a text, an email, and the PDF are made on the visitor's own device. Keep it that way: no form handler and no outbound-link tracking on this page.
   Licence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), like the changed Z-Anatomy model it shows (see LICENCE.txt). */
(function () {
'use strict';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const HERE = document.currentScript ? document.currentScript.src.replace(/[^/]*$/, '') : '', PHONE = '447902081951', MAIL = 'biomechanicsandrecovery@outlook.com', MAX = 12;
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), touchy = matchMedia('(pointer: coarse)'), wide = matchMedia('(min-width: 1180px)');
const HINT = { skin: 'Tap where it hurts. No need to name it.', muscles: 'Tap where it hurts. Not sure? Choose Body and tap the skin.', ligs: 'Tap a ligament, joint, or disc.', bones: 'Tap a bone.' };
const FULL = 'That\'s twelve, the most one message can hold. Remove one to add another.';
const WORD = { skin: 'Area', muscles: 'Muscle', ligs: 'Ligament or joint', bones: 'Bone' }, GROUP = [['skin', 'Areas'], ['muscles', 'Muscles'], ['ligs', 'Ligaments, joints, and discs'], ['bones', 'Bones']];
const BUTTON = { skin: 'Body', muscles: 'Muscles', ligs: 'Ligaments', bones: 'Bones' };
const ZONES = ['head', 'neck', 'shoulder', 'arm', 'elbow', 'hand', 'chest', 'back', 'stomach', 'hip', 'thigh', 'knee', 'leg', 'foot'], ZONE = { leg: 'Lower leg', hand: 'Wrist and hand', foot: 'Ankle and foot', elbow: 'Elbow and forearm', arm: 'Upper arm', hip: 'Hip and groin' };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1), low = s => /^[A-Z]{2}/.test(s) || /^[CTL]\d/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);

let b = null, meta = null, spots = [], open = null, touched = false, asked = false, seq = 0, lifted = [];
let layer = 'skin', who = 1; // what's shown now: which layer, and 1 for the woman or 0 for the man
let coming = '', problem = ''; // what's still loading, and what didn't load

/* ---- colour of a pain level: the body's own scale, a little darker at the mild end so a white number reads on it ---- */
const heat = l => { const k = (l - 1) / 9, A = [[168, 92, 16], [186, 74, 34], [158, 30, 42]], i = k < .5 ? 0 : 1, f = k < .5 ? k * 2 : k * 2 - 1; return 'rgb(' + A[i].map((v, n) => Math.round(v + (A[i + 1][n] - v) * f)).join(',') + ')'; };
const strength = l => .1 + .9 * (l - 1) / 9;
let sayT = 0; const say = t => { clearTimeout(sayT); $('say').textContent = ''; sayT = setTimeout(() => { $('say').textContent = t; }, 40); }; // for screen readers. The newest wins
const len = a => Math.hypot(...a), dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];

/* ---- naming a spot in everyday words ---- */
const MIDDLE = /^a_(forehead|crown|backhead|nose|mouth|chin|neckfront|neckback|breastbone|betweenblades|midback|lowback|sacrum|upperstomach|belly|lowerstomach|groin)$/, LONE = /^a_(nose|mouth|chin|breastbone)$/;
function side(s) {
  if (!s.part.pair) return '';
  if (s.bare ? s.part.one : s.layer === 'skin' && MIDDLE.test(s.part.id) && Math.abs(s.p[0]) < 1.8) return LONE.test(s.part.id) ? '' : 'middle';
  return s.inst & 1 ? 'left' : 'right';
}
const yours = d => d && d !== 'middle' ? 'your ' + d : d, label = (s, mine) => { const d = side(s); return s.part.name + (d ? ', ' + (mine ? yours(d) : d) : ''); }; // on the page it says 'your left', so nobody wonders whose left it is; in the message to Emma, just 'left'
/* the name on the visitor's card: gastrocnemius, but heel bone. And the one Emma gets: fibula, 1st metatarsal, T5 */
const own = p => p.layer === 'bones' || /^Disc/.test(p.name) ? low(p.name) : p.proper || low(p.name);
const clinic = p => /^Disc/.test(p.name) ? low(p.name) : /phalanges/.test(p.proper) && p.layer === 'bones' ? low(p.name) + ' bones' : /vertebra$|^atlas$|^axis$/.test(p.proper) ? p.name.replace(/^.*, /, '') : p.layer === 'bones' ? (p.proper || low(p.name)).replace(/ \(.*/, '') : p.proper || low(p.name);
const more = s => s.layer === 'skin' ? s.where || '' : [s.part.proper, s.where].filter(Boolean).join(', ');

/* whereabouts on the area, for the bigger ones. Palms face forwards on the figure, so the thumb is always on the outside */
const DIGIT = { finger2: 'index finger', finger3: 'middle finger', finger4: 'ring finger', finger5: 'little finger', toe2: '2nd toe', toe3: '3rd toe', toe4: '4th toe', toe5: 'little toe' };
function whereabouts(s) {
  const id = s.part.id.slice(2), c = b.centre(s.inst), [x, y, z] = s.p; if (!c) return '';
  const f = (y - c.lo[1]) / (c.hi[1] - c.lo[1] || 1), out = s.n[0] * Math.sign(x), half = f > .66 ? 'upper part' : f < .34 ? 'lower part' : 'halfway down', of = (a, i) => out > .6 ? a : out < -.6 ? i : '';
  const nearest = ids => { let best = 1e9, id = ''; for (const k of ids) { const i = b.byId.get(k), g = i === undefined ? null : b.near(i * 2 + (s.inst & 1), s.p); if (g && g.d < best) { best = g.d; id = k; } } return id; }, bones = b.has('bones');
  const list = (...a) => a.filter(Boolean).join(', ');
  if (/^(thigh|buttock)/.test(id)) return half; if (/^(arm|shin|calf)/.test(id) && id !== 'armpit') return list(half, of('outer side', 'inner side'));
  if (/^forearm/.test(id)) return list(half, of('thumb side', 'little-finger side')); if (/^wrist/.test(id)) return of('thumb side', 'little-finger side');
  if (id === 'palm' || id === 'handback') return bones ? { mc1: 'thumb side', mc2: 'thumb side', mc3: 'middle', mc4: 'little-finger side', mc5: 'little-finger side' }[nearest(['mc1', 'mc2', 'mc3', 'mc4', 'mc5'])] || '' : '';
  if (id === 'fingers' || id === 'toes') return bones ? DIGIT[nearest(Object.keys(DIGIT).filter(k => k.startsWith(id.slice(0, 3))))] || '' : '';
  if (id === 'kneefront') return y > 47.5 ? 'above the kneecap' : y < 42 ? 'just below the kneecap' : 'over the kneecap';
  if (id === 'heel') return s.n[1] < -.6 ? 'underneath' : s.n[2] < -.55 ? 'at the back' : of('outer side', 'inner side'); if (id === 'achilles') return 'over the Achilles tendon';
  if (id === 'lowback' || id === 'midback') return Math.abs(x) < 1.8 ? 'over the spine' : Math.abs(x) < 6 ? 'beside the spine' : 'out to the side';
  if (id === 'groin') return z < -6 ? 'between the buttocks' : ''; if (id === 'ribs') return s.n[2] > .6 ? 'at the front' : s.n[2] < -.6 ? 'at the back' : 'at the side'; if (id === 'ear') return z < -2.8 ? 'behind the ear' : z > 1.8 ? 'in front of the ear' : ''; return '';
}
/* the patch of skin that a mark on a muscle, ligament, or bone lies under. A left or right part keeps its side, even close to the middle */
function outer(s) {
  const g = outer_(s); if (!g || !s.part.pair || Math.abs(g.p[0]) >= 1.9) return g; const id = b.parts[g.inst >> 1].id; if (!MIDDLE.test(id) || LONE.test(id)) return g;
  const i = g.inst & ~1 | s.inst & 1, e = b.near(i, [i & 1 ? 2.4 : -2.4, g.p[1], g.p[2]]); return e ? { inst: i, p: e.p } : g;
}
/* tapped: straight back towards the eye that saw it, the last skin met on the way, or else the nearest. Picked by name: the skin a person would point to */
function outer_(s) {
  const p = s.at || s.p, v = s.view || s.look, home = s.look && !s.view && s.part.home ? b.byId.get(s.part.home) : -1;
  if (home >= 0 && s.part.pin) { const i = home * 2 + (s.inst & 1), k = s.part.pin, g = b.near(i, b.carry([i & 1 ? -k[0] : k[0], k[1], k[2]], s.look, i, 0, b.shape()).p); if (g) return { inst: i, p: g.p }; } // some are felt a little away from there. The place is given on the man's right side
  if (home >= 0 && !s.part.pair) { // one on the middle line, such as a disc: on the middle line, at its own height
    const i = home * 2, c = b.centre(s.inst), y = c ? c.p[1] : s.p[1], z = s.part.id === 'skull' ? 0 : b.centre(i).p[2] < 0 ? -1 : 1, h = z && b.pierce([-.02, y, z * 40], [0, 0, -z], 'skin', 60)[0], q = z ? [-.02, y, h ? z * (40 - h.depth) : z * 20] : [-.02, 180, -1], g = h && h.inst >> 1 === home ? { p: q } : b.near(i, q); if (g) return { inst: i, p: g.p };
  }
  if (v) { const h = b.pierce(p.map((x, k) => x + v[k] * 16), v.map(x => -x), 'skin', 32), q = h.filter(x => x.depth < 16.6).pop() || h[0]; if (q && (home < 0 || q.inst >> 1 === home)) return { inst: q.inst, p: p.map((x, k) => x + v[k] * (16 - q.depth)) }; }
  if (home >= 0) { const inst = home * 2 + (s.inst & 1), g = b.near(inst, p); if (g) return { inst, p: g.p }; }
  return skinAt(p);
}
/* the nearest patch of skin to a point */
function skinAt(p) {
  let best = null; b.parts.forEach((o, i) => { if (o.layer === 'skin') for (const inst of [2 * i, 2 * i + 1]) { const c = b.centre(inst); if (!c) continue; const m = inst & 1 ? -1 : 1, far = len(p.map((x, k) => { const y = k ? x : x * m; return Math.max(c.lo[k] - y, 0, y - c.hi[k]); })); if (best && far > best.d) continue; const g = b.near(inst, p); if (g && (!best || g.d < best.d)) best = { inst, p: g.p, d: g.d }; } }); return best;
}
function over(s) { if (s.layer === 'skin') return s.part.id; const q = outer(s); return q ? b.parts[q.inst >> 1].id : ''; }

/* a long muscle, bone, or joint crosses more than one part of the body: say which part was tapped, unless its own name already does.
   RUNS: named from one place to another, so always say. EXACT: small ones that are only ever in one place. ONE: areas that are only sides of the same thing */
const RUNS = /^(trapup|traplow|levator|ed|wristflex|fingerflex|gracilis|toeext|toeflex|tibpost|achilles|itb|skull|spinetips|lineaalba)$/, EXACT = /^((toe|mt|finger|mc|rib)\d+|sesamoids|scjoint)$/,
  ONE = [/^a_neck/, /^a_shoulder/, /^a_arm(front|back)$/, /^a_elbow/, /^a_forearm/, /^a_wrist/, /^a_thigh/, /^a_knee/, /^a_(shin|calf)$/, /^a_(ankle|achilles)/], SIDED = /\b(front|back|inner|outer|outside|inside|side|top|under|shin|calf)\b/i;
function area(s) {
  const p = s.part, runs = RUNS.test(p.id), i = s.view ? b.byId.get(s.place) : undefined; if (i === undefined || EXACT.test(p.id) || !p.pair && !runs || s.view[2] > .3 && /^(sij|ribjoints|iliolumbar|sacrotuberous)$/.test(p.id)) return '';
  const n = low(b.parts[i].name), home = s.place === p.home; if (!home && SIDED.test(p.name) && ONE.some(r => r.test(s.place) && r.test(p.home))) return ''; return runs || !home && !low(p.name).includes(n.replace(/s$/, '')) ? n : '';
}

/* what lies under a marked patch: thirteen lines straight in, stopping at the bone or halfway through a thin part. A muscle counts when enough of the lines meet it */
const REACH = { arm: 5, leg: 5, thigh: 8, hip: 8, elbow: 3, hand: 2.2, foot: 2.6, head: 3, a_shouldertop: 4 }, KNOWN = { lcl: 5, mcl: 5, atfl: 4, cfl: 4, elbowinner: 4, elbowouter: 4, carpaltunnel: 2, clavicle: 3, sternum: 2, calcaneus: 2 },
  AIM = { a_ankleout: { peroneals: 2 }, a_shouldertop: { supraspinatus: 2, levator: 2, serratus: 0, intercostals: 0, throat: 0 }, a_armpit: { lats: 2, subscapularis: 2, teresmajor: 2, biceps: 0, intercostals: 0 },
    a_footout: { solemuscles: 2, mt5: 5, ankleband: 0 }, 'a_heel underneath': { achilles: 0, plantaris: 0, toeflex: 0 }, a_groin: { hiprot: 0, iliopsoas: 3 }, a_hipfront: { iliopsoas: 3 }, a_shoulder: { triceps: 0, coraco: 0 }, a_thumbbase: { knuckles: 0 },
    a_collar: { clavicle: 6, subclavius: 4, intercostals: 0, serratus: 0 } }, // what hands look for there, and what they don't
  /* and what's looked for there even when the lines just miss it: the part, and how near it has to be, in cm. The joint at the base of the thumb has no part of its own in the model */
  ALSO = { 'a_heel underneath': ['plantarfascia', 5], a_shoulder: ['supraspinatus', 7], a_ankleout: ['atfl', 4], a_bigtoe: ['ballfoot', 3], a_kneefront: ['patellartendon', 2.6] }, CMC = { layer: 'ligs', name: 'Joint at the base of the thumb', proper: 'thumb carpometacarpal joint (CMC)' },
  JOINT = /^a_(jaw|shouldertop|sacrum|elbow|wrist|palm|thumb|fingers|knee|ankle|heel|sole|foot|ball|bigtoe|toes)/;
function under(s) {
  const far = REACH[s.part.id] || REACH[s.part.zone] || 6, spot = s.part.id + ' ' + s.where, aim = { ...AIM[s.part.id], ...AIM[spot], ...(s.part.id === 'a_lowback' && Math.abs(s.p[0]) < 3.5 ? { multlow: 4, ql: 0 } : s.part.id === 'a_lowerstomach' && Math.abs(s.p[0]) < 6 ? { extoblique: 0, intoblique: 0 } : 0) }, R = s.r * .62, head = s.part.zone === 'head', part = i => b.parts[i], W = k => k ? 1 : 1.5;
  const skin = b.bundle(s.p, s.n, R, 'skin', -2.5, 26, true), bone = b.has('bones') ? b.bundle(s.p, s.n, R, 'bones', -1, far + 1, true) : null, sheet = /^(elbow|leg)$/.test(s.part.zone) && b.has('ligs') ? b.bundle(s.p, s.n, R, 'ligs', -1, far + 1, true).map(h => h.find(x => /membrane$/.test(part(x[1] >> 1).id))) : null, from = [], stop = []; let all = 0;
  skin.forEach((h, k) => { const e = h.filter(x => x[0] < 3 && !x[2]).sort((x, y) => Math.abs(x[0]) - Math.abs(y[0]))[0]; if (!e) return; const f = from[k] = e[0], exit = h.find(x => x[0] > f + .8 && x[2]), first = bone && bone[k].find(x => x[0] > f - .3); stop[k] = Math.min(f + far, exit ? f + (exit[0] - f) * .45 : 99, first ? first[0] + .2 : 99, sheet && sheet[k] ? sheet[k][0] : 99); all += W(k); });
  if (!all) return []; const joint = JOINT.test(s.part.id), tally = (name, least = .22) => { const T = new Map(); b.bundle(s.p, s.n, R, name, -1.5, far + 1, true).forEach((h, k) => { if (from[k] === undefined) return; const seen = new Set(); for (const [d, id] of h) { const i = id >> 1; if (d < from[k] - .6 || d > stop[k] || seen.has(i)) continue; seen.add(i); const o = T.get(i) || { p: part(i), w: 0, d: 0 }; o.w += W(k); o.d += (d - from[k]) * W(k); T.set(i, o); } });
    return [...T.values()].map(o => ({ p: o.p, share: o.w / all * (aim[o.p.id] ?? KNOWN[o.p.id] ?? 1), d: o.d / o.w })).filter(o => o.share > least).sort((x, y) => y.share / (1 + y.d * .12) - x.share / (1 + x.d * .12)); };
  const got = tally('muscles').slice(0, head ? 2 : 3).sort((x, y) => x.d - y.d); if (!head || s.part.id === 'a_jaw') if ((joint || got.length < 2) && b.has('ligs')) got.push(...tally('ligs', joint ? .12 : .22).slice(0, got.length > 1 ? 1 : 2));
  if (bone && got.length < 3) got.push(...tally('bones').filter(o => !got.length || o.share > .5 && o.d < (KNOWN[o.p.id] ? 2.6 : 1.3)).slice(0, got.length ? 1 : 2));
  const x = ALSO[spot] || ALSO[s.part.id], xi = x ? b.byId.get(x[0]) : undefined; if (xi !== undefined && !got.some(o => o.p.id === x[0])) { const g = b.near(xi * 2 + (s.inst & 1), s.p); if (g && g.d < x[1]) got.splice(got.length && got[0].p.layer === 'muscles' ? 1 : 0, 0, { p: part(xi) }); }
  if (s.part.id === 'a_thumbbase') got.splice(got.length ? 1 : 0, 0, { p: CMC }); return [...new Map(got.map(o => [o.p.name, o.p])).values()].slice(0, 4);
}
/* everything worked out from where a mark is. Done again when the figure changes or another layer arrives */
function study(s) { if (!b || s.bare) return; s.place = over(s); s.where = s.layer === 'skin' ? whereabouts(s) : s.area ??= area(s); s.under = null; }
const below = s => { if (!s.under && b && !s.bare && s.layer === 'skin' && b.has('muscles')) s.under = under(s); return (s.under || []).filter(p => own(p) !== low(s.part.name)); }; // no need to say the big toe lies under the big toe

function redraw(box, fn) { const i = [...box.querySelectorAll('button')].indexOf(document.activeElement); box.textContent = ''; fn(); if (i >= 0) { const q = box.querySelectorAll('button'), f = q[Math.min(i, q.length - 1)]; (f || cv).focus({ preventScroll: true }); } }

/* ---- keep the body, the pins, the lists, and the message in step ---- */
const patches = a => a.filter(s => s.layer === 'skin' && !s.bare).map(s => ({ p: s.p, n: s.n, r: s.r, level: strength(s.level) }));
function sync() {
  if (b) { b.setSpots(patches(spots)); for (let i = 0; i < b.parts.length * 2; i++) if (b.parts[i >> 1].layer !== 'skin') b.setPain(i, 0); spots.forEach(s => { if (s.layer !== 'skin') b.setPain(s.inst, strength(s.level)); }); }
  hint(); pins(); list(); notes(); card(); marked(); message(); picture(); $('lifted').hidden = !lifted.length; $('lifted-n').textContent = lifted.length === 1 ? '1 muscle lifted away' : lifted.length + ' muscles lifted away';
}
const hintNow = () => !b ? '' : problem || (coming ? 'Getting the ' + coming + ' ready.' : spots.length >= MAX ? FULL : HINT[layer]);
function hint() { $('hint').textContent = hintNow(); }
function pins() { const box = $('pins'); box.textContent = ''; if (!b) return; spots.forEach((s, i) => { s.pin = null; if (s.bare) return; const p = el('span', 'bm__pin' + (s === open ? ' is-on' : small(s) ? ' is-other' : ''), i + 1); p.style.setProperty('--h', heat(s.level)); s.pin = p; box.append(p); }); place(); }
const small = s => s !== open && (s.layer === 'skin' && layer !== 'skin' || lifted.includes(s.inst)); // pins from the Body view, and those of muscles lifted away, step back while you look at what's inside
function place() {
  if (!b) return; const near = close_(); if (cv.dataset.near !== String(near)) { cv.dataset.near = near; cv.style.touchAction = near ? 'none' : ''; }
  const c = b.cam, cp = Math.cos(c.pitch), F = [Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp], put = [];
  for (const s of [...spots.filter(s => !small(s)), ...spots.filter(small)]) if (s.pin) { const q = b.project(s.p), back = dot(s.n, F) < -.05, [x, y] = back ? [q.x, q.y] : apart(put, q.x, q.y, small(s) ? 26 : 31); s.xy = back || small(s) ? null : [x, y]; s.pin.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)' + (small(s) ? ' scale(.72)' : ''); s.pin.classList.toggle('is-behind', back); }
}
/* the marker at a point, if there's one to tap there */
const pinAt = p => spots.filter(s => s.pin && s.xy).map(s => [Math.hypot(p[0] - s.xy[0], p[1] - s.xy[1]), s]).filter(o => o[0] < 23).sort((x, y) => x[0] - y[0]).map(o => o[1])[0];
/* nudge a marker clear of the ones already placed */
function apart(put, x, y, gap) { for (const o of put) { const dx = x - o[0], dy = y - o[1], d = Math.hypot(dx, dy); if (d < gap) { x = o[0] + (d > .5 ? dx / d : 1) * gap; y = o[1] + (d > .5 ? dy / d : 0) * gap; } } put.push([x, y]); return [x, y]; }
function list() {
  const u = $('list'); $('empty').hidden = spots.length > 0; $('next').hidden = !spots.length;
  redraw(u, () => spots.forEach((s, i) => {
    const li = el('li', s === open ? 'is-on' : ''), go = el('button', 'go'), t = el('span'), x = el('button', 'x', '\u00d7'); li.style.setProperty('--h', heat(s.level)); go.type = x.type = 'button'; t.append(el('b', '', label(s, true))); if (more(s)) t.append(el('i', '', cap(more(s))));
    go.append(el('span', 'n', i + 1), t, el('span', 'v', s.level + ' / 10')); go.onclick = e => { if (!again(e)) show(s, true); }; x.setAttribute('aria-label', 'Remove ' + label(s, true)); x.onclick = e => { if (!again(e)) drop(s); }; li.append(go, x); u.append(li); }));
}

/* ---- NHS safety wording, shown only when it fits where the marks are ---- */
const words_ = p => p.name + ' ' + (p.proper || '') + ' ' + p.find, SAFE = [
  [s => s.part.zone === 'chest' || /^a_(breastbone|chest|collar|ribs)$/.test(s.place), 'Call 999 if chest pain or tightness is sudden and doesn\'t go away, spreads to your arm, shoulder, neck, jaw, stomach, or back, or makes you sweaty, sick, light-headed, or breathless. If chest pain comes and goes, or went away quickly but still worries you, call 111 or see a GP.', 'https://www.nhs.uk/symptoms/chest-pain/'],
  [s => s.part.zone === 'thigh' || /^(a_kneeback|popliteus|kneeback|calfout|calfin|soleus|plantaris|tibpost|toeflex)$/.test(s.part.id) || /^a_(calf|kneeback|thigh)/.test(s.place) || s.part.id === 'a_calf', 'If one leg is throbbing or swollen, or the skin there has changed colour, call 111 now, before you see me. It could be a blood clot. If you\'re breathless or have chest pain too, call 999.', 'https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/'],
  [s => /^a_(betweenblades|midback|lowback|sacrum|buttock)$/.test(s.place) || /^(back|hip)$/.test(s.part.zone) && /low|lumbar|sacr|spin|sciatica/i.test(words_(s.part)), 'If back or leg pain comes with numbness round your genitals or bottom, any change in how you pee, poo, or feel during sex, or pain, tingling, weakness, or numbness in both legs, call 999 or get someone to drive you to A&E.', 'https://www.nhs.uk/conditions/back-pain/'],
  [s => /^a_(forehead|crown|backhead|temple|eye)$/.test(s.place) || /headache/.test(s.part.find), 'Call 999 or get someone to drive you to A&E if a headache came on suddenly and is extremely painful, follows a head injury in the last 3 months, or comes with a very high temperature, a stiff neck, bright lights bothering you, a rash that doesn\'t fade when you press a glass on it, a fit, weakness, numbness, drowsiness, confusion, loss of sight, blurred or double vision, or trouble speaking or walking. Call 111 or ask for an urgent GP appointment if a headache comes with any other eye or vision trouble, a sore temple or scalp, or jaw pain when you eat.', 'https://www.nhs.uk/symptoms/headaches/'],
  [s => /^a_(underribs|upperstomach|belly|lowerstomach)$/.test(s.place), 'If stomach pain started suddenly and is severe, you\'re vomiting blood, your poo is black and sticky, you can\'t pee at all, or you can\'t poo or fart at all, call 999 or get someone to drive you to A&E. If stomach pain is getting worse, or has moved to your lower right side, call 111 or ask for an urgent GP appointment. If you\'re pregnant and don\'t need 999, call your maternity unit, or 111 if you can\'t reach them.', 'https://www.nhs.uk/symptoms/stomach-ache/']];
function notes() {
  const box = $('notes'), out = SAFE.filter(([f]) => spots.some(s => f({ part: s.part, place: s.place || s.part.home || s.part.id }))), key = out.map(o => o[2]).join(); if (box.dataset.key === key) return; box.dataset.key = key; box.textContent = '';
  out.forEach(([, t, h]) => { const p = el('p', 'bm__note', t + ' '), a = el('a', '', 'NHS advice'); a.href = h; a.rel = 'noopener'; p.append(a); box.append(p); });
}

/* the second half of a double tap lands on whatever has just opened or moved, so it's left alone: on the body, on the card, in the lists, and on anything that a second press would undo */
let tapT = -1e9, tapAt = [0, 0], cardOf = null; const when = e => e.timeStamp || performance.now(), twice = t => t - tapT < 400, once = () => { tapT = performance.now(); const c = $('card').style; c.pointerEvents = 'none'; setTimeout(() => { if (!twice(performance.now())) c.pointerEvents = ''; }, 420); };
const again = e => { const p = [e.clientX, e.clientY], r = e.detail === 2 || !!e.detail && twice(when(e)) && Math.hypot(p[0] - tapAt[0], p[1] - tapAt[1]) < 24; if (!r) { once(); tapAt = p; } return r; };

/* the card has just opened or shut, and this is the same place again: a slower second press, landing on whatever is there now */
let cardT = -1e9; const late = e => when(e) - cardT < 600 && Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) < 24;
addEventListener('click', e => { if (e.detail && late(e)) { e.preventDefault(); e.stopPropagation(); } }, true);
$('card').addEventListener('click', e => { tapAt = [e.clientX, e.clientY]; }, true); // where the last press on the card was
for (const x of document.querySelectorAll('summary')) x.addEventListener('click', e => { if (again(e)) e.preventDefault(); }); // nor does it shut what the first half of it opened
for (const x of document.querySelectorAll('input[type=checkbox]')) x.addEventListener('click', e => { if (again(e)) e.preventDefault(); }); // or take back an answer it has just given

/* ---- the card for one spot ---- */
function card() {
  const c = $('card'), s = open; if (s !== cardOf) { cardOf = s; once(); cardT = tapT; } c.hidden = !s; $('stage').classList.toggle('has-card', !!s); if (!s) { if (b) b.slide(0); return; }
  c.style.setProperty('--h', heat(s.level)); $('card-n').textContent = spots.indexOf(s) + 1; $('card-name').textContent = label(s, true); $('card-proper').textContent = more(s) ? cap(more(s)) : WORD[s.layer]; $('card-proper').hidden = !more(s);
  const u = $('card-under'), i = below(s); u.textContent = i.length ? 'Under here, by the names I use: ' + i.map(own).join('; ') + '.' : ''; u.hidden = !i.length;
  $('level').value = s.level; $('level').setAttribute('aria-valuetext', s.level + ' out of 10'); $('level-out').textContent = s.level + ' / 10';
  const r = $('card-row'), btn = (t, f, o = {}) => { const x = el('button', o.c || '', t); x.type = 'button'; if (o.on !== undefined) x.setAttribute('aria-pressed', o.on); x.onclick = f; (o.into || r).append(x); };
  redraw(r, () => {
    if (s.layer === 'skin' && b) { const z = el('div', 'bm__sizes'), q = el('p', '', 'How big is it?'); q.id = 'size-l'; z.setAttribute('role', 'group'); z.setAttribute('aria-labelledby', 'size-l'); z.append(q); r.append(z); ['Small', 'Medium', 'Large'].forEach((t, k) => btn(t, () => { s.size = k; s.r = radius(s); s.under = null; s.set = true; sync(); }, { on: s.size === k, into: z })); if (layer === 'skin') btn('See the muscles', () => { const back = leaving(); open = null; view('muscles', chosen()[1]); back(null); look(s); }); }
    if (s.layer !== 'skin' && b && !s.bare) btn('Not sure? Just pin the spot', () => pinInstead(s)); if (s.layer === 'muscles' && b && !s.bare) btn('Look underneath', () => lift(s)); const z = el('div', 'bm__end'); r.append(z); btn('Remove', () => drop(s), { c: 'plain', into: z }); btn('Done', done, { c: 'go', into: z }); });
}
/* room for the card: beside the body where there's width for it, otherwise slide the picture up until the spot shows */
function clear() {
  if (!b || !open || open.bare) return; if (wide.matches) return b.slide(0, 70);
  const S = $('stage').getBoundingClientRect(), r = $('card').getBoundingClientRect(), q = b.project(open.p), x = q.x + S.left, y = q.y + S.top, m = 34; let up = 0; if (x > r.left - m && x < r.right + m && y > r.top - m) { up = y - r.top + m + 14; b.slide(b.slid()[0] + up); }
  const bar = document.querySelector('.nav'), off = Math.min(r.bottom + 10 - innerHeight, y - up - m - (bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0)); if (off > 4) scrollBy({ top: off, behavior: reduced.matches ? 'auto' : 'smooth' }); // on a short screen, bring the card's last buttons up into view, as far as the mark itself allows
}
const radius = s => { const z = s.part.zone, k = z === 'hand' || z === 'foot' ? .42 : z === 'head' || z === 'neck' || z === 'elbow' ? .62 : z === 'arm' || z === 'knee' || z === 'leg' ? .8 : 1; return [3, 5.4, 9][s.size] * k; };
function show(s, fly) { keyed = false; if (fly && b && lifted.includes(s.inst)) { lifted = lifted.filter(i => i !== s.inst); b.hide(s.inst, false); problem = ''; } open = s; sync(); if (fly) $('card-close').focus({ preventScroll: true }); if (!b || s.bare) return; if (!fly) return clear(); if (s.layer !== 'skin' && layer !== s.layer && !(layer === 'ligs' && s.layer === 'bones')) view(s.layer, chosen()[1]); look(s); seeBody(); }
/* turn towards a spot and close in, in whatever room the card leaves */
let flew = false; const DEEP = ['muscles', 'ligs', 'bones']; // each is drawn with the ones after it
function look(s) {
  if (!b || s.bare) return; calm(); flew = !!open; const c = b.centre(s.inst); if (!c) return; const h = Math.max(...c.hi.map((v, k) => v - c.lo[k])), n = s.look || s.n, up = Math.abs(n[1]), flat = Math.hypot(n[0], n[2]), S = $('stage').getBoundingClientRect(), r = $('card').getBoundingClientRect(), in_ = open && !wide.matches;
  let yaw = flat > .2 ? Math.atan2(n[0], n[2]) : b.cam.yaw, pitch = Math.sign(n[1]) * Math.min(1.15, s.look ? Math.asin(up) : up < .5 ? up * .5 : .25 + (up - .5) * 1.8);
  /* an inner thigh faces the other leg: come round until nothing is in the way, or go back to where it was tapped from */
  const free = y => { const d = [Math.sin(y) * Math.cos(pitch), Math.sin(pitch), Math.cos(y) * Math.cos(pitch)], o = s.p.map((v, k) => v + d[k] * 2.2); return !(s.layer === 'skin' ? ['skin'] : DEEP.slice(DEEP.indexOf(s.layer))).some(l => b.pierce(o, d, l, 90).some(h => !b.hidden(h.inst))); };
  if (!s.look && flat > .2) { const y = [0, .5, -.5, .8, -.8, 1.1, -1.1, 1.4, -1.4].map(d => yaw + d).find(free); if (y !== undefined) yaw = y; else if (s.view) { yaw = Math.atan2(s.view[0], s.view[2]); pitch = Math.asin(s.view[1]); } }
  b.slide(in_ ? r.height / 2 + 8 : 0, open && !in_ ? 70 : 0); b.fly({ yaw, pitch, dist: Math.min(b.fit(), 62 + h * 2.6), tx: s.p[0] * .8, ty: s.p[1], tz: s.p[2] * .4 });
}
function shut() { const s = open, back = leaving(); open = null; sync(); back(s); if (flew && b) { flew = false; b.fly({ yaw: b.cam.yaw, pitch: .04 }); } }
/* someone using a keyboard or a screen reader keeps their place when the card goes: back to the body if that's where they marked it, otherwise on to that spot in the list */
let keyed = false;
function leaving() { const had = $('card').contains(document.activeElement), k = keyed; keyed = false; return s => { if (had && $('card').hidden) (k && !cv.hidden ? cv : s && $('list').querySelectorAll('.go')[spots.indexOf(s)] || (cv.hidden ? $('find').querySelector('summary') : cv)).focus({ preventScroll: true }); }; }
/* finished with this spot. On a phone the list and what comes next are below the body: scroll just far enough to show them */
function done() { shut(); if (innerWidth < 900) $('next').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'nearest' }); }
/* on a phone the name list is below the body: go up to it, so you see what you've marked */
function seeBody() { const S = $('stage'), r = S.getBoundingClientRect(); if (Math.min(innerHeight, r.bottom) - Math.max(80, r.top) < Math.min(r.height, innerHeight) * .55) S.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' }); }

/* ---- marking ---- */
function add(inst, p, n, o = {}) {
  const part = meta.parts[inst >> 1], same = o.fresh ? null : part.layer === 'skin' ? spots.find(s => s.layer === 'skin' && !s.bare && len(s.p.map((v, i) => v - p[i])) < s.r * .75) : spots.find(s => s.inst === inst); if (same) { show(same); return same; }
  if (spots.length >= MAX) { open = null; sync(); say(FULL); return null; }
  keyed = false; const s = { id: ++seq, inst, part, layer: part.layer, p, n, p0: p, n0: n, on: b ? b.shape() : who, on0: b ? b.shape() : who, level: o.level || 5, size: 1, bare: !!o.bare, look: o.look, at: o.at, view: o.view }; s.r = radius(s); spots.push(s); open = s; problem = ''; study(s); sync(); say('Marked: ' + label(s, true) + ', ' + s.level + ' out of 10. You can change how bad it is with the slider.'); if (!o.fresh) clear(); return s;
}
function drop(s) { const back = leaving(), t = label(s, true); if (lifted.includes(s.inst)) problem = ''; spots = spots.filter(x => x !== s); if (open === s) open = null; sync(); back(spots[spots.length - 1]); say('Removed: ' + t + '.'); }
/* not sure it's that muscle, ligament, or bone: swap the named part for a plain pin on the skin over the same place */
function pinInstead(s) {
  const q = outer(s); if (!q) return; const g = b.near(q.inst, q.p) || { p: q.p, n: s.n }; spots = spots.filter(x => x !== s); open = null; add(q.inst, g.p, g.n, { fresh: true, level: s.level }); clear();
}
const putBack = () => { lifted = []; if (b) b.showAll(); };
const away = i => { if (!lifted.includes(i)) lifted.push(i); b.hide(i, true); };
async function lift(s) {
  if (layer !== 'muscles' && !await view('muscles', chosen()[1]) || open !== s) return;
  const back = leaving(), y = b.project(s.p).y + b.slid()[0]; if (!s.set) spots = spots.filter(x => x !== s); away(s.inst); open = null; problem = spots.length >= MAX ? '' : 'That muscle is lifted away' + (s.set ? ', and still marked' : ' and unmarked') + '. Tap what hurts underneath.'; sync(); b.slide(Math.max(0, y + cv.getBoundingClientRect().top - $('foot').getBoundingClientRect().top + 34)); back(null); say(hintNow()); // keep the spot just uncovered clear of the bar with Put back on it
}
$('putback').onclick = e => { if (again(e)) return; putBack(); problem = ''; sync(); cv.focus({ preventScroll: true }); say('The muscles are back.'); };
$('card-close').onclick = shut;
$('level').addEventListener('input', e => { if (!open) return; open.level = +e.target.value; open.set = true; sync(); });
/* scrolling the page with a thumb that happens to land on the slider isn't an answer: put back what was there */
let was = null; $('level').addEventListener('pointerdown', () => { was = open && { s: open, level: open.level, set: open.set }; }); $('level').addEventListener('pointercancel', () => { if (was && was.s === open) { open.level = was.level; open.set = was.set; sync(); } was = null; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) shut(); });

/* ---- layers and figure. The newest request wins, and the buttons always say what's shown or on its way ---- */
let turn = 0, busyT = 0;
const press = (l, w) => { document.querySelector('input[name=layer][value=' + l + ']').checked = true; document.querySelector('input[name=who][value="' + w + '"]').checked = true; };
const chosen = () => [document.querySelector('input[name=layer]:checked').value, +document.querySelector('input[name=who]:checked').value];
const busy = on => { clearTimeout(busyT); if (on) busyT = setTimeout(() => $('stage').classList.add('is-busy'), 250); else $('stage').classList.remove('is-busy'); };
async function view(l, w) {
  press(l, w); problem = ''; if (!b) { layer = l; who = w; return false; } // remembered until the 3D is up
  const it = b, me = ++turn, figure = w !== it.shape(), news = figure || l !== it.mode(), what = figure ? (w ? 'woman' : 'man') + '\'s figure' : BUTTON[l].toLowerCase(); coming = it.has(l, w) ? '' : what; busy(!!coming); sync(); if (coming) say(hintNow()); let bad = false; try { await it.view(l, w); } catch (e) { bad = true; }
  if (it !== b || me !== turn) return false; coming = ''; busy(false);
  if (bad) { press(it.mode(), it.shape()); problem = 'The ' + what + ' didn\'t load. Check your connection and tap ' + (figure ? (w ? 'Woman' : 'Man') : BUTTON[l]) + ' to try again.'; say(problem); }
  else if (news) say('Showing the ' + what + '.'); settle(); return !bad;
}
/* take stock of what's now shown: marks move with the body, lifted muscles go back when you leave them, and a layer that has just arrived may say more about a mark */
let had = '';
function settle() { layer = b.mode(); who = b.shape(); if (layer !== 'muscles' && lifted.length) putBack(); const now = ['muscles', 'bones', 'ligs'].filter(n => b.has(n)).join(); for (const s of spots) if (s.on !== who || s.bare || s.loose) reset(s); else if (now !== had) study(s); had = now; sync(); }
function reset(s) {
  if (s.bare) { const g = spotFor(s.inst); if (!g) return; Object.assign(s, { p: g.p, n: g.n, p0: g.p, n0: g.n, on: who, on0: who, look: g.look, bare: false }); s.r = radius(s); return study(s); }
  const g = b.carry(s.p0, s.n0, s.inst, s.on0, who); s.p = g.p; s.n = g.n; s.at = null; s.on = who; s.loose = !b.has(s.layer); study(s);
}
document.querySelector('.bm__left').addEventListener('click', () => { touched = true; });
document.querySelectorAll('input[name=layer]').forEach(r => r.addEventListener('change', () => { touched = true; open = null; view(r.value, chosen()[1]); }));
document.querySelectorAll('input[name=who]').forEach(r => r.addEventListener('change', () => { touched = true; view(chosen()[0], +r.value); }));

/* ---- turning, zooming, tapping ---- */
const cv = $('body'), pts = new Map(); let downAt = null, moved = 0, pinch = null, hoverT = 0, rolled = -1e9;
const slack = e => e.pointerType === 'mouse' ? 6 : 10; // how far a tap can stray from where it landed, in pixels: a finger is never quite still
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function calm() { touched = true; if (b && b.auto()) { b.setAuto(false); spinner(); } }
function spinner() { const on = b && b.auto(), s = document.querySelector('[data-view=spin]'); s.classList.toggle('is-on', !!on); s.setAttribute('aria-label', on ? 'Stop turning' : 'Start turning'); }
cv.addEventListener('pointerdown', e => { if (!b || e.button) return; const p = at(e); pts.set(e.pointerId, p); if (pts.size === 1) { downAt = [...p, when(e), twice(when(e)) || late(e) || $('card').style.pointerEvents === 'none']; moved = 0; } else { downAt = null; const [q, r] = [...pts.values()]; pinch = [Math.hypot(q[0] - r[0], q[1] - r[1]), (q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; } if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId); calm(); });
cv.addEventListener('pointermove', e => {
  if (!b) return; const p = at(e), o = pts.get(e.pointerId); if (!o) { if (e.pointerType === 'mouse') hover(p); return; }
  pts.set(e.pointerId, p); if (pts.size === 2) { const [q, r] = [...pts.values()], d = Math.hypot(q[0] - r[0], q[1] - r[1]), x = (q[0] + r[0]) / 2, y = (q[1] + r[1]) / 2; if (pinch && pinch[0] > 10) { b.zoom(pinch[0] / d, x, y); b.pan(x - pinch[1], y - pinch[2]); } pinch = [d, x, y]; e.preventDefault(); return; }
  moved = downAt ? Math.max(moved, Math.hypot(p[0] - downAt[0], p[1] - downAt[1])) : 99; if (moved > slack(e)) { flew = false; cv.classList.add('is-down'); tip(null); if (e.shiftKey) b.pan(p[0] - o[0], p[1] - o[1]); else { const dx = p[0] - o[0], dy = p[1] - o[1]; if (close_()) { b.turn(dx * .0085 * Math.max(.35, b.cam.dist / b.fit()), 0); if (!b.pan(0, dy) && e.pointerType === 'touch') { scrollBy({ top: -dy, behavior: 'instant' }); pts.set(e.pointerId, at(e)); } } else b.turn(dx * .0085, e.pointerType === 'mouse' ? dy * .006 : 0); } }
});
const close_ = () => b.cam.dist < b.fit() * .72;
/* two fingers always belong to the body; one finger up or down scrolls the page until you've zoomed in, and again once the picture can't go any further. A finger put down to stop a gliding page isn't a tap: the browser won't let that one be cancelled */
addEventListener('scroll', () => { rolled = performance.now(); }, { passive: true });
for (const t of ['touchstart', 'touchmove']) cv.addEventListener(t, e => { if (e.cancelable) { if (e.touches.length > 1) e.preventDefault(); } else if (performance.now() - rolled < 250) downAt = null; }, { passive: false });
/* a tap: it hardly moved, it wasn't held down, it isn't half of a double tap, and it wasn't to close the menu */
function up(e) { const p = pts.get(e.pointerId); pts.delete(e.pointerId); cv.classList.remove('is-down'); pinch = null; if (!p || !b) return; if (e.type === 'pointerup' && downAt && moved <= slack(e) && when(e) - downAt[2] < 1000 && !downAt[3] && !document.querySelector('.nav__links.is-open')) { tapAt = [e.clientX, e.clientY]; tap(p); } if (!pts.size) downAt = null; }
/* a phone follows a tap with a click in the same place. By then the card may have opened there, and the click would press one of its buttons. Stopping it also stops the keyboard and the menu closing, so do both here */
cv.addEventListener('touchend', e => { if (!e.cancelable) return; e.preventDefault(); cv.click(); const a = document.activeElement; if (a && a.matches('input[type=search], input[type=text], textarea')) a.blur(); }, { passive: false });
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { tip(null); if (b) b.setHover(-1); });
/* the same place on the other side of the body is a spot of its own, however close together the two are on a small screen */
const across = (o, h, p) => h && h.inst !== o.inst && h.inst >> 1 === o.inst >> 1 && Math.hypot(p[0] - o.xy[0], p[1] - o.xy[1]) > (MIDDLE.test(o.part.id) ? 15 : 11);
function tap(p) { const o = pinAt(p), h = b.hit(p[0], p[1], touchy.matches ? 2.4 : 1.2); if (o && !across(o, h, p)) { tip(null); return show(o); } if (!h) { if (open) shut(); return; } const g = b.near(h.inst, h.p); add(h.inst, h.p, g ? g.n : h.view, { at: h.p, view: h.view }); tip(null); }
function hover(p) { const t = performance.now(); if (t - hoverT < 45) return; hoverT = t; if (pinAt(p)) { cv.classList.add('is-over'); b.setHover(-1); return tip(null); } const h = b.hit(p[0], p[1], 1); cv.classList.toggle('is-over', !!h); if (!h) { b.setHover(-1); return tip(null); } const q = b.parts[h.part]; b.setHover(q.layer === 'skin' ? -1 : h.inst); tip(p, q, side({ part: q, inst: h.inst, layer: q.layer, p: h.p })); }
function tip(p, part, sd) { const t = $('tip'); if (!p) { t.hidden = true; return; } t.textContent = ''; t.append(el('b', '', part.name + (sd ? ', ' + yours(sd) : ''))); if (part.layer !== 'skin' && part.proper) t.append(el('i', '', cap(part.proper))); t.hidden = false; const W = cv.clientWidth, w = t.offsetWidth, x = Math.max(8, Math.min(W - w - 8, p[0] + 18)), y = p[1] > 80 ? p[1] - t.offsetHeight - 14 : p[1] + 22; t.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
cv.addEventListener('wheel', e => { if (!b || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); calm(); const p = at(e); b.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .008), p[0], p[1]); }, { passive: false });
cv.addEventListener('keydown', e => {
  if (!b || e.ctrlKey || e.metaKey || e.altKey) return; const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (k) { calm(); if (e.shiftKey) b.pan(-k[0] * 40, k[1] * 40); else b.turn(k[0] * .22, k[1] * .16); } else if (e.key === '+' || e.key === '=') { calm(); b.zoom(.82); } else if (e.key === '-') { calm(); b.zoom(1.22); } else if (e.key === 'Enter' || e.key === ' ') { calm(); tap([cv.clientWidth / 2, cv.clientHeight / 2]); if (open && !$('card').hidden) { keyed = true; $('level').focus({ preventScroll: true }); } } else return; e.preventDefault();
});
$('views').addEventListener('click', e => {
  const v = e.target.closest('button'); if (!v || !b || e.detail && twice(when(e)) && Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) < 24) return; const k = v.dataset.view; if (k === 'spin') { if (again(e)) return; touched = asked = true; b.setAuto(!b.auto(), true); return spinner(); } calm(); flew = false;
  if (k === 'in') b.zoom(.76); else if (k === 'out') b.zoom(1.32); else if (k === 'above') b.fly({ yaw: b.cam.yaw, pitch: 1.05, dist: b.fit(92, 70), ty: 146 }); else if (k === 'below') b.fly({ yaw: b.cam.yaw, pitch: -1.2, dist: b.fit(62, 46), ty: 6 }); else b.home({ front: 0, back: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 }[k]);
});

/* ---- find it by name: also the way in for anyone who can't use the 3D ---- */
let zone = '', rows = new Map(); const pending = new Map(); // buttons in the list by part and side; and parts chosen while their layer is still loading
const zoned = k => { zone = k; [...$('zones').children].forEach(c => c.setAttribute('aria-pressed', c.dataset.zone === k ? 'true' : 'false')); };
function zones() { if ($('zones').children.length) return; ZONES.forEach(k => { const x = el('button', '', ZONE[k] || cap(k)); x.type = 'button'; x.dataset.zone = k; x.setAttribute('aria-pressed', 'false'); x.onclick = e => { if (again(e)) return; $('q').value = ''; zoned(zone === k ? '' : k); results(); }; $('zones').append(x); }); }
const SAME = { forefoot: 'metatarsal', tummy: 'stomach', belly: 'stomach', bottom: 'buttock', backside: 'buttock', bum: 'buttock', bums: 'buttock', migraine: 'headache', migraines: 'headache', tmd: 'tmj', prolapsed: 'slipped', herniated: 'slipped', bulging: 'slipped', slip: 'slipped', sprained: 'sprain', twisted: 'sprain', rolled: 'sprain', feet: 'foot', calves: 'calf', disk: 'disc', disks: 'disc', discs: 'disc',
  shoudler: 'shoulder', sholder: 'shoulder', sholders: 'shoulder', carpel: 'carpal', carple: 'carpal', planter: 'plantar', fascitis: 'fasciitis', faciitis: 'fasciitis', fasciitus: 'fasciitis', achillies: 'achilles', achilies: 'achilles', archilles: 'achilles', crotch: 'groin', siatica: 'sciatica', tenis: 'tennis', rotor: 'rotator', rotary: 'rotator', hamsting: 'hamstring', hammy: 'hamstring', hammies: 'hamstring', arches: 'arch', flatfeet: 'flat', sinuses: 'sinus', lowerback: 'lower back', traps: 'trapezius', trap: 'trapezius', osteoarthritis: 'arthritis',
  shoulderblade: 'shoulder blade', shoulderblades: 'shoulder blade', buttcheek: 'butt cheek', funnybone: 'funny bone', hipflexor: 'hip flexor', thighbone: 'thigh bone', shouder: 'shoulder', sholdr: 'shoulder', scapulla: 'scapula', clavical: 'clavicle', collorbone: 'collarbone', colar: 'collar', trapezious: 'trapezius', trapizius: 'trapezius', coxyx: 'coccyx', coccix: 'coccyx', cocyx: 'coccyx', sacroilliac: 'sacroiliac', lumber: 'lumbar', bak: 'back', syatica: 'sciatica', sciatca: 'sciatica', sciattica: 'sciatica',
  piriformus: 'piriformis', piraformis: 'piriformis', periformis: 'piriformis', pecks: 'pecs', stomache: 'stomach', stomack: 'stomach', grion: 'groin', tigh: 'thigh', thy: 'thigh', quadraceps: 'quadriceps', hammstring: 'hamstring', nee: 'knee', kneee: 'knee', patela: 'patella', cartlidge: 'cartilage', cartledge: 'cartilage', ligiment: 'ligament', calve: 'calf', ankel: 'ankle', ancle: 'ankle', heal: 'heel', achiles: 'achilles', wirst: 'wrist', rist: 'wrist', forarm: 'forearm',
  bycep: 'biceps', bicept: 'biceps', figers: 'finger', forefinger: 'index finger', pinkie: 'little finger', nek: 'neck', shoulda: 'shoulder', sholdar: 'shoulder', shouler: 'shoulder', shouldar: 'shoulder', showlder: 'shoulder', hamstrng: 'hamstring', hamstringg: 'hamstring', siatic: 'sciatica', ciatica: 'sciatica', achilees: 'achilles', akilles: 'achilles', archillies: 'achilles', ankal: 'ankle', anckle: 'ankle', wriste: 'wrist', ellbow: 'elbow', glutius: 'gluteus', gluteous: 'gluteus',
  pirifomis: 'piriformis', quadracep: 'quadriceps', kwads: 'quads', kneck: 'neck', thoat: 'throat', stomic: 'stomach', migrane: 'headache', forhead: 'forehead', colarbone: 'collarbone', sternam: 'sternum', diaphram: 'diaphragm', diafram: 'diaphragm', hammertoes: 'hammer toe', dequervains: 'de quervain' };
for (const w of 'strained strain tendonitis tendinitis tendinopathy pain painful sore ache aching hurts my the a of in and left right torn tear pulled stiff tight clicking swollen blood muscle muscles tendon tendons hurt hurting to at down out put threw gone went night pains around round on after fall fell falling for this but car again need her then'.split(' ')) SAME[w] = ''; // words that say what's wrong, not where
const VAGUE = new Set('bone joint nerve ligament cartilage arthritis bursitis fracture cramp tunnel impingement line crease point spur pad head'.split(' ')); // too common to go on alone
const plain = s => s.toLowerCase().normalize('NFD').replace(/['\u2018\u2019\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\b(left|right) ?hand (?=(sided?|corner)\b)/g, '$1 '); // "the right hand side" isn't the hand
const has = (t, x) => x.length < 3 || /^(face|hand|corn|lat)$/.test(x) ? t.includes(' ' + x + ' ') || t.includes(' ' + x + 's ') : t.includes(' ' + x), text_ = p => p.all || (p.nm = ' ' + plain(p.name) + ' ', p.more = ' ' + plain((p.proper || '') + ' ' + p.find) + ' ', p.all = p.nm + p.more + plain(ZONE[p.zone] || p.zone) + ' ');
const FEEL = /^(numb|tingl|pin$|needle|cramp|spasm)/, // a feeling: with a place typed as well, the place decides
  LOW = /bottom (left |right |two |2 )?(of|half|part|end|side|back|spine|rib|leg|neck|abs|tummy|stomach|lip|jaw|teeth|tooth|toe|vert|disc|foot|feet)|(foot|feet) bottom|back (right )?(at|near|towards?|by) (the |my )?(very )?bottom/, // the low end of something, not the buttock
  HOW = /^(it|bad|long|frozen|desk|typing|(run|sit|climb|jump|throw|twist|lock|click|grind|pop|knot|sprain)\w*)$/, ABOUT = /^(side|top|front|inner|outer|inside|outside|deep|bottom|under|behind|below|above|middle|edge|upper|lower|along|across|just|little)$/; // how it happened, and whereabouts: neither is the place itself
/* how well each part fits what was typed: 0 for not at all */
const one = x => x.length > 3 && x.endsWith('s') && !x.endsWith('itis') ? x.slice(0, -1) : x, WHERE = /^(quad|quadricep|glute|achille|bicep|tricep|pec|lat|trapeziu|delt|deltoid|coccyx|sacrum|sternum|scapula|clavicle|patella|psoa|piriformi|rhomboid|itb|sciatica|headache|abs|butt|sij|tmj|scalp|acl|mcl|meniscu)$/, NOWHERE = /^(against|band|base|beside|between|big|button|corner|deepest|diagonal|fat|high|index|mid|ring|rim|roof|thin|tip|socket|between)$/;
/* does this name a place, by a whole word? "My knee" does, "bad" and "side" don't */
const isPlace = t => /\bit bands?\b/.test(plain(t)) || plain(t).split(' ').some(x => { if (SAME[x] === '') return false; const y = one(SAME[x] || x); return ZONES.includes(y) || WHERE.test(y) || ![ABOUT, HOW, NOWHERE].some(r => r.test(y)) && !VAGUE.has(y) && meta.parts.some(p => text_(p) && (p.nm.includes(' ' + y + ' ') || p.nm.includes(' ' + y + 's '))); });
/* the places in what was typed. "Back and side of my neck" is the back of my neck and the side of my neck, "2nd and 3rd toe" are both toes, and pain that goes down, up, into, or to somewhere is in both. "Lying face down" goes nowhere */
const placesIn = raw => raw.replace(/(^|\b(?!my|low|upp|mid)\w+ )(back|bottom)(?=(?:\W+(?:and|or|to|the|left|right|hand|top|bottom|front|sides?|inside|outside|inner|outer))+ (of (?:(?:my|the|your|left|right) )*\w+))/i, '$1$2 $3')
  .replace(/\bbottom(?= (?:and|or|&) (?:the )?back (of (?:(?:my|the|your|left|right) )*(?:foot|feet|heels?|toes?))\b)/i, 'bottom $1').replace(/\b(\d+(?:st|nd|rd|th))(?=(?:\W+(?:and|or|\d+(?:st|nd|rd|th)))+ (toe|finger|rib|metatarsal))/gi, '$1 $2')
  .replace(/\bbetween (?!(?:\w+ ){0,2}\w*blades)/i, '').split(/[,;&+/]|\b(?:and|or|to|into|from)\b|\b(?:down|up) (?=in|out|to|my|the|left|right|one|both|leg|arm)/i).filter(isPlace);
/* "back" isn't always the back: "went back to work", "it keeps coming back", "my knee pain is back". Take it out, so long as a place is left */
const AGAIN = [/\b(go|goes|going|went|gone|get|gets|getting|got|been|just|i['\u2019]?m|am) back (?=(?:to|into|at|on|from(?! the (?:neck|waist|shoulder|hip|rib|top|bottom))|in (?:to|the (?:gym|pool|office|saddle)))\b)/gi, /^()back (?=(?:to|into|at|in to|in) (?:work|school|uni\w*|training|exercise|sport\w*|football|rugby|tennis|golf|netball|hockey|\w+ing|the (?:gym|pool|office|pitch))\b|on (?:my|the) bike\b|from (?!(?:the |my )?(?:neck|waist|shoulder|hip|rib|top|bottom|middle|spine|skull|head|bum|base))(?:work|holiday|school|the gym|[\w' -]{2,30}(?:[,;.&]| and | but )))/gi,
  /\b(come|comes|coming|came) back\b/gi, /\b(is|are|it['\u2019]?s) back(?=\W*$| (?:again|with|after|since|but|now|worse|to (?:normal|\w+ing)|and (?:it\w*|worse|hurt\w*|bad|sore|now|even|really|very))\b)/gi];
function search(raw) {
  const without = AGAIN.reduce((t, r) => t.replace(r, '$1 '), raw); if (without !== raw && isPlace(without)) { const at = placesIn(without); raw = at.length === 1 ? at[0] : without; }
  const [lead, ...rest] = raw.split(/[^a-z0-9](?:when(?:ever)?|while|if|for|since|because|after)[^a-z0-9]/i); if (rest.length && !/\b(cant|cannot|couldnt|unable)\b/.test(plain(lead)) && isPlace(lead)) raw = lead; // "my knee hurts when I bend my leg" is about the knee
  const both = seek(raw), each = both ? placesIn(raw).map(seek) : []; if (each.length < 2 || meta.parts.some(p => text_(p) && p.nm.startsWith(' ' + plain(raw)))) return both;
  return p => { const a = both(p), v = each.map(f => f(p)); return a && v.every(Boolean) && !/\bback\b/.test(plain(raw)) ? 99 + a : Math.max(a, ...v.map((x, i) => x && x + 9 * (v.length - i))); }; // "my knee and my hip" is about both, in that order, after anything known by the pair of them
}
function seek(raw) {
  const typed = plain(raw).replace(/\bmy but\b|^((numb|sore|left|right) )?but$|\bbut(?= (cheek|muscle|bone))/g, m => m + 't').replace(/\b(behind|sprain(ed)?) ((in|around|my|the|your) )*back\b/, 'back').replace(/\bsides? (of )?((my|the|your|left|right) )*(heel|ankle|elbow|wrist|thumb|finger)/, '$4').split(' ').filter((x, i, a) => x && (x !== 'it' || a.length < 2 || /^(b|ba|ban|bands?)$/.test(a[i + 1] || ''))); let w = typed.map(x => { const k = x in SAME ? x : x.replace(/s$/, ''); return k in SAME && !(k === 'bottom' && LOW.test(typed.join(' '))) ? SAME[k] : x; }).join(' ').split(' ').filter(Boolean); if (!w.length) w = typed; if (!w.length) return null;
  const some = t => t.length && meta.parts.some(p => t.every(x => has(text_(p), x))), inName = x => meta.parts.some(p => text_(p) && has(p.nm, x)); w = w.map(one);
  const at = w.filter(x => !FEEL.test(x) && some([x])); if (at.length && w.some(x => FEEL.test(x)) && !meta.parts.some(p => p.layer === 'skin' && w.every(x => has(text_(p), x)) && at.some(x => has(p.nm, x) || p.zone === x))) w = at;
  /* all the words, or the ones the map knows, or the ones that name a place, or all but one of them */
  w = [w, w.filter(x => some([x])), w.filter(x => !VAGUE.has(x)), w.filter(x => some([x]) && !HOW.test(x)), w.filter(x => some([x]) && !HOW.test(x) && !ABOUT.test(x)), w.filter(x => inName(x) && !VAGUE.has(x)), w.filter(inName), ...w.map((_, i) => w.filter((_, k) => k !== i)), w.filter(x => ZONES.includes(x))].find(some) || w; const q = w.join(' ');
  const low = /^(low(er)?|upper|mid(dle)?) back$/.test(q); // the lower back, not the back of the lower leg
  return p => { text_(p); if (!w.every(x => has(p.all, x)) || low && /^(head|arm|elbow|hand|thigh|knee|leg|foot)$/.test(p.zone)) return 0; const whole = (t, x) => t.includes(' ' + x + ' ') || t.includes(' ' + x + 's '), named = w.every(x => has(p.nm, x)), full = named && w.every(x => whole(p.nm, x)), t = p.nm + p.more, exact = w.every(x => whole(t, x)) ? .5 : 0, first = p.more.indexOf(' ' + w[0]), early = first < 0 ? 0 : .4 * Math.exp(-first / 40); if (p.zone === q) return 6 + named; return exact + early + (full && p.nm.startsWith(' ' + q) ? 4 : w.length > 1 && has(p.more, q) ? 3.5 : full ? 3 : named ? 2.3 : w.every(x => has(p.more, x)) ? 2 : 1); };
}
/* some things shouldn't wait for a mark on the body. Each line of words is one way of saying it: all() wants a word of every kind, in any order */
const all = (...a) => new RegExp('^' + a.map(x => '(?=.* (' + x + ') )').join('')), WEAK = 'weak(ness)?', BAD = 'sudden\\w*|nowhere|worst|severe\\w*|extreme\\w*|agony|unbearable|excruciating', DEAD = 'numb\\w*|(cant|no|lost|losing|loss of) (all |the |any )?feel\\w*', NUMB = DEAD + '|tingl\\w*|pins and needles', GONE = DEAD + '|' + WEAK, FELL = 'fall(?! asleep)|falling(?! asleep)|fell(?! (asleep|in love|run\\w*|walk\\w*|rac\\w*) )|fallen(?! (asleep|arch\\w*) )';
const ALARM = [
  ['If you\'re struggling to breathe, your face has dropped on one side, one arm is suddenly too weak or numb to lift and hold up, your speech is slurred, or you think this could be a heart attack or a stroke, call 999 now. If it could be a stroke, call even if it has passed.',
    / (heart|heartattack|hart attack|cardiac|angina|palpitations?|(mini ?)?strokes?|tia|bre[ae]th\w*|gasping|choking|suffocat\w*|wheez\w*|asthma attack|blue lips|lips (gone |going |are )?blue|(bells|facial|face) palsy|slur\w*|speech|trouble speaking|cant (speak|talk|smile|lift both arms)|words ((are|arent|is|keep|all|just|wont|come|came) )*(out|coming|wrong|jumbled|muddled|mixed)|cant find (my|the|any) (right )?words|paralys\w*) /,
    all('face|facial|mouth|smile', 'droop\\w*|drop|dropped|dropping|fallen|lopsided|funny|' + GONE), all('eye\\w*|lips?', 'droop\\w*|dropped|dropping'), all('(one|1|left|right) side( of (my |the )?body)?(?! of)', GONE), all('sudden\\w*', GONE), all('arm', 'leg', GONE), all('arm', '(gone|went|going) weak|weakness')],
  [SAFE[0][1], / chestpains? /, all('chest|breastbone|sternum', 'pain\\w*|pian\\w*|hurt\\w*|sore|ach(e|es|ing|y|ey)|discomfort|tight\\w*|pressure|heav\\w*|weight on|sitting on|elephant|crush\\w*|squeez\\w*|squash\\w*|burning|stabbing|throb\\w*|killing'), all('arm', 'jaw|sweat\\w*')],
  ['If your sight has suddenly gone or blurred, even in one eye, or you have a rash that doesn\'t fade when you press a glass on it, call 999 now.', / (vision|eyesight|sight|cant see(?! (why|what|how|a|it))|gone blind) /, all('rash', 'fad\\w*')],
  [SAFE[1][1], / ((blood)?clot(s|ted|ting)?|dvts?|d v t|deep vein|thromb\w*|embol\w*|phlebitis) /, all('calf|leg|thigh', 'swoll?en|swell\\w*|throb\\w*|puffy|bigger|flight|flying|plane'), all('calf|leg', 'red', 'hot|warm'), all('calf', 'red|hot|warm(?! up)'), /^(?!.* bruis)(?=.* (calf|leg|thigh) ).* (purple|blue|colou?r) /],
  [SAFE[2][1], / (equina|incontin\w*|bladder|bowels?|(cant|trouble|difficulty) (go(ing)? (to|for) (the |a )?|hold (in )?(my )?|control (my )?|stop )?((pee|poo|wee|urinat)\w*|toilet|loo)|cant tell when i need|(wet|wee|pee|poo|soil)\w* myself|leak\w* (wee|pee|urine)|saddle ana?es\w*|down both legs|double sciatica) /,
    all(NUMB, 'legs|both feet|bum|arse|backside|bottom(?! (of|lip|foot|feet|toes?|ribs?))|buttock\\w*|genital\\w*|private\\w*|bits(?! (of|on|in|round|around))|undercarriage|penis|vagina\\w*|testic\\w*|anus|back passage|groin|crotch|saddle|between my legs|down (there|below)|waist down|wipe|wee(?! (toe|finger|bit))|pee|poo|loo|toilet'), all(WEAK + '|cant move|(dont|wont) work|g[ai]v(e|es|ing) way', 'legs'), all('[sc]\\w*at+ica', 'both')],
  [SAFE[3][1], / (men\w*gitis|concuss\w*|unconscious|(knocked|blacked|passed) out|faint(ed|ing)|seizures?|thunderclap|arteritis) /, all('head|headaches?|migraines?', BAD + '|stiff neck|injur\\w*|hit|bang\\w*|bump(ed|ing)?|knock\\w*|whack\\w*|smack\\w*|kick\\w*|crash\\w*|accident|fell|fall|rash|fever\\w*|temperature|sight|eyesight|vision|see|bright lights?|lights? (hurt\\w*|bother\\w*|sensitiv\\w*)|sensitiv\\w* to (the )?(bright )?lights?|photophobi\\w*|blurr\\w*|confus\\w*'), all('stiff neck', 'rash|fever\\w*|temperature'), all('rash', 'fad\\w*')],
  [SAFE[4][1], / appendi(x|citis) /, all('black|tarry', 'poos?|stools?'), all('blood\\w*', 'vomit\\w*|puk\\w*|sick(ed|ing)?(?! of)|threw up|throw\\w* up'), all('stomache?|tummy|belly|abdom\\w*', BAD + '|pregnan\\w*')],
  ['If your hip is very painful after a fall, or you can\'t stand on it, call 999 or go to A&E. Do the same for an injury where you heard a crack or the part has changed shape, or for back pain after a serious accident. Don\'t drive yourself.',
    all('hips?', FELL + '|tripped|slipped(?! dis[ck])|cant (stand|walk) on (it|(my |the )?(left |right )?(hip|leg))|cant walk(?! (far|for|fast|long|very|much|without|with(?! (my|the|this) )|up|down|upstairs|downstairs|uphill|proper\\w*|normal\\w*|comfortabl\\w*|quick\\w*|straight|barefoot|after|around|round|as|more|past|to|a|in|first|until|\\d+) )|cant (put|bear|take) (any |my |much )*weight'), /^(?!.* (neck|back|spine|jaw|knuckles?) ).* (heard|felt) (\w+ ){0,3}(crack|snap)(ped|ed)? /, all('neck|back|spine|jaw', '(heard|felt) (\\w+ ){0,3}(crack|snap)(ped|ed)?', FELL + '|twisted|hit|injur\\w*|accident|crash'),
    / (changed shape|misshapen|(bent|twisted|knocked|pulled|went|looks?|(nose|jaw|collarbone|shoulder|elbow|arm|wrist|hand|finger|thumb|knee|leg|ankle|foot|toe) (is|has gone|gone)) out of shape|bent the wrong way|dislocated|(popped|come|came) out(?! (to|for|with|on my|in (?!my |the )|of (?!(its |the )?(joint|socket|place) )))) /,
    all('look(s|ed)? (bent|crooked|deformed|wonky)|deformed', FELL + '|twisted|tripped|hit|injur\\w*|accident|crash'), all('back|spine', '(car|bike|motorbike|road|road traffic|serious) (accident|crash)|(fell|fall|falling|fallen) (off|from|down)')],
  ['If a joint is hot and swollen, or you can\'t put any weight on an injury, call 111 or ask for an urgent GP appointment. If it\'s your hip you can\'t put weight on, call 999 or go to A&E.',
    /^(?!.* (hips?|wrists?|hands?|elbows?|shoulders?|arms?) ).* cant ((put|bear|take) (any |my |much )*weight|weight bear|(stand|walk) on (it|(my |the )?(left |right )?(ankle|knee|leg))(?! (for|in|first|all) )) /, /^(?!.* hips? )(?=.* cant (walk|stand) ).* (fell|fall|twisted|sprained|rolled|tripped|slipped|injur\w*) /,
    all('knees?|ankles?|elbows?|wrists?|hips?|shoulders?|toes?|thumbs?|fingers?|joints?', 'hot(?! (water|bath|shower|packs?|tub|weather|days?|and cold|stones?|flush\\w*) )', 'swollen|swelling|puffy')]];
const CANT = /\b(can ?(no)?t|could ?no?t|(unable|not able|hard|struggling) to)\b/g, FINE = /\b(heart rate monitor|irritable bowel|breath(ing)? ?(work|exercises?|techniques?|muscles?)|(breast|back|front|butterfly|swimming|swim|golf|tennis|rowing) strokes?|slipped (a |my |the )?dis[ck]s?|f[ae]ll(ing|en)? (pregnant|(back )?to sleep)|walk (the|my|our) dogs?|when (its|it is) (too |really |very |so )?hot(?! and))\b/g; // what counts as can't, and what's no cause for alarm
/* an old injury isn't an urgent one. For the last two rows, leave out the part of the sentence that is old, but keep the place: "fell on my hip last year" is quiet, "hip replaced in 2019, fell today and can't walk" isn't, and nor is "can't walk since a fall last year" */
const PAST = new RegExp(' (?:(?!(?:today|yesterday|tonight|last (?:night|week)|this (?:morning|afternoon|evening|week|weekend)|(?:hours?|days?|weeks?) ago|since) ).)*(?:(?:years?|months?) ago|last (?:year|summer|winter|spring|autumn|christmas)|when i was (?:a (?:little |small |young )?(?:kid|child|teen\\w*|boy|girl|lad|baby|student)|little|small|(?:much )?young\\w*|(?:(?:about|around|only) )?\\d+(?! (?:min|sec|hour|day|week|month|mile|metre|step))|at (?:school|college|uni\\w*)|in my (?:teens|\\w+ies|\\d+s))|previous(?:ly)?(?! (?:fit|well|fine|healthy|ok|good|active) )|as a (?:kid|child|teenager)|old (?:injur|break|broken|fractur|dislocat|sprain)\\w*|(?:19|20)\\d\\d) .*?(?=(?:and|but|now|then) (?!couldnt|could not)|$)', 'g'), PLACE = / (hips?|knees?|ankles?|shoulders?|elbows?|wrists?|fingers?|thumbs?|toes?|back|neck) /, STILL = /(can ?(no)?t|unable to|not able to) (walk|stand|put|bear|take)( \w+){0,4} /;
const urgent = raw => {
  const f = t => t.replace(CANT, 'cant').replace(FINE, ''), t = ' ' + plain(raw) + ' ', left = (' ' + plain(raw.replace(/[,.;]/g, ' and ').replace(new Date().getFullYear(), '')) + ' ').replace(/ (no previous|born (in )?\d+) /g, ' ').replace(PAST, m => (m.match(PLACE) || [' '])[0] + (m.match(STILL) || [''])[0]);
  return ALARM.filter(([, ...ways], i) => ways.some(r => r.test(f(i < ALARM.length - 2 ? t : left)))).map(a => a[0]);
};
let foundT = 0; const NONE = 'I can\'t find that one. Try a simpler word, such as shoulder or calf, or tap the spot on the body. You can also tell me in your own words under "Add a bit more, if you like". If it feels urgent, call 111, or 999 in an emergency.';
function results() {
  clearTimeout(foundT); const box = $('res'), raw = $('q').value, warn = urgent(raw); let n = 0; $('zones').hidden = !!raw.trim(); box.textContent = ''; box.scrollTop = 0; rows = new Map(); warn.forEach(t => box.append(el('p', 'alarm', t))); if (!meta) { if (raw || zone) box.append(el('p', 'none', 'The names haven\'t loaded yet. If they don\'t appear, check your connection and try again.')); return; } const fit = search(raw) || (zone ? p => +(p.zone === zone) : null); if (!fit) return;
  for (const [k, title] of GROUP) { const hit = meta.parts.map((p, i) => [p, i, fit(p)]).filter(x => x[0].layer === k && x[2]).sort((x, y) => y[2] - x[2]).slice(0, 60); if (!hit.length) continue; n += hit.length; box.append(el('h3', '', title));
    hit.forEach(([p, i]) => { const d = el('div'), t = el('p', '', p.name); if (p.proper) t.append(el('i', '', cap(p.proper))); d.append(t); const mk = (txt, inst) => { const x = el('button', '', txt); x.type = 'button'; x.setAttribute('aria-label', (txt === 'Mark' ? 'Mark ' : '') + p.name + (p.proper ? ', ' + p.proper : '') + (txt === 'Mark' ? '' : ', ' + txt.toLowerCase())); x.onclick = e => { if (!again(e)) byName(inst); }; rows.set(inst, x); d.append(x); }; if (p.pair && !p.one) { mk('Left', i * 2 + 1); mk('Right', i * 2); } else mk('Mark', i * 2); box.append(d); }); }
  marked(); if (plain(raw).length > 2) foundT = setTimeout(() => { const none = !n && !warn.length; if (none) box.append(el('p', 'none', NONE)); say([...warn, none ? NONE : n + ' found.'].join(' ')); }, 900); // not until the typing stops, or half a word brings it up
}
const held = inst => spots.filter(s => s.inst === inst || s.part.one && s.inst >> 1 === inst >> 1);
function marked() { for (const [inst, x] of rows) x.setAttribute('aria-pressed', pending.has(inst) || held(inst).length ? 'true' : 'false'); }
/* where to put a mark chosen by name, on the figure that's showing */
function spotFor(inst) {
  const part = meta.parts[inst >> 1], c = b && b.centre(inst); if (!c) return null; const m = inst & 1 ? -1 : 1; if (part.at) { const look = [-part.see[0] * m, part.see[1], part.see[2]], q = b.carry([part.at[0] * m, part.at[1], part.at[2]], look, inst, 0, b.shape()), g = b.near(inst, q.p); return g && { p: g.p, n: g.n, look }; }
  let p = c.p, n = c.n; const f = len(n) || 1; n = n.map(v => v / f); if (part.one) { p = [-.02, p[1], p[2]]; n = [0, 0, 1]; }
  const h = b.pierce(p.map((v, k) => v + n[k] * 16), n.map(v => -v), part.layer, 30).find(x => x.inst === inst), g = b.near(inst, h ? p.map((v, k) => v + n[k] * (16 - h.depth)) : p); return g && { p: g.p, n: g.n };
}
/* a deep part is hidden by what lies over it: lift those muscles away, so it can be seen */
function uncover(s) {
  if (s.layer !== 'muscles' || layer !== 'muscles') return; const n = s.look || s.n; for (let i = 0; i < 8; i++) { const c = new Map(); b.bundle(s.p, n, 1.6, 'muscles', -14, -.15).forEach(h => new Set(h.map(x => x[1])).forEach(id => { if (id !== s.inst) c.set(id, (c.get(id) || 0) + 1); })); const top = [...c].filter(x => x[1] > 3); if (!top.length) break; top.forEach(([id]) => away(id)); }
}
async function byName(inst) {
  const part = meta.parts[inst >> 1], old = held(inst); if (old.length) return old.forEach(drop); if (pending.delete(inst)) return marked();
  if (spots.length + pending.size >= MAX) { open = null; problem = ''; sync(); return say(FULL); } const me = {}; pending.set(inst, me); marked();
  if (!b) { pending.delete(inst); add(inst, [0, 0, 0], [0, 0, 1], { fresh: true, bare: true }); return; }
  calm(); const it = b, shown = part.layer === layer ? true : view(part.layer, chosen()[1]); try { await it.bring(part.layer, chosen()[1]); await shown; } catch (e) { /* the hint has said so */ }
  if (pending.get(inst) !== me) return; pending.delete(inst); const g = b.has(part.layer) && spotFor(inst); if (!g) { seeBody(); return marked(); } // the reason is shown on the body
  if (lifted.length) putBack(); const s = add(inst, g.p, g.n, { fresh: true, look: g.look }); if (s) { uncover(s); sync(); look(s); seeBody(); }
}
$('q').addEventListener('input', () => { zoned(''); results(); });
$('q').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (touchy.matches) e.target.blur(); }); // on a phone the search key puts the keyboard away

/* ---- the message. Plain quotes and dashes only: one curly quote makes a text message twice as many parts ---- */
const simple = t => t.replace(/[\u2018\u2019\u201a\u2032]/g, '\'').replace(/[\u201c\u201d\u201e\u2033]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/\u00a0/g, ' ');
const listed = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1], pick = n => listed([...document.querySelectorAll('input[name=' + n + ']:checked')].map(x => x.value)), text = n => simple($(n).value).replace(/\s+/g, ' ').trim();
/* what was answered, in the order it's most use to Emma */
const facts = () => [['How it started', pick('start')], ['How long', pick('long')], ['It feels', pick('feel')], ['Worst', pick('worst')], ['Sets it off or eases it', text('sets')], ['I\'d like to get back to', text('goal')], ['Also', text('also')]].filter(f => f[1]);
const big = s => s.layer === 'skin' && s.size !== 1 ? 'a ' + (s.size ? 'large' : 'small') + ' area' : ''; // the answer to 'How big is it?', when it isn't the middle one
const named = s => label(s) + (s.layer !== 'skin' && s.part.proper ? ' (' + s.part.proper.replace(/ \(([^)]*)\)/g, ', $1') + ')' : '') + [s.where, big(s)].filter(Boolean).map(x => ', ' + x).join(''), inside = s => below(s).map(p => clinic(p).replace(/ \(.*\)/, '')).join('; ');
function words(brief, skip = [], most = 999) {
  const L = ['Hi Emma, this is where it hurts:'], nm = text('name'), M = facts().filter(f => !skip.includes(f[0])).map(([k, v]) => [k, k === 'Also' && v.length > most ? v.slice(0, most).replace(/\S*$/, '').trimEnd() + '...' : v]);
  if (spots.length) { L.push(''); spots.forEach((s, i) => { L.push((i + 1) + '. ' + named(s) + ': ' + s.level + ' out of 10'); const u = brief ? '' : inside(s); if (u) L.push('   Under it: ' + u); }); } else L[0] = 'Hi Emma, I\'d like to book in.';
  if (M.length) L.push('', ...M.map(([k, v]) => k + ': ' + v + (/[.!?]$/.test(v) ? '' : '.'))); if (nm) L.push('', 'Thanks, ' + nm); return simple(L.join('\n'));
}
/* some computers cut an email link off at about 2,000 characters. So there, a long one leaves out what lies underneath, then the answers Emma needs least, and never the name or what else she should know. Phones take it all */
const PS = '\n\n(This was too long for one email. Please ask me for the rest.)'; let cutShort = false;
function mail() {
  const nm = text('name'), top = 'mailto:' + MAIL + '?subject=' + encodeURIComponent((spots.length ? 'Where it hurts' : 'Booking in') + (nm ? ': ' + nm : '')) + '&body=', go = t => top + encodeURIComponent(t.replace(/\n/g, '\r\n')), fits = u => u.length <= 1900, skip = []; cutShort = false;
  let u = go(words()); if (touchy.matches || fits(u) || fits(u = go(words(true)))) return u; cutShort = true;
  for (const k of ['Sets it off or eases it', 'I\'d like to get back to']) { skip.push(k); if (fits(u = go(words(true, skip) + PS))) return u; } for (let n = 380; n > 0 && !fits(u); n -= 20) u = go(words(true, skip, n) + PS); return u;
}
function message() {
  const t = words(), short = words(true); $('msg').textContent = t; $('wa').href = 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(t); $('sms').href = 'sms:+' + PHONE + '?&body=' + encodeURIComponent(short); $('mail').href = mail(); pdf = null; made++;
  const L = [cutShort && 'Your message is too long for one email, so some of it is left out there. WhatsApp sends it all, or copy the message and paste it into an email.', touchy.matches && short.length > 1000 && 'It\'s long for a text too, and some networks may charge for that. WhatsApp or email is better.'].filter(Boolean).join(' '); $('long').textContent = L; $('long').hidden = !L;
}
$('form').addEventListener('input', () => { message(); picture(); }); $('form').addEventListener('submit', e => e.preventDefault());

/* ---- the picture that goes with it ---- */
let picT = 0, picSeen = false, pdf = null, made = 0, sharing = false; const fresh = async () => { if (pdf) return pdf; const k = made, f = await report(); if (k === made) pdf = f; return f; }; // the report as things stand now: kept until something changes
const FONT = 'Montserrat, sans-serif', SIDES = [[0, 'Front'], [-Math.PI / 2, 'Right side'], [Math.PI, 'Back'], [Math.PI / 2, 'Left side']];
function picture() { clearTimeout(picT); if (picSeen) picT = setTimeout(() => { draw(); if (sharing) fresh().catch(() => 0); }, 350); }
function number(g, x, y, i, s, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = heat(s.level); g.fill(); g.lineWidth = r * .21; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '700 ' + r * 1.1 + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, x, y + r * .05); g.textBaseline = 'alphabetic'; }
/* the layer most of the marks are on, if it's there to draw */
function best() { const n = {}; let k = layer, m = 0; for (const s of spots) { n[s.layer] = (n[s.layer] || 0) + 1; if (n[s.layer] > m || n[s.layer] === m && s.layer === layer) { m = n[s.layer]; k = s.layer; } } return b.has(k) ? k : layer; }
/* the body from several sides, numbered. A mark shows on every side it faces, and always on the one it faces most. It's only coloured where it's numbered */
/* a side view leaves out marks on the other side, and any on the body that the arm hangs in front of there */
const hidden = (q, v) => Math.abs(v[0]) > .5 && (q.part.pair && (q.inst & 1 ? 1 : -1) * v[0] < 0 || !/^(shoulder|arm|elbow|hand)$/.test(q.part.zone) && b.pierce(q.p, v, 'skin', 60).some(h => /^(arm|elbow|hand)$/.test(b.parts[h.part].zone)));
function bodies(g, W, H, sides, dist, ty, r, least, ring) {
  const w = W / sides.length, kind = best(), pitch = .03, F = sides.map(([yaw]) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]), on = spots.map(q => { const f = F.map(v => q.bare || hidden(q, v) ? -9 : dot(q.n, v)), top = Math.max(...f); return f.map(v => !q.bare && (v >= least || v === top)); });
  sides.forEach(([yaw], k) => { const s = b.still(w, H, { yaw, pitch, dist, tx: 0, ty, tz: 0 }, kind, ring, patches(spots.filter((q, i) => on[i][k])), new Set(spots.filter((q, i) => on[i][k]).map(q => q.inst))), put = []; g.drawImage(s.img, k * w, 0);
    spots.forEach((q, i) => { if (!on[i][k]) return; const [x, y] = apart(put, ...s.at(q.p), r * 2.3); number(g, k * w + x, y, i, q, r); }); });
}
function draw() {
  if (!b) return; // nothing to draw with: keep the last picture
  const c = $('pic'), lines = Math.ceil(spots.length / 2), key = (lines ? lines * 54 + 14 : 0) + 44, H = 1000; c.height = H + key; const g = c.getContext('2d'), W = c.width, bg = g.createRadialGradient(W / 2, H * .42, 40, W / 2, H * .5, W * .72); bg.addColorStop(0, '#2b7f7e'); bg.addColorStop(.55, '#14464B'); bg.addColorStop(1, '#0f363b'); g.fillStyle = '#0f363b'; g.fillRect(0, 0, W, H + key); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const two = [SIDES[0], SIDES[2]]; bodies(g, W, H, two, 440, 84, 19, -.02, true); two.forEach(([, t], k) => { g.fillStyle = 'rgba(255,255,255,.92)'; g.font = '600 26px ' + FONT; g.textAlign = 'center'; g.fillText(t, (k + .5) * W / 2, 46); });
  spots.forEach((q, i) => { const x = 60 + (i % 2) * (W / 2 - 20), y = H + 30 + Math.floor(i / 2) * 54; number(g, x, y, i, q, 19); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '600 23px ' + FONT; g.fillStyle = '#fff'; const v = q.level + ' / 10', room = W / 2 - 205; const d = side(q) && ', ' + side(q); let t = q.part.name; while (g.measureText(t + d).width > room && t.length > 8) t = t.replace(/.(\u2026)?$/, '\u2026'); t += d; g.fillText(t, x + 36, y + 1); g.fillStyle = '#9fd6d2'; g.textAlign = 'right'; g.fillText(v, x + W / 2 - 95, y + 1); g.textBaseline = 'alphabetic'; });
  g.fillStyle = 'rgba(255,255,255,.78)'; g.font = '500 15px ' + FONT; g.textAlign = 'center'; g.fillText('Changed from Z-Anatomy (CC BY-SA 4.0) and BodyParts3D (CC BY 4.0). Shared under CC BY-SA 4.0. Credits: emmahazeldine.co.uk/body-map', W / 2, H + key - 20);
}
new IntersectionObserver(e => { picSeen = e[e.length - 1].isIntersecting; if (picSeen) picture(); }, { rootMargin: '300px' }).observe($('pic'));

/* ---- the report as a PDF, made here on the visitor's own device ---- */
const jpeg = (c, q = .9) => new Promise(r => c.toBlob(r, 'image/jpeg', q)), PLAIN = { '\u0142': 'l', '\u00f8': 'o', '\u0111': 'd', '\u00f0': 'd', '\u00df': 'ss', '\u00e6': 'ae', '\u0153': 'oe', '\u0131': 'i', '\u00fe': 'th', '\u0127': 'h' }, slug = s => plain(s.toLowerCase().replace(/[^\0-\x7f]/g, c => PLAIN[c] || c)).replace(/ /g, '-'); // letters that don't come apart into a plain one and an accent
async function report() {
  if (!window.BodyReport) await script('report.js');
  let bodyPic = null; if (b) { const c = el('canvas'), g = c.getContext('2d'); c.width = 2200; c.height = 1130; g.fillStyle = '#f1ece3'; g.fillRect(0, 0, c.width, c.height); bodies(g, c.width, c.height, SIDES, 446, 90, 25, .45, false); bodyPic = { jpeg: new Uint8Array(await (await jpeg(c, .88)).arrayBuffer()), w: c.width, h: c.height, sides: SIDES.map(s => s[1]) }; }
  const logo = document.querySelector('.nav__logo img'); let mark = null; if (logo && logo.naturalWidth) { const c = el('canvas'), g = c.getContext('2d'); c.width = logo.naturalWidth; c.height = logo.naturalHeight; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(logo, 0, 0); mark = { jpeg: new Uint8Array(await (await jpeg(c, .95)).arrayBuffer()), w: c.width, h: c.height }; }
  return window.BodyReport({ name: text('name'), when: new Date(), logo: mark, pic: bodyPic, facts: facts(), spots: spots.map((s, i) => ({ n: i + 1, title: label(s), more: cap([more(s), big(s)].filter(Boolean).join(', ')), under: inside(s), level: s.level, colour: heat(s.level).match(/\d+/g).map(Number) })), load: file });
}
const title = ext => ['body-map', slug(text('name')), new Date().toLocaleDateString('sv-SE')].filter(Boolean).join('-') + ext;
/* an iPhone app opened from the home screen can get stuck on a download, so there it goes through the share sheet, which has Save to Files */
async function hand(f, name) { if (navigator.standalone && navigator.canShare) { const s = new File([f], name, { type: f.type }); if (navigator.canShare({ files: [s] })) return navigator.share({ files: [s] }); } const a = el('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
const flash = (x, t, ms = 2400) => { const o = x.dataset.t || (x.dataset.t = x.textContent); x.textContent = t; clearTimeout(x._t); x._t = setTimeout(() => { x.textContent = o; }, ms); if (t !== o) say(t); };
$('copy').onclick = async e => { const x = e.currentTarget; try { await navigator.clipboard.writeText(words()); flash(x, 'Copied'); } catch (_) { const r = document.createRange(); r.selectNodeContents($('msg')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); flash(x, touchy.matches ? 'Hold the words to copy' : 'Press Ctrl and C', 5000); } };
$('pdf').onclick = async e => { if (again(e)) return; const x = e.currentTarget; flash(x, 'Making it', 30000); try { await hand(await fresh(), title('.pdf')); flash(x, 'Saved'); } catch (_) { flash(x, _ && _.name === 'AbortError' ? 'Not saved' : 'That didn\'t work. Try again.', 4000); } };
$('save').onclick = async e => { if (again(e)) return; const x = e.currentTarget; draw(); try { await hand(await jpeg($('pic')), title('.jpg')); flash(x, 'Saved'); } catch (_) { flash(x, _ && _.name === 'AbortError' ? 'Not saved' : 'That didn\'t work. Try again.', 4000); } };
try { sharing = touchy.matches && !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); } catch (_) { /* no sharing here */ } $('share').hidden = !sharing; $('share-help').hidden = !sharing; $('pic-help').hidden = sharing;
$('share').onclick = async e => { const x = e.currentTarget; try { const t = words(), f = await fresh(); await navigator.share({ files: [new File([f], title('.pdf'), { type: 'application/pdf' })], text: t }); } catch (_) { if (_ && _.name !== 'AbortError') flash(x, 'Try once more', 3000); } };
let sure = 0; $('clear').onclick = e => {
  if (e.detail > 1 || again(e)) return; const x = e.currentTarget; if (performance.now() > sure && (spots.length || facts().length || text('name'))) { sure = performance.now() + 4000; return flash(x, 'Tap again to clear it all', 4000); } sure = 0; clearTimeout(x._t); x.textContent = x.dataset.t || x.textContent;
  spots = []; open = null; pending.clear(); putBack(); problem = ''; $('form').reset(); $('add').open = false; $('q').value = ''; zoned(''); results(); sync(); if (b) { calm(); b.home(0); } say('Cleared.'); $('stage').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'center' });
};

/* ---- start: the outer figure first, the rest behind it. The same way in is used again if the device takes the 3D away ---- */
async function file(n) {
  let u8; if (window.BODY_FILES) { const s = atob(window.BODY_FILES[n]); u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i); }
  else { try { const r = await fetch(HERE + 'data/' + n + (n.includes('.') ? '' : '.bin.gz')); if (!r.ok) throw new Error(n + ' ' + r.status); u8 = new Uint8Array(await r.arrayBuffer()); } catch (e) { e.net = true; throw e; } }
  return u8[0] === 31 && u8[1] === 139 ? new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : u8.buffer;
}
/* a script the page couldn't load the first time */
const script = n => new Promise((ok, no) => { const x = el('script'); x.src = HERE + n; x.onload = ok; x.onerror = () => no(Object.assign(new Error(n), { net: true })); document.head.append(x); });
const ahead = {}, early = n => { ahead[n] = file(n); ahead[n].catch(() => 0); }, load = n => { const f = ahead[n]; delete ahead[n]; return f || file(n); };
let life = 0, waiting = false, waitT = 0; const drops = [];
async function raise() {
  const me = ++life; clearTimeout(waitT); waiting = false; let v = null;
  try { if (!meta) meta = window.BODY_META || JSON.parse(new TextDecoder().decode(await file('meta.json'))); if (me !== life) return; message(); if ($('q').value || zone) results(); if (!window.Body3D) await script('body3d.js'); v = await window.Body3D(cv, { meta, load, onFrame: place, first: who }); }
  catch (e) { if (me !== life) return; if (e && e.lost) return dropped(); if (!meta) return offline('The body didn\'t load. Check your connection and try again, or text, WhatsApp, or email me with the buttons further down.', true); return offline(e && e.net ? 'The body didn\'t load. Check your connection and try again, or choose the sore part by name below.' : 'Your browser can\'t show the 3D body. You can still choose the sore part by name below, and send me the message.', e && e.net); }
  if (me !== life) return v.stop(); const [l, w] = chosen(), first = !$('stage').classList.contains('is-ready'), t0 = performance.now(); b = window.bodyMap = v; online(); $('stage').classList.add('is-ready'); layer = 'skin'; for (const s of spots) if (!s.bare) s.loose = true; settle();
  setTimeout(() => { $('poster').hidden = !!b; }, reduced.matches ? 0 : 750); if (l !== 'skin' || w !== who) view(l, w); if (first && !touched) { setTimeout(() => { if (!touched && b) { b.setAuto(true); spinner(); } }, 750); setTimeout(() => { if (!asked && b && b.auto()) { b.setAuto(false); spinner(); } }, 45000); } spinner();
  const thrifty = navigator.connection && navigator.connection.saveData; if (thrifty) return; await rest(); // someone saving data only fetches a layer when they open it
  if (first && !touched && !reduced.matches) setTimeout(() => { if (!touched && b && layer === 'skin' && !spots.length) view('muscles', who); }, Math.max(200, 2300 - (performance.now() - t0)));
}
/* the inner layers, one after another, once the outer figure is up */
async function rest() { const it = b; for (const n of ['muscles', 'bones', 'ligs']) { if (!it || b !== it) return; if (it.has(n)) continue; await it.bring(n).catch(() => 0); if (b !== it) return; if (it.has(n)) { for (const s of spots) if (s.loose || s.bare) reset(s); else study(s); sync(); } } }
addEventListener('online', () => { if (b) rest(); });
/* a phone can take the 3D away while another app is open, such as WhatsApp. It comes back by itself with every mark still in place */
function dropped() {
  life++; if (b) b.stop(); b = window.bodyMap = null; touched = true; lifted = []; coming = ''; const kept = [...pending.keys()]; pending.clear(); kept.forEach(i => add(i, [0, 0, 0], [0, 0, 1], { fresh: true, bare: true })); clearTimeout(waitT); const t = performance.now(); drops.push(t); while (drops[0] < t - 60000) drops.shift(); sync(); $('stage').classList.add('is-busy');
  if (drops.length > 5) return offline(STOPPED, true); waiting = true; patience();
}
const STOPPED = 'The 3D view stopped. Try again, or choose the sore part by name below.', patience = () => { clearTimeout(waitT); if (waiting && document.visibilityState === 'visible') waitT = setTimeout(() => offline(STOPPED, true), 6000); };
document.addEventListener('visibilitychange', patience);
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); dropped(); }); cv.addEventListener('webglcontextrestored', () => { if (drops.length <= 5) raise(); });
/* without the 3D everything still works by name */
function offline(t, again) {
  clearTimeout(waitT); const S = $('stage'), w = $('wait'); S.classList.remove('is-busy'); S.classList.add('no-3d'); w.hidden = false; w.classList.add('is-off'); w.textContent = ''; w.append(el('span', '', t)); if (again) { const x = el('button', '', 'Try again'); x.type = 'button'; x.onclick = () => { drops.length = 0; w.classList.remove('is-off'); w.textContent = ''; w.append(el('span', '', 'Getting the body ready')); raise(); }; w.append(x); }
  $('poster').hidden = false; $('pins').textContent = ''; $('find').open = true; cv.hidden = true; $('hint').textContent = ''; for (const n of ['pic', 'save']) $(n).hidden = true; $('list').after($('card')); if (meta) { $('lead').textContent = 'Choose the sore part by name, and send it to me before we meet.'; $('empty').textContent = 'Nothing marked yet. Find the part by name below.'; } say(t);
}
const LEAD = $('lead').textContent, EMPTY = $('empty').textContent;
function online() { const S = $('stage'); $('lead').textContent = LEAD; $('empty').textContent = EMPTY; S.classList.remove('is-busy', 'no-3d'); $('wait').hidden = true; cv.hidden = false; for (const n of ['pic', 'save']) $(n).hidden = false; if ($('card').parentNode !== S) S.append($('card')); }
early('skinw'); zones(); list(); message(); raise(); window.bodyMapStarted = true; // start.js looks for this
})();
