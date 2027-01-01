// Only create known HTML elements. Project markup stays in a detached XML document.
const css = `
.br-preview {
  display:flex; flex-direction:column; width:100%; height:100%; min-height:240px;
  font:12px/1.35 system-ui,sans-serif; color:inherit; overflow:hidden;
}
.br-preview .bp-stage {
  container-type:size; position:relative; flex:1; min-height:0; overflow:hidden;
}
.br-preview .bp-phone {
  position:absolute; left:50%; top:50%; padding:7px; border-radius:32px;
  background:#15171e; box-shadow:0 0 0 1px #626779,0 6px 16px #0004;
  transform:translate(-50%,-50%) scale(min(1,
    calc((100cqw - 20px) / (var(--w) + 14px)),
    calc((100cqh - 24px) / (var(--h) + 62px))));
}
.br-preview .bp-display {
  width:var(--w); color:#191b23; background:white; border-radius:25px;
  overflow:hidden; text-align:left; font:14px/1.25 Roboto,Arial,sans-serif;
}
.br-preview .bp-status, .br-preview .bp-nav {
  height:24px; display:flex; align-items:center; justify-content:center;
}
.br-preview .bp-status {
  justify-content:space-between; padding:0 20px; position:relative; font:bold 12px Arial;
}
.br-preview .bp-status::before {
  content:""; position:absolute; left:50%; transform:translateX(-50%);
  width:10px; height:10px; border-radius:50%; background:#15171e;
}
.br-preview .bp-nav::after {
  content:""; width:100px; height:4px; border-radius:4px; background:currentColor;
}
.br-preview .bp-screen { height:var(--h); overflow:hidden; position:relative }
.br-preview .bp-view {
  box-sizing:border-box; position:relative; display:flex; flex:none; min-width:0;
  min-height:0; overflow:hidden; white-space:pre-wrap; overflow-wrap:anywhere;
  font:14px/1.25 Roboto,Arial,sans-serif; color:#202124; text-align:start;
}
.br-preview .bp-frame {
  display:grid; grid-template-columns:minmax(0,1fr); grid-template-rows:minmax(0,1fr);
}
.br-preview .bp-frame > .bp-view { grid-area:1/1 }
.br-preview .bp-button {
  min-width:64px; min-height:40px; padding:0 16px; justify-content:center;
  align-items:center; text-align:center; font-weight:500; text-transform:uppercase;
  border-radius:20px; color:white; background:#6750a4;
}
.br-preview .bp-input {
  align-items:center; min-height:48px; min-width:96px; background:#f1eef6;
  padding:8px 12px; border-bottom:1px solid #79747e; border-radius:4px 4px 0 0;
  font-size:16px;
}
.br-preview .bp-choice { align-items:center; gap:12px; min-height:44px }
.br-preview .bp-mark {
  display:grid; place-items:center; flex:none; box-sizing:border-box;
  width:18px; height:18px; border:2px solid #66636c; border-radius:3px;
  color:white; font:700 13px/1 Arial;
}
.br-preview .bp-radio { border-radius:50% }
.br-preview .bp-on { border-color:var(--accent); background:var(--accent) }
.br-preview .bp-radio.bp-on { box-shadow:inset 0 0 0 2px white }
.br-preview .bp-switch {
  width:44px; height:26px; border-radius:13px; padding:2px;
  justify-content:start; margin-left:auto; background:#e7e3ed;
}
.br-preview .bp-switch::after {
  content:""; width:16px; height:16px; background:#79747e; border-radius:50%;
}
.br-preview .bp-switch.bp-on { background:var(--accent); justify-content:end }
.br-preview .bp-switch.bp-on::after { width:18px; height:18px; background:white }
.br-preview .bp-bar {
  position:relative; height:5px; width:100%; border-radius:3px;
  background:linear-gradient(to right,var(--accent) var(--progress),#e4dff0 var(--progress));
}
.br-preview .bp-seek::after {
  content:""; position:absolute; top:50%; left:clamp(8px,var(--progress),100% - 8px);
  transform:translate(-50%,-50%); width:16px; height:16px; border-radius:50%;
  background:var(--accent);
}
.br-preview .bp-spinner {
  width:30px; height:30px; border:3px solid var(--accent);
  border-right-color:transparent; border-radius:50%;
}
.br-preview .bp-image {
  align-items:center; justify-content:center; gap:5px; flex-direction:column;
  background:#eae7f2; color:#706688; min-width:40px; min-height:40px; font-size:11px;
}
.br-preview .bp-photo {
  width:22px; height:17px; border:2px solid currentColor; border-radius:3px;
  background:radial-gradient(circle at 72% 28%,currentColor 2px,transparent 2px),
    linear-gradient(135deg,transparent 54%,currentColor 55%) left bottom / 55% 65% no-repeat,
    linear-gradient(45deg,currentColor 48%,transparent 49%) right bottom / 48% 65% no-repeat;
}
.br-preview .bp-card { background:white; border-radius:12px; box-shadow:0 2px 6px #0003 }
.br-preview .bp-item {
  min-height:48px; display:flex; align-items:center; padding:0 16px;
  border-bottom:1px solid #85809233; color:#656170;
}
.br-preview .bp-unknown {
  background:#8796ac1c; border:1px dashed #8796ac; padding:6px; color:#697589;
}
.br-preview .bp-composition { width:100%; height:100%; color:#1c1b1f }
.br-preview .bp-compose {
  max-width:100%; width:fit-content; height:fit-content; color:inherit; text-transform:none;
}
.br-preview .bp-compose.bp-button { color:white }
.br-preview .bp-caption {
  display:flex; align-items:center; justify-content:center; gap:6px;
  font-size:11px; padding:4px 6px; opacity:.88;
}
.br-preview .bp-caption select {
  color:var(--ink, CanvasText); background:var(--surface, Canvas); font:inherit; max-width:55%;
  min-width:0; border:1px solid var(--border,#9996); border-radius:5px; padding:2px 4px;
}
.br-preview .bp-tools {
  display:flex; justify-content:center; align-items:center; gap:6px; padding:4px 6px 8px;
}
.br-preview .bp-tools > * {
  box-sizing:border-box; font:inherit; cursor:pointer; color:var(--ink, CanvasText); border-radius:6px;
  background:var(--surface, Canvas); border:1px solid var(--border,#9996);
  height:26px; padding:2px 7px; min-width:0;
}
.br-preview .bp-tools > :hover { border-color:currentColor }
.br-preview .bp-note {
  margin:6px 10px; font-size:12px; opacity:.85; overflow-wrap:anywhere;
  overflow:auto; max-height:4em;
}
`;

function element(name, className, text) {
  const node = document.createElement(name);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function parse(xml) {
  if (typeof xml !== 'string' || !xml.trim()) throw Error('Open a layout XML file to preview it.');
  if (xml.length > 256 * 1024) throw Error('Layout is too large to preview.');
  if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml)) {
    throw Error('Document types, entities and stylesheets are disabled in preview.');
  }
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const error = doc.querySelector('parsererror');
  if (error) throw Error('Invalid XML · ' + error.textContent.slice(0, 200));
  return doc.documentElement;
}

const clamp = (n, max = 1) => Math.min(max, Math.max(0, Number(n) || 0));
const dim = value => {
  const match = /^(-?(?:\d+(?:\.\d*)?|\.\d+))(?:dp|dip|sp|px)?$/.exec(value);
  return match ? Math.max(-4096, Math.min(4096, Number(match[1]))) : 0;
};
const px = n => n + 'px';
const system = {
  '@android:color/transparent': '#00000000', '@android:color/white': '#fff',
  '@android:color/black': '#000', '@android:string/ok': 'OK', '@android:string/cancel': 'Cancel',
};

function color(value) {
  if (!/^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i.test(value)) return '';
  // Android puts alpha first, CSS puts it last.
  if (value.length === 9) return '#' + value.slice(3) + value.slice(1, 3);
  if (value.length === 5) return '#' + value.slice(2) + value[1];
  return value;
}

function resolve(value, context) {
  // A single oversized string or alias must not multiply across hundreds of views.
  for (let i = 0; i < 12 && /^[@?]/.test(value); i++) {
    if (/^@(?:\+?id|style|layout)\//.test(value)) break;
    if (value === '@null') return '#00000000';
    const next = context.resources[value] ?? system[value] ??
      (value.startsWith('?') ? context.theme?.[value.replace(/^\?(?:android:)?(?:attr\/)?/, '')] : null);
    if (next == null) {
      context.notes.add(/^@=?\{/.test(value) ? 'Data binding expressions need tools samples' : 'Unresolved ' + value.slice(0, 64));
      break;
    }
    if (typeof next === 'object' || (value.startsWith('@drawable/') && String(next).trimStart().startsWith('<'))) break;
    value = String(next);
    if (value.length > 8192) {
      context.notes.add('Long resource truncated');
      value = value.slice(0, 8192);
      break;
    }
    if (i === 11 && /^[@?]/.test(value)) context.notes.add('Resource alias cycle or chain too long');
  }
  return value;
}

function readStyle(name, context, seen = new Set()) {
  const attrs = Object.create(null);
  if (!name) return attrs;
  const key = name.startsWith('@') ? name : '@style/' + name;
  const style = context.resources[key];
  if (!style || typeof style !== 'object' || seen.has(key) || seen.size >= 12) {
    context.notes.add('Unavailable style ' + key.slice(0, 64));
    return attrs;
  }
  seen.add(key);
  const parent = style.parent ?? (key.includes('.') ? key.slice(0, key.lastIndexOf('.')) : '');
  Object.assign(attrs, readStyle(String(parent), context, seen));
  for (const [attr, value] of Object.entries(style.items ?? style)) {
    if (attr !== 'parent') attrs[attr.split(':').pop()] = resolve(String(value), context);
  }
  return attrs;
}

function attributes(xml, context) {
  const style = xml.getAttribute('style');
  const attrs = readStyle(style?.startsWith('?android:attr/progressBarStyle') ? null : style, context);
  const tools = Object.create(null);
  for (const attr of xml.attributes) {
    if (attr.prefix === 'xmlns' || attr.name === 'xmlns') continue;
    if (attr.localName === 'style') {
      attrs.style = attr.value;
      continue;
    }
    const target = attr.prefix === 'tools' ? tools : attrs;
    target[attr.localName] = attr.value;
  }
  Object.assign(attrs, tools);
  for (const key of Object.keys(attrs)) attrs[key] = resolve(attrs[key], context);
  return Object.assign(readStyle(attrs.textAppearance, context), attrs);
}

// Expand local layout references while iterating the actual parent's children.
// A merge contributes its children directly, so its IDs and weights still work.
function* children(xml, context, depth) {
  for (const child of xml.children) {
    if (child.localName !== 'include') {
      yield build(child, context, depth);
      continue;
    }
    if (++context.includes > 500) throw Error('Too many includes to preview.');
    const attrs = attributes(child, context);
    const key = attrs.layout || '';
    const source = context.resources[key];
    const stack = context.stack;
    let layout = context.layouts.get(key);
    if (!key.startsWith('@layout/') || typeof source !== 'string') {
      context.notes.add('Missing layout ' + key.slice(0, 64));
    } else if (stack.has(key) || stack.size >= 12) {
      context.notes.add('Recursive layout ' + key.slice(0, 64));
    } else {
      if (!layout && (context.layoutBytes += source.length) <= 262144) {
        try {
          layout = layoutRoot(source);
          context.layouts.set(key, layout);
        } catch (error) { context.notes.add(key.slice(0, 64) + ' · ' + error.message); }
      }
      if (layout) {
        stack.add(key);
        if (layout.localName === 'merge') yield* children(layout, context, depth);
        else yield build(layout, context, depth, attrs);
        stack.delete(key);
        continue;
      }
    }
    yield build(child, context, depth);
  }
}

// Decode color and geometry only. Never assign a project URL or raw CSS.
function drawable(key, context) {
  if (context.shapes.has(key)) return context.shapes.get(key);
  const source = context.resources[key];
  const shape = {};
  context.shapes.set(key, shape);
  if (source && typeof source === 'object') {
    shape.color = resolve(String(source.color ?? source.solid ?? ''), context);
    shape.radius = resolve(String(source.radius ?? ''), context);
  } else if (typeof source === 'string') {
    context.drawableBytes += source.length;
    if (context.drawableBytes > 256 * 1024) throw Error('Drawable resources are too large to preview.');
    try {
      const xml = parse(source);
      if (xml.localName !== 'shape') throw Error();
      shape.oval = attributes(xml, context).shape === 'oval';
      for (const child of xml.children) {
        const a = attributes(child, context);
        if (child.localName === 'solid') shape.color = a.color;
        if (child.localName === 'corners') shape.radius = a.radius;
        if (child.localName === 'stroke') shape.stroke = a;
        if (child.localName === 'gradient') shape.gradient = a;
      }
    } catch {
      context.notes.add('Unsupported drawable ' + key.slice(0, 64));
    }
  }
  return shape;
}

function background(s, value, tint, context) {
  const shape = value?.startsWith('@drawable/') ? drawable(value, context) : {};
  const fill = color(tint) || color(shape.color) || color(value);
  if (fill) s.backgroundColor = fill;
  if (shape.oval) s.borderRadius = '50%';
  else if (shape.radius) s.borderRadius = px(dim(shape.radius));
  const stroke = shape.stroke;
  if (color(stroke?.color)) s.border = px(dim(stroke.width)) + ' solid ' + color(stroke.color);
  const g = shape.gradient;
  if (!color(tint) && color(g?.startColor) && color(g.endColor)) {
    s.backgroundImage = `linear-gradient(${90 - dim(g.angle)}deg, ${color(g.startColor)}, ${color(g.endColor)})`;
  }
}

function edges(attrs, key) {
  const side = (name, axis, alias) =>
    dim(attrs[key + name] ?? (alias && attrs[key + alias]) ?? attrs[key + axis] ?? attrs[key]);
  return [
    side('Top', 'Vertical'), side('End', 'Horizontal', 'Right'),
    side('Bottom', 'Vertical'), side('Start', 'Horizontal', 'Left')
  ];
}

function alignment(gravity = '', vertical) {
  const tokens = gravity.split('|');
  if (tokens.includes('center') || tokens.includes(vertical ? 'center_vertical' : 'center_horizontal')) return 'center';
  if (vertical ? tokens.includes('bottom') : tokens.includes('right') || tokens.includes('end')) return 'end';
  if (vertical ? tokens.includes('top') : tokens.includes('left') || tokens.includes('start')) return 'start';
}

function size(value, margin) {
  if (value === 'match_parent' || value === 'fill_parent') return `calc(100% - ${margin}px)`;
  if (!value || value === 'wrap_content') return 'fit-content';
  return px(dim(value));
}

// Resolve one axis at a time, independent of XML declaration order. Read all
// sizes before writing positions. Width comes first so wrapped text reflows.
function positionAxis(group, vertical, context) {
  const {view, children, ids, padding, constraint} = group;
  const [first, last] = vertical ? [0, 2] : [3, 1];
  const axis = vertical ? 'Vertical' : 'Horizontal';
  const sizeKey = vertical ? 'height' : 'width';
  const position = vertical ? 'top' : 'left';
  const extent = vertical ? view.clientHeight : view.clientWidth;
  const start = padding[first], end = extent - padding[last];
  const sides = vertical ? [['Top'], ['Bottom']] : [['Start', 'Left'], ['End', 'Right']];
  const beside = vertical ? [['below'], ['above']] : [['toEndOf', 'toRightOf'], ['toStartOf', 'toLeftOf']];
  const results = new Map();
  const visiting = new Set();

  function target(ref, edge) {
    if (ref === 'parent') return edge ? end : start;
    const sibling = ids.get(ref.replace(/^@\+?id\//, ''));
    if (!sibling || visiting.has(sibling)) {
      context.notes.add(sibling ? 'Cyclic constraints approximated' : 'Missing target ' + ref.slice(0, 64));
      return;
    }
    return solve(sibling)[edge];
  }

  function anchor(a, edge) {
    if (!constraint) {
      if (a.layout_centerInParent === 'true' || a['layout_center' + axis] === 'true') {
        return target('parent', edge);
      }
      for (const name of sides[edge]) {
        if (a['layout_alignParent' + name] === 'true') return target('parent', edge);
        const align = a['layout_align' + name];
        if (align) return target(align, edge);
      }
      for (const name of beside[edge]) {
        if (a['layout_' + name]) return target(a['layout_' + name], 1 - edge);
      }
      return;
    }
    for (const from of sides[edge]) {
      for (const to of [0, 1]) {
        for (const name of sides[to]) {
          const ref = a[`layout_constraint${from}_to${name}Of`];
          if (ref) return target(ref, to);
        }
      }
    }
  }

  function solve(child) {
    if (results.has(child)) return results.get(child);
    visiting.add(child);
    const {view: node, a, m} = child;
    const value = a['layout_' + sizeKey];
    let length = vertical ? node.offsetHeight : node.offsetWidth;
    let low = anchor(a, 0), high = anchor(a, 1);
    const min = (low ?? start) + m[first], max = (high ?? end) - m[last];
    const match = constraint && /^0(?:dp|dip|px)?$/.test(value);
    const percent = a['layout_constraint' + (vertical ? 'Height' : 'Width') + '_percent'];
    const ratio = /^(?:[WH],)?(\d+(?:\.\d+)?)(?::(\d+(?:\.\d+)?))?$/.exec(a.layout_constraintDimensionRatio);
    const factor = ratio && Number(ratio[1]) / Number(ratio[2] ?? 1);
    if (match && percent != null) length = (end - start) * clamp(percent);
    else if (match && factor > 0 && Number.isFinite(factor) && (vertical || dim(a.layout_height) > 0)) {
      length = clamp(vertical ? node.offsetWidth / factor : node.offsetHeight * factor, 4096);
    } else if ((match && low != null && high != null) || value === 'match_parent' || value === 'fill_parent') length = Math.max(0, max - min);
    else if (match && node.dataset.view !== 'Guideline') context.notes.add('Incomplete match constraint');
    if (a.visibility === 'gone') length = 0;
    const bias = clamp(a['layout_constraint' + axis + '_bias'] ?? 0.5);
    let offset = min;
    if (high != null) offset = low == null ? max - length : min + (max - min - length) * bias;
    if (node.dataset.view === 'Guideline') {
      length = 0;
      if ((a.orientation === 'vertical') !== vertical) {
        offset = a.layout_constraintGuide_end != null ? end - dim(a.layout_constraintGuide_end)
          : start + (dim(a.layout_constraintGuide_begin) || (end - start) * clamp(a.layout_constraintGuide_percent));
      }
    }
    visiting.delete(child);
    const bounds = [offset, offset + length];
    results.set(child, bounds);
    return bounds;
  }

  for (const child of children) solve(child);
  return () => {
    let wrap = start;
    for (const [{view: node, m, a}, [lo, hi]] of results) {
      node.style[position] = px(lo);
      node.style[sizeKey] = px(hi - lo);
      if (a.visibility !== 'gone') wrap = Math.max(wrap, hi + m[last]);
    }
    if (group.a['layout_' + sizeKey] === 'wrap_content') view.style[sizeKey] = px(wrap + padding[last]);
  };
}

function anchoredGroup(xml, view, a, context, depth) {
  const group = {
    view, a, padding: edges(a, 'padding'), constraint: view.dataset.view === 'ConstraintLayout',
    children: [], ids: new Map()
  };
  (context.groups[depth] ??= []).push(group);
  if (view.style.width === 'fit-content') view.style.width = '100%';
  for (const entry of children(xml, context, depth + 1)) {
    entry.view.style.position = 'absolute';
    entry.view.style.margin = '0';
    group.children.push(entry);
    if (entry.view.dataset.id) group.ids.set(entry.view.dataset.id, entry);
    view.append(entry.view);
  }
}

function widget(view, type, a, context) {
  const s = view.style;
  const checked = a.checked === 'true';
  const label = a.text || a.hint || a.title || '';
  const accent = color(a.buttonTint || a.progressTint || a.thumbTint || a.tint) || '#6750a4';
  s.setProperty('--accent', accent);
  switch (type) {
    case 'View':
    case 'Space':
    case 'Guideline':
      return;
    case 'Button':
    case 'ToggleButton':
      view.classList.add('bp-button');
      view.textContent = label || (checked ? a.textOn : a.textOff) || '';
      break;
    case 'EditText':
    case 'AutoCompleteTextView':
    case 'Spinner':
      view.classList.add('bp-input');
      view.textContent = label;
      if (!a.text) s.color = color(a.textColorHint) || '#716d79';
      if (type === 'Spinner') {
        s.justifyContent = 'space-between';
        view.append(element('span', '', '▾'));
      }
      break;
    case 'TextView':
      view.textContent = label;
      break;
    case 'Toolbar':
      s.alignItems = 'center';
      s.fontSize = '22px';
      s.minHeight = '56px';
      s.paddingInlineStart = a.padding ? '' : '16px';
      view.textContent = label;
      break;
    case 'CheckBox':
    case 'RadioButton':
    case 'Switch':
    case 'SwitchCompat': {
      const toggle = type.startsWith('Switch');
      const mark = element('span', 'bp-mark');
      view.classList.add('bp-choice');
      if (checked) mark.classList.add('bp-on');
      if (toggle) {
        mark.classList.add('bp-switch');
        view.append(label, mark);
      } else {
        if (type === 'RadioButton') mark.classList.add('bp-radio');
        else if (checked) mark.textContent = '✓';
        view.append(mark, label);
      }
      break;
    }
    case 'ProgressBar':
    case 'SeekBar': {
      s.alignItems = s.justifyContent = 'center';
      if (type === 'ProgressBar' && !a.style?.toLowerCase().includes('horizontal') &&
          (a.progress == null || a.indeterminate === 'true')) {
        view.append(element('div', 'bp-spinner'));
      } else {
        const progress = clamp(Number(a.progress ?? 40) / (Number(a.max) || 100));
        s.setProperty('--progress', progress * 100 + '%');
        s.minWidth = '48px';
        s.minHeight = type === 'SeekBar' ? '24px' : '5px';
        view.append(element('div', type === 'SeekBar' ? 'bp-bar bp-seek' : 'bp-bar'));
      }
      return;
    }
    case 'ImageView':
    case 'ImageButton':
    case 'FloatingActionButton': {
      const src = a.srcCompat || a.src;
      view.classList.add('bp-image');
      if (type === 'FloatingActionButton') {
        s.borderRadius = '16px';
        s.fontSize = '24px';
        if (!a.background && !a.backgroundTint) s.backgroundColor = '#eaddff';
        view.textContent = '+';
      } else if (src && (color(src) || context.resources[src] != null)) {
        background(s, src, a.tint, context);
      } else {
        view.append(element('div', 'bp-photo'));
        if (a.contentDescription) view.append(element('span', '', a.contentDescription));
      }
      return;
    }
    case 'RecyclerView':
    case 'ListView':
      s.flexDirection = 'column';
      s.overflowY = 'auto';
      for (let i = 1; i <= clamp(a.itemCount ?? 3, 12); i++) {
        view.append(element('div', 'bp-item', 'Item ' + i));
      }
      context.notes.add(type + ' uses sample rows');
      return;
    default:
      view.classList.add('bp-unknown');
      view.textContent = type;
      context.notes.add('Unsupported view · ' + type);
      return;
  }
  if (a.textSize) s.fontSize = px(clamp(dim(a.textSize), 256));
  if (color(a.textColor ?? a.titleTextColor) && (a.text || !a.hint)) s.color = color(a.textColor ?? a.titleTextColor);
  if (a.textStyle?.includes('bold')) s.fontWeight = 'bold';
  if (a.textStyle?.includes('italic')) s.fontStyle = 'italic';
  if (a.textAllCaps) s.textTransform = a.textAllCaps === 'true' ? 'uppercase' : 'none';
  if (a.singleLine === 'true' || a.maxLines === '1') s.whiteSpace = 'nowrap';
  if (a.fontFamily === 'monospace' || a.fontFamily === 'serif') s.fontFamily = a.fontFamily;
  const horizontal = alignment(a.textAlignment, false) || alignment(a.gravity, false);
  if (horizontal) s.textAlign = s.justifyContent = horizontal;
  const vertical = alignment(a.gravity, true);
  if (vertical) s.alignItems = vertical;
}

function build(xml, context, depth = 0, include) {
  if (++context.count > 500 || depth > 40) throw Error('Too many views or levels to preview.');
  const type = xml.localName.split('.').pop().replace(/^(AppCompat|Material)(?=[A-Z])/, '');
  const inherited = context.theme;
  for (const attr of xml.attributes) {
    if (attr.localName === 'theme') context.theme = Object.assign(Object.create(null), inherited, readStyle(attr.value, context));
  }
  const a = attributes(xml, context);
  if (include) {
    for (const key of Object.keys(include)) {
      if (key === 'id' || key === 'visibility' ||
          (include.layout_width && include.layout_height && key.startsWith('layout_'))) a[key] = include[key];
    }
  }
  const view = element('div', 'bp-view');
  const s = view.style;
  const m = edges(a, 'layout_margin');
  view.dataset.view = type;
  if (a.id) view.dataset.id = a.id.replace(/^@\+?id\//, '');
  s.margin = m.map(px).join(' ');
  s.width = size(a.layout_width, m[1] + m[3]);
  s.height = size(a.layout_height, m[0] + m[2]);
  if (Object.keys(a).some(k => k.startsWith('padding'))) s.padding = edges(a, 'padding').map(px).join(' ');
  if (a.visibility === 'gone') s.display = 'none';
  if (a.visibility === 'invisible') s.visibility = 'hidden';
  if (a.alpha != null || a.enabled === 'false') s.opacity = clamp(a.alpha ?? 1) * (a.enabled === 'false' ? 0.4 : 1);
  background(s, a.background, a.backgroundTint, context);
  for (const attr of ['minWidth', 'minHeight', 'maxWidth', 'maxHeight']) {
    if (a[attr]) s[attr] = px(dim(a[attr]));
  }
  if (a.elevation) {
    const z = clamp(dim(a.elevation), 24);
    s.boxShadow = `0 ${z / 2}px ${z * 1.5}px #0003`;
  }

  const scroll = ['ScrollView', 'HorizontalScrollView', 'NestedScrollView'].includes(type);
  const linear = type === 'LinearLayout' || type === 'RadioGroup' || scroll;
  const frame = ['FrameLayout', 'merge', 'CardView'].includes(type);
  if (type === 'merge') s.width = s.height = '100%';
  if (type === 'CardView') {
    view.classList.add('bp-card');
    if (a.cardCornerRadius) s.borderRadius = px(dim(a.cardCornerRadius));
    if (color(a.cardBackgroundColor)) s.backgroundColor = color(a.cardBackgroundColor);
  }
  if (scroll) s[type === 'HorizontalScrollView' ? 'overflowX' : 'overflowY'] = 'auto';
  if (type === 'RelativeLayout' || type === 'ConstraintLayout') {
    anchoredGroup(xml, view, a, context, depth);
  } else if (linear || frame) {
    const vertical = a.orientation === 'vertical' || (scroll && type !== 'HorizontalScrollView') ||
      (type === 'RadioGroup' && !a.orientation);
    if (frame) view.classList.add('bp-frame');
    else {
      s.flexDirection = vertical ? 'column' : 'row';
      s.justifyContent = alignment(a.gravity, !vertical) || 'start';
      s.alignItems = alignment(a.gravity, vertical) || 'start';
    }
    for (const {view: node, a: attrs} of children(xml, context, depth + 1)) {
      if (frame) {
        node.style.justifySelf = alignment(attrs.layout_gravity, false) || 'start';
        node.style.alignSelf = alignment(attrs.layout_gravity, true) || 'start';
      } else {
        node.style.flexGrow = clamp(attrs.layout_weight, 1000);
        node.style.alignSelf = alignment(attrs.layout_gravity, vertical) || 'auto';
      }
      view.append(node);
    }
  } else {
    widget(view, type, a, context);
  }
  context.theme = inherited;
  return {view, a, m};
}

const devices = [[320, 568], [360, 720], [412, 892], [600, 960]];
const settings = new WeakMap();

function phoneControls(state, update) {
  const tools = element('div', 'bp-tools');
  const sizes = element('select', 'bp-size');
  sizes.setAttribute('aria-label', 'Preview dimensions in dp');
  for (const [width, height] of devices) {
    const label = state.landscape ? [height, width] : [width, height];
    sizes.append(element('option', '', label.join(' × ') + ' dp'));
  }
  sizes.selectedIndex = state.index;
  sizes.onchange = () => {
    state.index = sizes.selectedIndex;
    update('.bp-size');
  };
  const rotate = element('button', 'bp-rotate', 'Rotate');
  rotate.type = 'button';
  rotate.title = 'Rotate preview';
  rotate.onclick = () => {
    state.landscape = !state.landscape;
    update('.bp-rotate');
  };
  tools.append(sizes, rotate);
  return tools;
}

function layoutRoot(xml) {
  let layout = parse(xml);
  if (layout.localName === 'layout') layout = [...layout.children].find(node => node.localName !== 'data');
  if (!layout) throw Error('Add a root view to the layout.');
  if (['resources', 'manifest', 'shape', 'selector', 'vector', 'menu'].includes(layout.localName)) {
    throw Error('Open a layout XML file from res/layout to preview it.');
  }
  return layout;
}

// The native worker supplies a bounded tree of static calls. Treat all values,
// including Kotlin literals and resource values, as untrusted display data.
const palette = new Map(Object.entries({
  'Color.Black':'#000000', 'Color.White':'#ffffff', 'Color.Red':'#ff0000',
  'Color.Green':'#00ff00', 'Color.Blue':'#0000ff', 'Color.Yellow':'#ffff00',
  'Color.Magenta':'#ff00ff', 'Color.Cyan':'#00ffff', 'Color.Transparent':'#00000000',
  'Color.Gray':'#888888', 'Color.DarkGray':'#444444', 'Color.LightGray':'#cccccc',
  'colorScheme.primary':'#6750a4', 'colorScheme.onPrimary':'#ffffff',
  'colorScheme.surface':'#fffbfe', 'colorScheme.onSurface':'#1c1b1f',
  'colorScheme.background':'#fffbfe', 'colorScheme.primaryContainer':'#eaddff',
  'colorScheme.onBackground':'#1c1b1f', 'colorScheme.secondary':'#625b71',
}));
const typeScale = new Map(Object.entries({
  displayLarge:57, displayMedium:45, displaySmall:36, headlineLarge:32,
  headlineMedium:28, headlineSmall:24, titleLarge:22, titleMedium:16,
  titleSmall:14, bodyLarge:16, bodyMedium:14, bodySmall:12, labelLarge:14,
  labelMedium:12, labelSmall:11,
}));

function composeColor(value, context) {
  if (!value) return '';
  const result = color(palette.get(value) ?? resolve(value, context));
  if (!result) context.notes.add('Unresolved Compose color');
  return result;
}

function composeAlignment(value, vertical) {
  if (!value) return '';
  const name = value.split('.').pop();
  if (vertical) {
    if (name.startsWith('Top')) return 'start';
    if (name.startsWith('Bottom')) return 'end';
    if (name.startsWith('Center')) return 'center';
  } else {
    if (name.endsWith('Start')) return 'start';
    if (name.endsWith('End')) return 'end';
    if (name.endsWith('Center') || name === 'CenterHorizontally') return 'center';
  }
  return '';
}

function modifiers(view, mods, context, parent) {
  const s = view.style;
  const inset = [0,0,0,0], margin = [0,0,0,0];
  const length = value => px(clamp(dim(resolve(value ?? '', context)),4096));
  let painted = false;
  for (const {name, args:a} of mods ?? []) {
    const value = a[0];
    if (Object.values(a).includes(null)) context.notes.add('Dynamic modifier values unavailable');
    switch (name) {
      case 'fillMaxWidth':
      case 'fillMaxHeight':
      case 'fillMaxSize': {
        const fraction = clamp(parseFloat(a.fraction ?? value ?? '1')) * 100 + '%';
        if (name !== 'fillMaxHeight') s.width = fraction;
        if (name !== 'fillMaxWidth') s.height = fraction;
        break;
      }
      case 'width': s.width = length(a.width ?? value); break;
      case 'height': s.height = length(a.height ?? value); break;
      case 'size':
        s.width = length(a.width ?? a.size ?? value);
        s.height = length(a.height ?? a.size ?? a[1] ?? value);
        break;
      case 'padding': {
        const box = painted || view.classList.contains('bp-container') ? inset : margin;
        const all = a.all ?? value;
        const hor = a.horizontal ?? all, ver = a.vertical ?? a[1] ?? all;
        const sides = [a.top ?? ver, a.end ?? hor, a.bottom ?? ver, a.start ?? hor];
        sides.forEach((v,i) => { box[i] += Math.max(0,dim(resolve(v ?? '',context))); });
        break;
      }
      case 'background':
        s.backgroundColor = composeColor(a.color ?? value,context);
        if (a.shape || a[1]) s.borderRadius = length(a.shape ?? a[1]);
        painted = true;
        break;
      case 'clip': s.borderRadius = length(a.shape ?? value); break;
      case 'weight':
        s.flexGrow = clamp(parseFloat(a.weight ?? value),1000);
        s.flexBasis = '0px';
        break;
      case 'alpha': s.opacity = clamp(parseFloat(a.alpha ?? value)); break;
      case 'align': {
        const align = a.alignment ?? value;
        s.alignSelf = composeAlignment(align,parent !== 'Column') || 'auto';
        if (parent === 'Box') s.justifySelf = composeAlignment(align,false);
        break;
      }
      case 'verticalScroll': s.overflowY = 'auto'; break;
      case 'horizontalScroll': s.overflowX = 'auto'; break;
      case 'wrapContentWidth': s.width = 'fit-content'; break;
      case 'wrapContentHeight': s.height = 'fit-content'; break;
      case 'clickable':
      case 'testTag':
        break;
      default: context.notes.add('Unsupported modifier · ' + name.slice(0,50));
    }
  }
  if (inset.some(Boolean)) s.padding = inset.map(px).join(' ');
  if (margin.some(Boolean)) {
    s.margin = margin.map(px).join(' ');
    if (s.width.endsWith('%')) s.width = `calc(${s.width} - ${margin[1]+margin[3]}px)`;
    if (s.height.endsWith('%')) s.height = `calc(${s.height} - ${margin[0]+margin[2]}px)`;
  }
}

function composeNode(call, context, parent, depth) {
  if (++context.count > 500 || depth > 32) throw Error('Too many Compose views to preview.');
  const {name, args:a = {}, children = []} = call;
  const view = element('div','bp-view bp-compose');
  const s = view.style;
  view.dataset.view = name;
  const label = value => {
    if (value == null) {
      context.notes.add('Dynamic text needs a literal preview value');
      return '…';
    }
    return value.startsWith('@string/') ? resolve(value,context) : value;
  };
  const group = (vertical, arrangement, align) => {
    view.classList.add('bp-container');
    s.flexDirection = vertical ? 'column' : 'row';
    s.alignItems = composeAlignment(align,!vertical) || 'start';
    if (arrangement?.endsWith('dp')) s.gap = px(dim(arrangement));
    else s.justifyContent = composeAlignment(arrangement,vertical) ||
      new Map([['Arrangement.SpaceBetween','space-between'],['Arrangement.SpaceEvenly','space-evenly'],
        ['Arrangement.SpaceAround','space-around']]).get(arrangement) || 'start';
  };
  let renderChildren = true;
  if (call.expanded || name === 'MaterialTheme' || name === 'item') {
    // A same-file composable does not itself introduce a layout node.
    s.display = 'contents';
  } else switch (name) {
    case 'Column':
    case 'LazyColumn':
    case 'Row':
    case 'LazyRow': {
      const vertical = name.endsWith('Column');
      group(vertical,vertical ? a.verticalArrangement : a.horizontalArrangement,
        vertical ? a.horizontalAlignment : a.verticalAlignment);
      if (name.startsWith('Lazy')) {
        s[vertical ? 'overflowY' : 'overflowX'] = 'auto';
        context.notes.add('Only static list items shown');
      }
      break;
    }
    case 'Box':
    case 'Surface':
      view.classList.add('bp-container','bp-frame');
      s.alignItems = composeAlignment(a.contentAlignment,true) || 'start';
      s.justifyItems = composeAlignment(a.contentAlignment,false) || 'start';
      if (a.color) s.backgroundColor = composeColor(a.color,context);
      if (a.shape) s.borderRadius = px(dim(a.shape));
      break;
    case 'Card':
    case 'ElevatedCard':
    case 'OutlinedCard':
      group(true);
      view.classList.add('bp-card');
      s.backgroundColor = '#f3edf7';
      if (name === 'OutlinedCard') s.border = '1px solid #79747e';
      if (a.shape) s.borderRadius = px(dim(a.shape));
      break;
    case 'Spacer': break;
    case 'Text':
    case 'BasicText': {
      view.textContent = label(a.text ?? a[0]);
      s.display = 'block';
      const style = a.style?.split('.').pop();
      s.fontSize = px(a.fontSize ? clamp(dim(resolve(a.fontSize,context)),256) : typeScale.get(style) ?? 16);
      if (a.color) s.color = composeColor(a.color,context);
      if (a.fontWeight) s.fontWeight = ({Bold:'700', SemiBold:'600', Medium:'500', Light:'300', Black:'900'})[a.fontWeight.split('.').pop()] || '400';
      if (a.fontStyle === 'FontStyle.Italic') s.fontStyle = 'italic';
      if (a.textAlign) s.textAlign = composeAlignment(a.textAlign,false) || 'start';
      if (a.maxLines === '1') { s.whiteSpace = 'nowrap'; s.textOverflow = 'ellipsis'; }
      break;
    }
    case 'Button':
    case 'FilledTonalButton':
    case 'OutlinedButton':
    case 'TextButton':
      view.classList.add('bp-button');
      s.textTransform = 'none';
      s.gap = '8px';
      if (name !== 'Button') {
        s.backgroundColor = name === 'FilledTonalButton' ? '#e8def8' : 'transparent';
        s.color = '#6750a4';
        if (name === 'OutlinedButton') s.border = '1px solid #79747e';
      }
      if (a.shape) s.borderRadius = px(dim(a.shape));
      break;
    case 'OutlinedTextField':
    case 'TextField':
      widget(view,'EditText',{text:label(a.value ?? a[0])},context);
      if (name === 'OutlinedTextField') { s.border = '1px solid #79747e'; s.background = 'transparent'; }
      break;
    case 'Checkbox':
    case 'Switch':
    case 'RadioButton':
      widget(view,name === 'Checkbox' ? 'CheckBox' : name,{checked:a.checked ?? a.selected ?? a[0]},context);
      break;
    case 'HorizontalDivider':
    case 'Divider':
      s.width = '100%';
      s.height = px(dim(a.thickness || '1dp'));
      s.backgroundColor = composeColor(a.color,context) || '#cac4d0';
      break;
    case 'CircularProgressIndicator':
    case 'LinearProgressIndicator':
      s.width = name.startsWith('Linear') ? '100%' : '40px';
      widget(view,'ProgressBar',{progress:parseFloat(a.progress ?? a[0] ?? '0.4')*100,
        indeterminate:String(name.startsWith('Circular'))},context);
      break;
    case 'Image':
    case 'Icon':
      widget(view,'ImageView',{src:a.painter ?? a[0],contentDescription:a.contentDescription},context);
      context.notes.add('Images use local shapes or placeholders');
      break;
    default:
      // Never display an unknown callback body as though it had executed.
      view.classList.add('bp-unknown');
      view.textContent = name.slice(0,64);
      context.notes.add('Unsupported Compose call · ' + name.slice(0,48));
      renderChildren = false;
  }
  if (Object.values(a).includes(null)) context.notes.add('Dynamic or unsupported arguments omitted');
  if (a.enabled === 'false') s.opacity = '0.4';
  modifiers(view,call.mods,context,parent);
  if (renderChildren) {
    for (const child of children) view.append(composeNode(child,context,s.display === 'contents' ? parent : name,depth+1));
  }
  return view;
}


export function renderComposePreview(container, model, resources = {}) {
  renderPane(container,resources,null,model || {});
}

export function renderPreview(container, xml, resources = {}) {
  renderPane(container,resources,xml,null);
}

function renderPane(container, resources, xml, model) {
  const root = element('div', 'br-preview');
  const stage = element('div', 'bp-stage');
  const state = settings.get(container) || {index: 1, landscape: false};
  settings.set(container, state);
  const [width, height] = devices[state.index];
  stage.style.setProperty('--w', px(state.landscape ? height : width));
  stage.style.setProperty('--h', px(state.landscape ? width : height));
  const context = {resources: resources || {}, count: 0, groups: [], notes: new Set(), shapes: new Map(), drawableBytes: 0,
    layouts: new Map(), layoutBytes: 0, includes: 0, stack: new Set()};
  root.append(element('style', '', css));
  try {
    const caption = element('div','bp-caption',model ? 'Compose · Approximate' : 'XML · Approximate');
    caption.title = 'Static layout estimate. Check appearance and behavior on an Android device.';
    root.append(caption);
    let view;
    if (model) {
      if (model.issue) throw Error(model.issue);
      if (!model.entries?.length) throw Error('Add a @Composable function or setContent block.');
      const index = Math.max(0,model.entries.findIndex(entry => entry.name === state.entry));
      const entry = model.entries[index];
      if (model.entries.length > 1) {
        const picker = element('select','bp-entry');
        picker.setAttribute('aria-label','Compose preview function');
        for (const item of model.entries) picker.append(element('option','',item.name));
        picker.selectedIndex = index;
        picker.onchange = () => {
          state.entry = model.entries[picker.selectedIndex].name;
          renderComposePreview(container,model,resources);
          container.querySelector('.bp-entry')?.focus({preventScroll:true});
        };
        caption.append(picker);
      }
      view = element('div','bp-composition');
      if (!entry.children.length) context.notes.add('No static layout calls in ' + entry.name);
      for (const call of entry.children) view.append(composeNode(call,context,'',0));
    } else view = build(layoutRoot(xml),context).view;
    const phone = element('div', 'bp-phone');
    const display = element('div', 'bp-display');
    const status = element('div', 'bp-status', '9:41');
    status.append(element('span', '', '◢  ▰'));
    const screen = element('div', 'bp-screen');
    screen.append(view);
    display.append(status, screen, element('div', 'bp-nav'));
    phone.append(display);
    stage.append(phone);
    root.append(stage, phoneControls(state, focus => {
      renderPane(container, resources, xml, model);
      container.querySelector(focus)?.focus({preventScroll: true});
    }));
    container.replaceChildren(root);
    context.groups.forEach(groups => {
      for (const vertical of [false, true]) {
        const writes = groups.map(group => positionAxis(group, vertical, context));
        for (const apply of writes) apply();
      }
    });
  } catch (error) {
    root.replaceChildren(root.firstChild);
    container.replaceChildren(root);
    context.notes.clear();
    context.notes.add(error.message);
  }
  if (context.notes.size) root.append(element('div', 'bp-note', [...context.notes].slice(0, 4).join(' · ')));
}
