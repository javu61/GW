// pruebas/compararTraza.js — F6-I16: la traza de equivalencia simulador/aparato.
// ================================================================================================
// PROPÓSITO
//   Compara la referencia del simulador (pruebas/traza_parachute.json, la genera el flujo de
//   equivalenciaGWC.js con la semilla 6699) con el volcado del aparato (las líneas «t <bits>» que
//   imprimen los entornos traza-mega y traza-esp32 por el puerto serie). Sustituye a
//   compararTraza.py: solo necesita Node.js, que el proyecto ya exige.
//
// USO
//   node pruebas\compararTraza.js pruebas\traza_parachute.json volcado.txt
//   pruebas\CompararTraza.bat pruebas\traza_parachute.json volcado.txt     (igual, con el .bat)
//   El volcado puede ser la salida completa del monitor serie: solo cuentan las líneas «t <bits>»
//   (número de tick, espacio y un 0/1 por segmento). Código de salida: 0 si las dos partidas son
//   iguales tick a tick, 1 si no, 2 si el uso es incorrecto o no se puede leer un fichero.
//
// FUNCIONES
//   _volcado    Lee el volcado y devuelve [{tick, bits}] con las líneas válidas.
//   _principal  Compara y escribe el informe; devuelve el código de salida.
// ================================================================================================
'use strict';
const fs = require('fs');

const LINEA = /^(\d+) ([01]+)$/;

/**
 * Lee el volcado del monitor serie y se queda con las líneas «tick bits».
 * @param {string} ruta - Fichero de texto (UTF-8, o UTF-16 si lo guardó la redirección de PowerShell).
 * @returns {{tick:number, bits:string}[]} Los ticks en el orden del fichero.
 */
function _volcado(ruta) {
  let b = fs.readFileSync(ruta);
  const texto = (b[0] === 0xFF && b[1] === 0xFE) ? b.toString('utf16le') : b.toString('utf8');
  const ticks = [];
  for (const l of texto.split(/\r?\n/)) {
    const m = LINEA.exec(l.replace(/^\uFEFF/, '').trim());
    if (m) ticks.push({ tick: Number(m[1]), bits: m[2] });
  }
  return ticks;
}

/**
 * Compara la referencia con el volcado y escribe el informe por consola.
 * @param {string[]} args - [referencia.json, volcado.txt].
 * @returns {number} Código de salida (0 igual, 1 distinta, 2 uso o lectura incorrectos).
 */
function _principal(args) {
  if (args.length !== 2) {
    console.log('Uso: node compararTraza.js <referencia.json> <volcado.txt>');
    return 2;
  }
  let ref, aparato;
  try {
    ref = JSON.parse(fs.readFileSync(args[0], 'utf8').replace(/^\uFEFF/, ''));
    aparato = _volcado(args[1]);
  } catch (e) {
    console.log('No se puede leer un fichero: ' + e.message);
    return 2;
  }
  const partida = ref.partida || [];
  console.log('Referencia: ' + partida.length + ' ticks (semilla ' + (ref.semilla ?? '?') + '), ' +
    (partida.length ? partida[0].length : 0) + ' segmentos.');
  console.log('Aparato: ' + aparato.length + ' ticks.');

  let fallos = 0;
  if (aparato.some((x, i) => x.tick !== i) || aparato.length < partida.length) {
    if (aparato.some((x, i) => x.tick !== i))
      console.log('AVISO: los índices del volcado no son 0..' + (partida.length - 1) + ' seguidos.');
    if (aparato.some((x, i) => x.tick !== i)) fallos++;
  }

  const n = Math.min(partida.length, aparato.length);
  let primera = -1;
  for (let t = 0; t < n; t++) if (aparato[t].bits !== partida[t]) { primera = t; break; }
  if (primera >= 0) {
    console.log('DIFIERE desde el tick ' + primera + ':');
    console.log('  simulador: ' + partida[primera]);
    console.log('  aparato:   ' + aparato[primera].bits);
    const a = partida[primera], b = aparato[primera].bits;
    for (let i = 0; i < Math.min(a.length, b.length); i++)
      if (a[i] !== b[i]) {
        console.log('  primer segmento distinto: ' + i + ' (simulador=' + a[i] + ', aparato=' + b[i] + ')');
        break;
      }
    fallos++;
  }
  if (partida.length !== aparato.length) {
    console.log('AVISO: longitudes distintas (' + partida.length + ' simulador, ' + aparato.length + ' aparato).');
    fallos++;
  }

  if (fallos === 0 && partida.length > 0) {
    console.log('IGUAL tick a tick: la partida del aparato equivale a la del simulador.');
    return 0;
  }
  console.log('TRAZA DISTINTA: revisa las diferencias de arriba.');
  return 1;
}

process.exit(_principal(process.argv.slice(2)));
