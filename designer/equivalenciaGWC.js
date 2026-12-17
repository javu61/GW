// pruebas/equivalenciaGWC.js — F5-I13 (+ cartucho completo y semillas, F5-I14)
// SE USA EN: se ejecuta por línea de órdenes (Node + Puppeteer); no forma parte del editor.
// ================================================================================================
// PROPÓSITO
//   Comprueba que un GWC generado desde un GWI es EQUIVALENTE a él: mismos datos de configuración
//   y mismo juego. Es la prueba del principio de F5-I13: «el juego debe funcionar igual cargando
//   el GWI o el GWC del que sale».
//
// QUÉ HACE
//   1. Carga el setup y el GWI en el diseñador (Playwright, Chromium).
//   2. Genera con baseCartucho.generarGWC el GWC del GWI, sin escalar (pantalla = fuente).
//   3. DATOS: relee el GWC con leerGWC y compara la configuración (pausas, aceleración, rutas,
//      fin, secuencia) y cada campo de cada segmento que lee el motor con los del GWI.
//   4. JUEGO: ejecuta N ticks con el GWI y N con el GWC (mismo arranque, mismo generador de
//      aleatorios, reloj sustituido por una cola que se vacía a mano) y compara, tick a tick,
//      qué segmentos están encendidos.
//   5. FONDO (F6-I91): si el GWI lleva img_f, genera OTRO GWC con ella, decodifica su Bloque 5
//      (RGB565 o paleta) y compara píxel a píxel con la img_f llevada AMBAS a RGB565.
//
// USO
//   NODE_PATH=$(npm root -g) node pruebas/equivalenciaGWC.js [setup.json] [gwi.zip] [ticks]
//   COMPLETO=1 (F5-I14) declara en el GWI rutas, aceleración, pausas y «combinar» y JUEGA con
//   ese cartucho completo (datos y partida tick a tick), no solo los datos.
//   SEMILLAS=1,6699,48879 (F5-I14) lista de semillas del generador de aleatorios con las que se
//   juega; por defecto cinco. Cada semilla es una partida distinta y todas deben coincidir.
//   GRABAR=fich / COMPARAR=fich (F5-I15) guarda / compara las partidas con las de referencia.
//   SIN_PULSAR=1 juega sin pulsaciones (por defecto un jugador determinista mueve izquierda/derecha).
//   DEPURAR=1 muestra, en la primera diferencia de cada partida, el estado de los segmentos.
//   VARIANTE=1 declara además rutas, aceleración, pausas y regla «combinar» (que el cartucho de
//   ejemplo no usa) y comprueba solo los DATOS: así se prueba que también viajan los valores
//   declarados, no solo los ausentes.
//   Sale con código 1 si hay alguna diferencia.
// ================================================================================================
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..');
const SETUP = process.argv[2] || path.join(RAIZ, 'setup4.json');
let GWI = process.argv[3] || path.join(RAIZ, 'cartucho_gwi.zip');
const TICKS = Number(process.argv[4]) || 400;
const SEMILLAS = (process.env.SEMILLAS || '1,6699,48879,32767,4660').split(',').map(Number);

/**
 * Descomprime un ZIP de GWI en una carpeta temporal y devuelve su JSON.
 * @param {string} zip - Ruta del ZIP del GWI.
 * @returns {Object} El JSON del GWI.
 */
function jsonDelGWI(zip) {
  const dir = fs.mkdtempSync('/tmp/gwi_');
  execFileSync('unzip', ['-q', '-o', zip, '-d', dir]);
  const f = fs.readdirSync(dir).find(n => n.endsWith('.json'));
  return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
}

(async () => {
  const json = jsonDelGWI(GWI);
  const VARIANTE = !!process.env.VARIANTE;
  const COMPLETO = !!process.env.COMPLETO;
  if (VARIANTE || COMPLETO) {
    json.rutas = { aumentarCada: 3 };
    json.aceleracion = { cada: 5, resta: 20, minimo: 100 };
    json.pausas = { simulador: 300, externo: 250 };
    json.combinar = true;
    json.ColorFondo = '#336699';
  }
  if (COMPLETO) {
    // Un GWI con esas declaraciones, empaquetado de nuevo para jugarlo de verdad.
    const dir = fs.mkdtempSync('/tmp/gwi_c_');
    execFileSync('unzip', ['-q', '-o', GWI, '-d', dir]);
    const f = fs.readdirSync(dir).find(n => n.endsWith('.json'));
    // Al cargar un GWI, pausas, aceleración y rutas se RECONSTRUYEN desde las propiedades del
    // segmento «cartucho» (autoria.cambios): hay que declararlas ahí, no solo arriba.
    const cartucho = json.autoria.cambios.find(c => c.tipo === 'cartucho').segmento;
    const nuevas = { pausaSim: 300, pausaEsp: 250, accCada: 5, accResta: 20, accMinimo: 100, aumentarCada: 3 };
    for (const [campo, valor] of Object.entries(nuevas)) {
      json.autoria.ultimoOp += 1;
      json.autoria.cambios.push({ n: json.autoria.ultimoOp, relacionados: 0, segmento: cartucho,
        [campo]: valor, antes: { [campo]: null } });
    }
    fs.writeFileSync(path.join(dir, f), JSON.stringify(json, null, 2));
    GWI = '/tmp/gwi_completo.zip';
    if (fs.existsSync(GWI)) fs.unlinkSync(GWI);
    execFileSync('zip', ['-q', '-r', GWI, '.'], { cwd: dir });
  }
  const navegador = await chromium.launch();
  const pg = await navegador.newPage();
  const errores = [];
  pg.on('pageerror', e => errores.push(e.message));
  // El reloj del simulador pasa a una cola que vaciamos a mano (tick a tick, sin esperas).
  await pg.addInitScript(() => {
    window.__cola = [];
    const real = window.setTimeout.bind(window);
    window.setTimeout = (f, ms, ...a) => {
      if (typeof ms === 'number' && ms >= 100 && f && f.name === '_tick') { window.__cola.push(f); return 1; }
      return real(f, ms, ...a);
    };
  });
  await pg.goto('file://' + RAIZ + '/index.html');
  await pg.setInputFiles('#ficheroCartucho', SETUP);
  await pg.waitForTimeout(400);

  // --- Genera el GWC desde las listas del GWI cargado ---
  await pg.setInputFiles('#ficheroCartucho', GWI);
  await pg.waitForTimeout(3500);
  const gwcBytes = await pg.evaluate((j) => {
    const pantalla = {
      ancho: j.resolucion.ancho, alto: j.resolucion.alto,
      fuente: { ancho: j.resolucion.ancho, alto: j.resolucion.alto }
    };
    const gwc = baseCartucho.generarGWC(j, baseDescomponer.sprites(), pantalla);
    return Array.from(gwc.bytes);
  }, json);
  fs.writeFileSync('/tmp/t_equiv.gwc', Buffer.from(gwcBytes));

  // --- DATOS: GWI frente a lo que lee leerGWC ---
  const difs = await pg.evaluate(({ j, bytes }) => {
    const l = baseCartucho.leerGWC(new Uint8Array(bytes));
    const d = [];
    const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const nz = (o) => (o === undefined ? null : o);
    const nn = (v) => (v === undefined || v === null) ? null : Number(v);
    // Configuración: «sin declarar» en el GWI debe seguir siendo «sin declarar» en el GWC.
    if (!igual(nz(j.pausas && j.pausas.simulador), nz(l.pausas && l.pausas.simulador)))
      d.push('pausas.simulador: GWI=' + JSON.stringify(j.pausas && j.pausas.simulador) + ' GWC=' + JSON.stringify(l.pausas && l.pausas.simulador));
    if (!igual(nz(j.pausas && j.pausas.externo), nz(l.pausas && l.pausas.externo)))
      d.push('pausas.externo: GWI=' + JSON.stringify(j.pausas && j.pausas.externo) + ' GWC=' + JSON.stringify(l.pausas && l.pausas.externo));
    if (!igual(nz(j.aceleracion), nz(l.aceleracion))) d.push('aceleracion: GWI=' + JSON.stringify(j.aceleracion) + ' GWC=' + JSON.stringify(l.aceleracion));
    if (!igual(nz(j.rutas && j.rutas.aumentarCada), nz(l.rutas && l.rutas.aumentarCada)))
      d.push('rutas.aumentarCada: GWI=' + JSON.stringify(j.rutas && j.rutas.aumentarCada) + ' GWC=' + JSON.stringify(l.rutas && l.rutas.aumentarCada));
    if (!igual(nz(j.fin && j.fin.mecanismo), nz(l.fin && l.fin.mecanismo))) d.push('fin.mecanismo');
    if (!igual(nz(j.fin && j.fin.contador), nz(l.fin && l.fin.contador))) d.push('fin.contador');
    if ((j.ColorFondo || '#FFFFFF').toUpperCase() !== l.fondo.toUpperCase()) d.push('ColorFondo: GWI=' + j.ColorFondo + ' GWC=' + l.fondo);
    if (!!j.combinar !== !!l.combinar) d.push('combinar: GWI=' + !!j.combinar + ' GWC=' + !!l.combinar);
    // Segmentos que viajan (sin fantasmas ni absorbidos), en orden.
    const viaja = j.segmentos.filter(s => s.tipo !== 99 && !s.fusionadoPor);
    if (viaja.length !== l.segmentos.length) d.push('nº de segmentos: GWI=' + viaja.length + ' GWC=' + l.segmentos.length);
    const idx = new Map(viaja.map((s, i) => [s.id, i]));
    const enlace = (id) => (id === undefined || id === null) ? null : (idx.has(id) ? idx.get(id) : 'x:' + id);
    const ENL = ['siguiente', 'salvado', 'muerte', 'mostrarJunto', 'izquierda', 'derecha', 'arriba', 'abajo', 'colision',
      'barra_a', 'barra_b', 'barra_c', 'barra_d', 'barra_e', 'barra_f', 'barra_g', 'digito_1', 'digito_2', 'digito_3', 'digito_4'];
    viaja.forEach((s, i) => {
      const g = l.segmentos[i]; if (!g) return;
      const cmp = (campo, a, b) => { if (!igual(nz(a), nz(b))) d.push(s.id + '.' + campo + ': GWI=' + JSON.stringify(a) + ' GWC=' + JSON.stringify(b)); };
      cmp('tipo', s.tipo, g.tipo); cmp('x', s.x, g.x); cmp('y', s.y, g.y);
      for (const c of ENL) cmp(c, enlace(s[c]), enlace(g[c]) === null ? null : g[c] === undefined ? null : parseInt(String(g[c]).replace(/\D/g, ''), 10));
      cmp('salvadoContador', nn(s.salvadoContador), g.salvadoContador);
      cmp('muerteContador', nn(s.muerteContador), g.muerteContador);
      cmp('contadorInterno', s.contadorInterno, g.contadorInterno);
      cmp('ruta', s.ruta, g.ruta);
      cmp('primero', !!s.primero, !!g.primero);
      if (s.tipo === 3 || s.tipo === 4) cmp('contador (orden de la familia)', s.contador, g.contador);
      if (s.tipo === 6) {
        cmp('valorInicial', s.valorInicial || 0, g.valorInicial || 0);
        cmp('direccion', s.direccion === 'descendente', g.direccion === 'descendente');
        cmp('presentarCero', s.presentarCero !== false, g.presentarCero !== false);
      }
    });
    return d;
  }, { j: json, bytes: gwcBytes });

  // --- FONDO (F6-I18): el Bloque 5 reproduce la img_f (formatos 1/2/3) ---
  const difFondo = await pg.evaluate(({ j, bytes }) => {
    const imgF = baseDirector.imagenFondo();
    if (!imgF) return null;
    const sprites = baseDescomponer.sprites();
    const d = [];
    const ancho = j.resolucion.ancho, alto = j.resolucion.alto;
    const pantalla = {
      ancho: ancho, alto: alto, fuente: { ancho: ancho, alto: alto }
    };
    const conFondo = baseCartucho.generarGWC(j, sprites, pantalla, imgF);
    const f = baseCartucho.leerGWC(conFondo.bytes).fondoImagen;
    if (!f) { d.push('el GWC generado con fondo no trae el Bloque 5'); return d; }
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho; lienzo.height = alto;
    const ctx = lienzo.getContext('2d');
    ctx.drawImage(imgF, 0, 0, ancho, alto);
    const px = ctx.getImageData(0, 0, ancho, alto).data;
    const rgb565 = (r, g, b) => (((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3));
    if (f.ancho !== ancho || f.alto !== alto)
      d.push('medidas del Bloque 5: ' + f.ancho + 'x' + f.alto + ' frente a ' + ancho + 'x' + alto);
    const tabla = [];
    if (f.formato !== 1) {          // los formatos de paleta (2 y 3) viajan con el byte ALTO primero
      for (let i = 0; i < f.numColores; i++) tabla.push((f.paleta[i * 2] << 8) | f.paleta[i * 2 + 1]);
    }
    const vDe = (p) => f.formato === 1
      ? ((f.datos[p * 2] << 8) | f.datos[p * 2 + 1])
      : (f.formato === 2 ? tabla[f.datos[p]]
        : ((p & 1) === 0 ? tabla[f.datos[p >> 1] >> 4] : tabla[f.datos[p >> 1] & 15]));
    let primera = -1;
    for (let p = 0; p < ancho * alto; p++) {
      const esperado = rgb565(px[p * 4], px[p * 4 + 1], px[p * 4 + 2]);
      if (vDe(p) !== esperado) {
        if (primera < 0) primera = p;
        if (d.length < 10) d.push('píxel ' + (p % ancho) + ',' + Math.floor(p / ancho) +
          ': GWC=0x' + vDe(p).toString(16) + ' img_f=0x' + esperado.toString(16));
      }
    }
    if (primera >= 0) d.unshift('primera diferencia en el píxel ' + primera +
      ' (' + (primera % ancho) + ',' + Math.floor(primera / ancho) + ')');
    return d;
  }, { j: json, bytes: gwcBytes });

  // --- JUEGO: N ticks con cada cartucho y comparación tick a tick ---
  const jugar = async (cargar, semilla) => {
    await cargar();
    await pg.click('#pesSimulador');
    await pg.evaluate((sem) => { window.__cola.length = 0; juegoDirector.fijarSemilla(sem); }, semilla);
    await pg.keyboard.press('z');                       // A = Start
    await pg.waitForTimeout(100);
    return pg.evaluate(([n, sem, sinPulsar]) => {
      const hist = [];
      for (let t = 0; t < n; t++) {
        const f = window.__cola.shift(); if (!f) break;
        // F5-I15: un jugador determinista (izquierda = 0, derecha = 4, según la semilla y el tick)
        if (!sinPulsar) { const r = (t * 7 + sem) % 5; if (r === 0) comunListas.encolar(0); else if (r === 1) comunListas.encolar(4); }
        f();
        hist.push(comunListas.segmentos().filter(s => s.tipo !== 99 && !s.fusionadoPor)
          .map(s => (s.visible ? '1' : '0')).join(''));
      }
      return hist;
    }, [TICKS, semilla, !!process.env.SIN_PULSAR]);
  };
  const informeFondo = (dif) => {
    if (dif === null) console.log('Fondo: el cartucho no lleva img_f (sin Bloque 5 que comparar)');
    else {
      console.log('Fondo (Bloque 5 a RGB565): ' + (dif.length === 0 ? 'IGUAL' : dif.length + ' diferencia(s)'));
      for (const x of dif.slice(0, 10)) console.log('  - ' + x);
    }
  };
  informeFondo(difFondo);
  if (VARIANTE && !COMPLETO) {
    console.log('Datos: ' + (difs.length === 0 ? 'IGUALES (variante con rutas, aceleración, pausas y combinar)' : difs.length + ' diferencia(s)'));
    for (const x of difs.slice(0, 40)) console.log('  - ' + x);
    await navegador.close();
    process.exit(difs.length === 0 && (difFondo === null || difFondo.length === 0) && errores.length === 0 ? 0 : 1);
  }
  let fallosJuego = 0;
  const grabadas = {};
  console.log('Datos: ' + (difs.length === 0 ? 'IGUALES' + (COMPLETO ? ' (cartucho completo)' : '') : difs.length + ' diferencia(s)'));
  for (const x of difs.slice(0, 40)) console.log('  - ' + x);
  for (const semilla of SEMILLAS) {
    const histGWI = await jugar(async () => { await pg.setInputFiles('#ficheroCartucho', GWI); await pg.waitForTimeout(3500); }, semilla);
    const histGWC = await jugar(async () => {
      await pg.setInputFiles('#ficheroCartucho', { name: 'equiv.gwc', mimeType: 'application/octet-stream', buffer: Buffer.from(gwcBytes) });
      await pg.waitForTimeout(1500);
    }, semilla);
    let primera = -1;
    const n = Math.min(histGWI.length, histGWC.length);
    for (let t = 0; t < n; t++) if (histGWI[t] !== histGWC[t]) { primera = t; break; }
    grabadas[semilla] = histGWI;
    const igualPartida = primera < 0 && histGWI.length === histGWC.length && histGWI.length > 0;
    if (!igualPartida) fallosJuego++;
    if (process.env.DEPURAR && primera >= 0) { console.log(' GWI:', histGWI[primera]); console.log(' GWC:', histGWC[primera]); console.log(' GWI-1:', histGWI[primera-1]); console.log(' GWC-1:', histGWC[primera-1]); }
    console.log('Juego (semilla ' + semilla + '): ' + histGWI.length + ' ticks con el GWI, ' + histGWC.length + ' con el GWC; ' +
      (igualPartida ? 'IGUAL tick a tick' : 'primera diferencia en el tick ' + (primera < 0 ? n + 1 : primera + 1)));
  }
  // F5-I15: red de seguridad del motor. GRABAR=fichero guarda las partidas del GWI; COMPARAR=fichero
  // las compara con las guardadas (las diferencias hay que poder explicarlas una a una).
  if (process.env.GRABAR) fs.writeFileSync(process.env.GRABAR, JSON.stringify(grabadas));
  if (process.env.COMPARAR) {
    const ref = JSON.parse(fs.readFileSync(process.env.COMPARAR, 'utf8'));
    for (const sem of Object.keys(grabadas)) {
      const a1 = ref[sem] || [], b1 = grabadas[sem];
      let t = -1;
      for (let i = 0; i < Math.max(a1.length, b1.length); i++) if (a1[i] !== b1[i]) { t = i; break; }
      console.log('Referencia (semilla ' + sem + '): ' + (t < 0 ? 'IGUAL' : 'DIFIERE desde el tick ' + (t + 1) + ' (' + a1.length + ' → ' + b1.length + ' ticks)'));
    }
  }
  if (errores.length) console.log('Errores de página:', errores);
  await navegador.close();
  process.exit(difs.length === 0 && (difFondo === null || difFondo.length === 0) &&
    fallosJuego === 0 && errores.length === 0 ? 0 : 1);
})();
