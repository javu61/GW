#!/usr/bin/env node
'use strict';
// =============================================================================================
// reorganizarFases.js - UNA SOLA VEZ: pasa el repositorio a la numeracion nueva de fases.
//
//   node reorganizarFases.js            (simulacion: no cambia nada, solo cuenta e informa)
//   node reorganizarFases.js --aplicar  (aplica los cambios)
//   node reorganizarFases.js [--aplicar] "C:\ruta\al\repo"   (por defecto, la carpeta actual)
//
// QUE HACE
//   1. Cambia en TODOS los ficheros de texto las referencias a iteraciones, en sus dos formas
//      (F6-I05 en el texto y F6I05 en las etiquetas \label/\ref), segun la tabla de abajo.
//      Tambien F1-Fase... (nombres de fichero y \input) -> F01-Fase...
//   2. Renombra los ficheros de GW Iteraciones/capitulos/F0x/ con la misma regla y los pasa a
//      su directorio de fase (el selector pasa de F10/ a F09/).
//   3. Corrige las rutas de los \input (capitulos/F0x/F0y-... con el directorio de su fase)
//      y mueve el \input del selector de F10.tex a F09.tex.
//   3b. Cambia los titulos "Vigesimoquinta iteracion de la Fase 6" -> "Vigesimosegunda ... Fase 7"
//      (y "Iteracion 16 de la Fase 6"), con la misma tabla.
//   4. Escribe informe_fases.txt con lo que NO se puede cambiar solo: "Fase 6/7" en prosa,
//      numeros de iteracion sueltos (I16 a secas) y tokens que no estan en la tabla.
//
// TABLA (antigua -> nueva)
//   F1..F5-Inn   -> F01..F05-Inn            (solo el prefijo)
//   F6-I01..I04  -> F06-I01..I04            (preparacion)
//   F6-I05..I27  -> F07-I01..I23            (Mega: n-4)
//   F6-I28,I91,I92 -> F08-I01,I02,I03       (ESP32)
//   F7-I01       -> F09-I01                 (el selector, antigua F7)
//   F7-I05..I27  -> F07-I01..I23            (ficheros ya renombrados a F7-)
//   F8-I28,I91,I92 -> F08-I01,I02,I03       (ficheros ya renombrados a F8-)
//   F10-I01      -> F09-I01                 (el selector, ya movido a F10/)
//
// Es idempotente en lo posible: no toca F01..F09 ya escritos con cero. Ejecutarlo UNA vez
// (el F10 que tenga iteraciones propias en el futuro volveria a pasar por la tabla).
// No toca ZIP, imagenes, PDF ni ficheros binarios. Conserva codificacion y fin de linea.
// =============================================================================================
const fs = require('fs');
const path = require('path');

const APLICAR = process.argv.includes('--aplicar');
const argRaiz = process.argv.slice(2).find(a => !a.startsWith('--'));
const RAIZ = path.resolve(argRaiz || process.cwd());
const CAPITULOS = path.join(RAIZ, 'GW Iteraciones', 'capitulos');

const pad2 = n => String(n).padStart(2, '0');

/** @returns {?{fase:string, num:string}} nueva fase (dos cifras) y numero, o null si no esta en la tabla. */
function mapa(fase, num) {
  const f = Number(fase), n = Number(num);
  if (f >= 1 && f <= 5) return { fase: pad2(f), num: num };
  if (f === 6) {
    if (n >= 1 && n <= 4) return { fase: '06', num: num };
    if (n >= 5 && n <= 27) return { fase: '07', num: pad2(n - 4) };
    if (n === 28) return { fase: '08', num: '01' };
    if (n === 91) return { fase: '08', num: '02' };
    if (n === 92) return { fase: '08', num: '03' };
    return null;
  }
  if (f === 7) {
    if (n === 1) return { fase: '09', num: '01' };
    if (n >= 5 && n <= 27) return { fase: '07', num: pad2(n - 4) };
    return null;
  }
  if (f === 8) {
    if (n === 28) return { fase: '08', num: '01' };
    if (n === 91) return { fase: '08', num: '02' };
    if (n === 92) return { fase: '08', num: '03' };
    return null;
  }
  if (f === 10 && n === 1) return { fase: '09', num: '01' };
  return null;
}

// F6-I05 / F6I05 / F5I2Def / F5-I15a: fase 1-10, guion opcional, I, 1-2 cifras, letra final opcional.
const RE_TOKEN = /(?<![A-Za-z0-9])F(10|[1-9])(-?)I(\d{1,2})(?!\d)([a-z](?![A-Za-z0-9]))?/g;
// F1-Fase 1... (nombres de los ficheros de introduccion de fase)
const RE_FASE = /(?<![A-Za-z0-9])F([1-9])-(?=Fase )/g;

// ---- Titulos: el ordinal del \\section de cada fichero sale de SU numero nuevo (no de la palabra
//      que hubiera: algunas, como las de I91/I92, no coincidian). Y en prosa "Iteracion 16 de la Fase 6".
const ORDINALES = ['', 'Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena',
  'Décima', 'Undécima', 'Duodécima', 'Decimotercera', 'Decimocuarta', 'Decimoquinta', 'Decimosexta', 'Decimoséptima',
  'Decimoctava', 'Decimonovena', 'Vigésima', 'Vigesimoprimera', 'Vigesimosegunda', 'Vigesimotercera', 'Vigesimocuarta',
  'Vigesimoquinta', 'Vigesimosexta', 'Vigesimoséptima', 'Vigesimoctava'];
const sinOrdinal = [];
function titulos(texto) {
  let cuenta = 0;
  let t = texto;
  t = t.replace(/\b([Ii]teración)([ ~])(\d{1,2}) de la Fase([ ~])([678])\b/g, (m, it, sp, num, sep, fase) => {
    const r = mapa(fase, pad2(Number(num)));
    if (!r) { sinOrdinal.push(m); return m; }
    cuenta++;
    return it + sp + Number(r.num) + ' de la Fase' + sep + Number(r.fase);
  });
  return { texto: t, cuenta };
}

const sinMapa = new Map(); // token -> veces
function sustituir(texto) {
  let cuenta = 0;
  let t = texto.replace(RE_TOKEN, (m, f, guion, num, letra) => {
    const r = mapa(f, num);
    if (!r) { sinMapa.set(m, (sinMapa.get(m) || 0) + 1); return m; }
    cuenta++;
    return 'F' + r.fase + guion + 'I' + r.num + (letra || '');
  });
  t = t.replace(RE_FASE, (m, f) => { cuenta++; return 'F' + pad2(f) + '-'; });
  const tt = titulos(t);
  return { texto: tt.texto, cuenta: cuenta + tt.cuenta };
}

// ---------------------------------------------------------------- recorrido de ficheros
const BINARIAS = new Set(['.zip', '.png', '.jpg', '.jpeg', '.gif', '.ico', '.pdf', '.gwc', '.hex',
  '.elf', '.bin', '.o', '.a', '.exe', '.dll', '.woff', '.woff2', '.ttf']);
const SALTAR_DIRS = new Set(['.git', 'node_modules', '.pio', '.vscode']);

function* recorrer(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SALTAR_DIRS.has(e.name)) yield* recorrer(path.join(dir, e.name)); }
    else yield path.join(dir, e.name);
  }
}

const rel = p => path.relative(RAIZ, p).split(path.sep).join('/');
const informe = { prosa: [], sueltos: [], saltados: [] };
const resumen = { ficheros: 0, cambios: 0, renombrados: [] };
const NOMBRE_SCRIPT = path.basename(__filename);

// Fase 6/7 en prosa y F6/F7 a secas (lo que queda tras sustituir)
const RE_PROSA = /(\bFases?[ ~]+(?:[678]|[0-9]+ (?:y|a) [0-9]+)\b|(?<![A-Za-z0-9-])F[678](?![A-Za-z0-9-]))/g;
// I16 a secas, solo en los capitulos antiguos de la F6 (ahora F06/F07/F08), I99 y Estado.md
const RE_SUELTO = /(?<![A-Za-z0-9-])I(\d{2})([a-z](?![A-Za-z0-9]))?(?![A-Za-z0-9])/g;

function sugerencia(num) {
  const n = Number(num);
  if (n >= 1 && n <= 4) return 'F06-I' + pad2(n);
  if (n >= 5 && n <= 27) return 'F07-I' + pad2(n - 4);
  if (n === 28) return 'F08-I01';
  if (n === 91) return 'F08-I02';
  if (n === 92) return 'F08-I03';
  return '?';
}

const ficheros = [...recorrer(RAIZ)];
for (const f of ficheros) {
  if (path.basename(f) === NOMBRE_SCRIPT || path.basename(f) === 'informe_fases.txt') continue;
  if (BINARIAS.has(path.extname(f).toLowerCase())) continue;
  const buf = fs.readFileSync(f);
  if (buf.includes(0)) continue;
  let original;
  try { original = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf); }
  catch (e) { informe.saltados.push(rel(f) + ' (no es UTF-8)'); continue; }
  const { texto, cuenta } = sustituir(original);
  let final = texto;
  // titulo del fichero de iteracion: "<Ordinal> iteracion de la Fase N: ..."
  const mn = /^F(\d\d)-I(\d\d)/.exec(sustituir(path.basename(f)).texto);
  if (mn && f.endsWith('.tex') && path.relative(CAPITULOS, f).split(path.sep).length === 2 && Number(mn[1]) >= 6) {
    final = final.replace(/^(\\section\*?\{)[^{}\r\n]*? iteración de la Fase[ ~]\d+/m,
      (m, pre) => pre + ORDINALES[Number(mn[2])] + ' iteración de la Fase ' + Number(mn[1]));
  }
  // rutas de \input: capitulos/F0x/F0y-... -> directorio de su fase
  if (f.endsWith('.tex')) {
    final = final.replace(/capitulos\/F\d\d\/(F(\d\d)-)/g, (m, resto, fase) => 'capitulos/F' + fase + '/' + resto);
  }
  if (final !== original) {
    resumen.ficheros++; resumen.cambios += cuenta;
    if (APLICAR) fs.writeFileSync(f, Buffer.from(final, 'utf8'));
  }
  // informe (sobre el texto ya sustituido)
  const lineas = final.split(/\r?\n/);
  const r = rel(f);
  const esCapAntiguo = /^GW Iteraciones\/capitulos\/F0[678]\//.test(r) || /I99/.test(r) || r === 'Estado.md';
  lineas.forEach((l, i) => {
    if (/\.(tex|md|js|h|cpp|ini|bat|txt|json|ps1)$/.test(r)) {
      RE_PROSA.lastIndex = 0;
      if (RE_PROSA.test(l)) informe.prosa.push(r + ':' + (i + 1) + ': ' + l.trim().slice(0, 160));
    }
    if (esCapAntiguo) {
      RE_SUELTO.lastIndex = 0;
      let m;
      while ((m = RE_SUELTO.exec(l)) !== null) {
        informe.sueltos.push(r + ':' + (i + 1) + ': ' + m[0] + ' -> si es de la antigua F6: ' +
          sugerencia(m[1]) + '   | ' + l.trim().slice(0, 120));
      }
    }
  });
}

// ---------------------------------------------------------------- renombrado de ficheros
const RE_NOMBRE = /^F(10|[1-9])-(I\d{1,2}[a-z]?|Fase )/;
if (fs.existsSync(CAPITULOS)) {
  for (const d of fs.readdirSync(CAPITULOS, { withFileTypes: true })) {
    if (!d.isDirectory() || !/^F\d\d$/.test(d.name)) continue;
    for (const nombre of fs.readdirSync(path.join(CAPITULOS, d.name))) {
      if (!RE_NOMBRE.test(nombre)) continue;
      const nuevo = sustituir(nombre).texto;
      if (nuevo === nombre) continue;
      const fase = /^F(\d\d)-/.exec(nuevo)[1];
      const origen = path.join(CAPITULOS, d.name, nombre);
      const destDir = path.join(CAPITULOS, 'F' + fase);
      const destino = path.join(destDir, nuevo);
      if (fs.existsSync(destino) && destino !== origen) {
        console.error('ERROR: ya existe ' + rel(destino) + ' (para ' + rel(origen) + '). No se hace nada mas.');
        process.exit(1);
      }
      resumen.renombrados.push(rel(origen) + '  ->  ' + rel(destino));
      if (APLICAR) {
        fs.mkdirSync(destDir, { recursive: true });
        fs.renameSync(origen, destino);
      }
    }
  }
}

// ---------------------------------------------------------------- el selector: de F10.tex a F09.tex
function moverSelector() {
  const f10 = path.join(CAPITULOS, 'F10.tex'), f09 = path.join(CAPITULOS, 'F09.tex');
  if (!APLICAR || !fs.existsSync(f10) || !fs.existsSync(f09)) return null;
  const t10 = fs.readFileSync(f10, 'utf8');
  const m = /^[ \t]*\\input\{capitulos\/F09\/F09-I01[^}]*\}[ \t]*\r?\n/m.exec(t10);
  if (!m) return 'F10.tex no tiene el \\input del selector (nada que mover)';
  let t09 = fs.readFileSync(f09, 'utf8');
  if (t09.includes('F09-I01')) return 'F09.tex ya incluye el selector (solo se quita de F10.tex)';
  const eol = t10.includes('\r\n') ? '\r\n' : '\n';
  fs.writeFileSync(f10, t10.replace(m[0], ''));
  t09 = t09.replace(/\\end\{document\}/, m[0].replace(/^[ \t]*/, '\t') + eol + '\\end{document}');
  fs.writeFileSync(f09, t09);
  return 'el \\input del selector pasa de F10.tex a F09.tex';
}
const notaSelector = moverSelector();
if (APLICAR) {
  const dirF10 = path.join(CAPITULOS, 'F10');
  try { fs.rmdirSync(dirF10); resumen.renombrados.push('(directorio F10/ vacio, eliminado)'); } catch (e) { /* no esta vacio o no existe */ }
}

// ---------------------------------------------------------------- informe
const salida = [];
salida.push('INFORME de reorganizarFases.js (' + (APLICAR ? 'APLICADO' : 'SIMULACION') + ')');
salida.push('');
salida.push('Ficheros con cambios: ' + resumen.ficheros + '   referencias cambiadas: ' + resumen.cambios);
salida.push('Ficheros renombrados/movidos: ' + resumen.renombrados.length);
resumen.renombrados.forEach(l => salida.push('  ' + l));
if (notaSelector) salida.push('Selector: ' + notaSelector);
salida.push('');
salida.push('== TOKENS QUE NO ESTAN EN LA TABLA (no se han tocado) ==');
if (sinMapa.size === 0) salida.push('  (ninguno)');
for (const [t, n] of sinMapa) salida.push('  ' + t + '  (' + n + ' veces)');
salida.push('');
salida.push('== TITULOS "N iteracion de la Fase 6/7/8" NO CAMBIADOS (numero fuera de la tabla) ==');
if (sinOrdinal.length === 0) salida.push('  (ninguno)');
sinOrdinal.forEach(l => salida.push('  ' + l));
salida.push('');
salida.push('== "FASE 6/7/8" EN PROSA Y F6/F7/F8 A SECAS (revisar a mano; las marcas %%MEMORIA|...|C5-F6| tampoco se tocan) ==');
salida.push('  Total: ' + informe.prosa.length);
informe.prosa.forEach(l => salida.push('  ' + l));
salida.push('');
salida.push('== NUMEROS DE ITERACION SUELTOS (I16 a secas) EN LOS CAPITULOS ANTIGUOS DE LA F6, I99 Y Estado.md ==');
salida.push('  Si el numero era de la antigua F6, la propuesta va tras la flecha. Si seguia a un F5-I.. u otra fase, dejalo.');
salida.push('  Total: ' + informe.sueltos.length);
informe.sueltos.forEach(l => salida.push('  ' + l));
if (informe.saltados.length) { salida.push(''); salida.push('== FICHEROS SALTADOS =='); informe.saltados.forEach(l => salida.push('  ' + l)); }
fs.writeFileSync(path.join(RAIZ, 'informe_fases.txt'), salida.join('\r\n') + '\r\n', 'utf8');

console.log(salida.slice(0, 5 + Math.min(resumen.renombrados.length, 60)).join('\n'));
if (resumen.renombrados.length > 60) console.log('  ... (lista completa en informe_fases.txt)');
console.log('\nTokens sin tabla: ' + sinMapa.size + '   Fase en prosa: ' + informe.prosa.length +
  '   Iteraciones sueltas: ' + informe.sueltos.length + '   (detalle en informe_fases.txt)');
if (!APLICAR) console.log('\nSIMULACION: no se ha cambiado nada. Para aplicar: node reorganizarFases.js --aplicar');