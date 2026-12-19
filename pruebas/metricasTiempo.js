// pruebas/metricasTiempo.js — F8-I08: metricas del periodo real desde el volcado del serie
// ================================================================================================
// PROPÓSITO
//   Hermano de compararTraza.js: calcula las metricas de la tabla de F8-I08 a partir del volcado
//   del monitor serie de los entornos tiempos-mega / tiempos-esp32 (compilados con
//   GW_MEDIR_TIEMPOS). El firmware imprime una linea por tick:
//     p <inicio_us> <trabajo_us> <pausa_ms>
//   donde inicio_us es micros() al START del tick, trabajo_us lo que costo el tick y pausa_ms la
//   pausa VIGENTE ya acelerada, la que regira el periodo que viene. Con ellas salen el periodo
//   real (de inicio a inicio), el jitter, la deriva acumulada y los sobrepasos, y ademas se ve
//   que pausa aplica de verdad el aparato.
//
//   Las metricas son las MISMAS que mide la prueba del simulador (pruebasTiempo.js), para que
//   la fila del aparato y la del PC se comparen con la misma definicion. Se descartan los 5
//   ticks iniciales (arranque y CLS) y los periodos que cruzan un rearranque de partida (mayor
//   de 3 veces la pausa: cuelga la pantalla de comprobacion entre medias).
//
// USO
//   node pruebas\metricasTiempo.js volcado.txt
//   pruebas\MetricasTiempo.bat volcado.txt                     (igual, con el .bat)
//   El volcado puede ser la salida COMPLETA del monitor serie: solo cuentan las lineas «p».
//   Codigo de salida: 0 si hay medida, 1 si no hay lineas «p», 2 si el uso es incorrecto o no
//   se puede leer el fichero.
//
// FUNCIONES
//   _volcado    Lee el volcado y devuelve [{inicio, trabajo, pausa}] con las lineas «p» validas.
//   _metricas   Metricas de la tabla a partir de las entradas (descarte y cortes incluidos).
//   _principal  Escribe el informe por consola; devuelve el codigo de salida.
// ================================================================================================
'use strict';
const fs = require('fs');

const LINEA = /^p (\d+) (\d+) (\d+)$/;
const DESCARTAR = 5;      // ticks iniciales fuera de la medida (arranque y CLS)
const CORTE = 3;          // un periodo mayor de CORTE veces la pausa es un rearranque, no un tick

/**
 * Lee el volcado del monitor serie y se queda con las lineas «p».
 * @param {string} ruta - Fichero de texto (UTF-8, o UTF-16 si lo guardó la redirección de PowerShell).
 * @returns {{inicio:number, trabajo:number, pausa:number}[]} Las entradas en el orden del fichero.
 */
function _volcado(ruta) {
  const b = fs.readFileSync(ruta);
  const texto = (b[0] === 0xFF && b[1] === 0xFE) ? b.toString('utf16le') : b.toString('utf8');
  const entradas = [];
  for (const l of texto.split(/\r?\n/)) {
    const m = LINEA.exec(l.replace(/^\uFEFF/, '').trim());
    if (m) entradas.push({ inicio: Number(m[1]), trabajo: Number(m[2]), pausa: Number(m[3]) });
  }
  return entradas;
}

/**
 * Metricas de la tabla de F8-I08. Las pausas y los trabajos se toman de la entrada i: la pausa
 * impresa al final del tick i es la que rige el periodo i -> i+1.
 * @param {Array} entradas - Las entradas del volcado.
 * @returns {?Object} null si no hay periodos medibles; si hay, las metricas de la tabla.
 */
function _metricas(entradas) {
  const periodos = [], pausas = [], trabajos = [];
  let cortes = 0;
  for (let i = DESCARTAR; i + 1 < entradas.length; i++) {
    const periodo = ((entradas[i + 1].inicio - entradas[i].inicio) >>> 0) / 1000;  // ms
    if (periodo > CORTE * entradas[i].pausa) { cortes++; continue; }   // rearranque: fuera
    periodos.push(periodo);
    pausas.push(entradas[i].pausa);
    trabajos.push(entradas[i].trabajo / 1000);                         // ms
  }
  const n = periodos.length;
  if (n === 0) return null;
  const media = periodos.reduce((a, b) => a + b, 0) / n;
  const jitter = Math.sqrt(periodos.reduce((a, p) => a + (p - media) * (p - media), 0) / n);
  const pausaMedia = pausas.reduce((a, b) => a + b, 0) / n;
  const desvio = periodos.reduce((a, p, i) => a + (p - pausas[i]), 0) / n;
  const span = periodos.reduce((a, b) => a + b, 0);
  const sumaPausas = pausas.reduce((a, b) => a + b, 0);
  return {
    n: n,
    cortes: cortes,
    pausaMedia: pausaMedia,
    media: media,
    jitter: jitter,
    min: Math.min.apply(null, periodos),
    max: Math.max.apply(null, periodos),
    desvio: desvio,
    error: desvio / pausaMedia * 100,
    deriva: (span - sumaPausas) / sumaPausas * 100,
    sobrepasos: trabajos.filter((t, i) => t > pausas[i]).length,
    trabajoMedio: trabajos.reduce((a, b) => a + b, 0) / n
  };
}

const firmado = (v, dec) => (v >= 0 ? '+' : '') + v.toFixed(dec);

/**
 * Compara y escribe el informe; devuelve el código de salida.
 * @param {string[]} args - [volcado.txt].
 * @returns {number} Código de salida (0 hay medida, 1 sin lineas «p», 2 uso o lectura).
 */
function _principal(args) {
  if (args.length !== 1) {
    console.log('Uso: node metricasTiempo.js <volcado.txt>');
    return 2;
  }
  let entradas;
  try { entradas = _volcado(args[0]); }
  catch (e) { console.log('No se puede leer el volcado: ' + e.message); return 2; }
  if (entradas.length === 0) {
    console.log('No hay lineas «p» en el volcado: ¿esta compilado con GW_MEDIR_TIEMPOS ' +
      '(entornos tiempos-mega / tiempos-esp32)?');
    return 1;
  }
  const m = _metricas(entradas);
  console.log('Volcado: ' + entradas.length + ' ticks leidos (lineas «p»).');
  if (!m) { console.log('Medida insuficiente: menos de ' + (DESCARTAR + 2) + ' ticks.'); return 1; }
  console.log('Periodos medidos: ' + m.n + ' (' + DESCARTAR + ' ticks iniciales descartados' +
    (m.cortes ? ', ' + m.cortes + (m.cortes === 1 ? ' corte' : ' cortes') + ' por rearranque' : '') + ').');
  console.log('Pausa media aplicada por el aparato: ' + m.pausaMedia.toFixed(1) + ' ms');
  console.log('Periodo medio: ' + m.media.toFixed(2) + ' ms · Jitter: ' + m.jitter.toFixed(2) +
    ' ms · Min/Max: ' + m.min.toFixed(1) + '/' + m.max.toFixed(1) + ' ms');
  console.log('Desvio medio: ' + firmado(m.desvio, 2) + ' ms · Error medio: ' +
    firmado(m.error, 2) + ' % · Deriva: ' + firmado(m.deriva, 2) + ' %');
  console.log('Sobrepasos: ' + m.sobrepasos + ' · Trabajo medio: ' + m.trabajoMedio.toFixed(2) + ' ms');
  return 0;
}

if (require.main === module) process.exit(_principal(process.argv.slice(2)));

module.exports = { _volcado: _volcado, _metricas: _metricas };
