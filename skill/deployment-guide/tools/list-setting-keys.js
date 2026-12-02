'use strict';
// list-setting-keys.js - read-only: lists the setting NAMES in a repository's settings files, and whether each one
// has a value, without ever printing a value. Use it instead of opening settings files that may hold passwords.
// Covers appsettings*.json (comments and trailing commas allowed) and web*.config / app*.config (connection strings,
// app settings, configSource and file attributes). Skips bin, obj, node_modules, .git, .svn, .vs and packages.
// Usage: node list-setting-keys.js <folder>
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
if (!root || !fs.existsSync(root)) { console.error('Usage: node list-setting-keys.js <folder>'); process.exit(1); }
const SKIP = new Set(['bin', 'obj', 'node_modules', '.git', '.svn', '.vs', 'packages']);
const SECRET_NAME = /(password|pwd|secret|apikey|api_key|token|credential)/i;

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP.has(e.name.toLowerCase())) out.push(...walk(path.join(dir, e.name))); }
    else if (/^appsettings.*\.json$/i.test(e.name) || /^(web|app).*\.config$/i.test(e.name)) out.push(path.join(dir, e.name));
  }
  return out;
}

// JSON with // and /* */ comments and trailing commas -> plain JSON. Strings are copied as they are.
function plainJson(text) {
  let out = '', i = 0, inString = false;
  while (i < text.length) {
    const c = text[i], n = text[i + 1];
    if (inString) {
      out += c;
      if (c === '\\') { out += n || ''; i += 2; continue; }
      if (c === '"') inString = false;
      i++;
    } else if (c === '"') { inString = true; out += c; i++; }
    else if (c === '/' && n === '/') { while (i < text.length && text[i] !== '\n') i++; }
    else if (c === '/' && n === '*') { i += 2; while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++; i += 2; }
    else { out += c; i++; }
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

// One line per setting: name, set or empty, and "secret?" when the name or the kind of value suggests a secret.
function describe(key, value) {
  const text = value === null || value === undefined ? '' : String(value);
  const secret = /^ConnectionStrings:/i.test(key) || SECRET_NAME.test(key.split(':').pop()) || /(password|pwd)\s*=/i.test(text);
  return `  ${key.padEnd(56)} ${text.trim() ? 'set  ' : 'empty'}${secret ? '  secret?' : ''}`;
}

function leaves(node, prefix, lines) {
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) leaves(v, prefix ? `${prefix}:${k}` : k, lines);
  } else {
    lines.push(describe(prefix, node));
  }
}

function attributes(text) {
  const map = {};
  for (const m of text.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) map[m[1]] = m[2];
  return map;
}

for (const file of walk(root).sort()) {
  const rel = path.relative(root, file);
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const lines = [];
  if (/\.json$/i.test(file)) {
    try { leaves(JSON.parse(plainJson(text)), '', lines); } catch { lines.push('  (not readable as JSON)'); }
  } else {
    for (const section of ['connectionStrings', 'appSettings']) {
      for (const s of text.matchAll(new RegExp(`<${section}\\b([^>]*?)(/>|>([\\s\\S]*?)</${section}>)`, 'g'))) {
        const own = attributes(s[1]);
        if (own.configSource) lines.push(`  ${section}: read from ${own.configSource}`);
        if (own.file) lines.push(`  ${section}: also read from ${own.file}`);
        for (const a of (s[3] || '').matchAll(/<add\b([^>]*?)\/?>/g)) {
          const at = attributes(a[1]);
          if (section === 'connectionStrings') lines.push(describe(`connectionStrings:${at.name || '?'}`, at.connectionString));
          else lines.push(describe(`appSettings:${at.key || '?'}`, at.value));
        }
      }
    }
  }
  console.log(rel);
  console.log(lines.length ? lines.join('\n') : '  (no settings)');
}
