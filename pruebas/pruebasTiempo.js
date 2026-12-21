// pruebas/pruebasTiempo.js — F8-I08: medida del periodo real del simulador
// ================================================================================================
// PROPÓSITO
//   Reproduce con una prueba el fallo de F8-I08 antes de corregirlo: el simulador programa el
//   siguiente tick con setTimeout(_tick, pausaVig) DESPUÉS del trabajo, así que el periodo real
//   es trabajo + pausa (de fin a inicio) y no la pausa (de inicio a inicio, como el firmware).
//   Mide con el RELOJ REAL y el cartucho de pruebas, sin sustituir el reloj: envuelve
//   window.setTimeout solo para REGISTRAR cada programación de _tick (cuándo se arma y cuándo
//   salta) y deja que el temporizador original haga su trabajo. El código de producción no se
//   toca, así que medir no cambia lo que se mide.
//
//   De cada tick registra: su inicio real (salto del temporizador), el instante en que se armó
//   el temporizador que lo lanzó (fin del trabajo del tick anterior) y la pausa pedida. Con
//   ellos sale la tabla de F8-I08: periodo (pausa declarada), carga, medio, jitter, deriva
//   acumulada y sobrepasos.
//
// PRUEBAS (grupo «tiempos»)
//   TI medida       N periodos con reloj real: medio, jitter, mín/máx, deriva, sobrepasos y
//                   trabajo medio. La fila es INFORMATIVA (siempre OK): es la línea base.
//   TI criterio     Error medio del periodo dentro del 2 % de la pausa (margen de CONSOLA de
//                   F8-I08: red de regresión, no referencia metrológica; la latencia del
//                   setTimeout del navegador no se puede eliminar por JS). ANTES de la
//                   corrección falla (el periodo es trabajo + pausa); DESPUÉS pasa. Es la red
//                   de regresión del arreglo.
//
// USO
//   Pestaña «Pruebas» (generadorGW.html por servidor local con GW_DEBUG) o, en consola:
//     pruebas\Lanzar.bat tiempos
//   Opciones: TICKS=n (periodos a medir, defecto 120). GRABAR=fichero guarda la medida en crudo
//   (Pruebas.datos.tiempos) para compararla con la de después de corregir.
//   Necesita el GWI de pruebas cargado (el lanzador lo carga: setup2.json + cartucho_GWI.zip).
//   La partida del cartucho de pruebas termina sola sin input (fin por muertes): cuando termina,
//   la prueba rearranca y continua, descartando los 5 ticks iniciales de CADA partida (arranque
//   y CLS) y sin contar periodos que crucen entre partidas. Se detiene al llegar a N periodos o
//   al tope de seguridad.
//
// FUNCIONES
//   _metricas       Métricas de la tabla a partir de los ticks registrados y sus cortes.
//   _pruebaTiempos  Monta la medición, arranca la partida y devuelve las dos filas TI.
// =============================================================================================
'use strict';

(function () {
  if (typeof Pruebas === 'undefined') return;     // en Node solo cuenta el lanzador del final
  const U = Pruebas.util;

  const DESCARTAR = 5;       // ticks iniciales fuera de la medida en cada partida (arranque y CLS)
  const TOLERANCIA = 2;      // % de error medio admitido: margen de consola de F8-I08 (ver TI criterio)
  const ESPERA_MAX = 240000; // tope de seguridad de la espera (ms)
  const REARRANCASES_MAX = 20;

  /**
   * Métricas de la tabla de F8-I08 a partir de los ticks registrados.
   * @param {Array<{ini:number, prog:number, pausa:number, vig:number}>} reg - Una entrada por tick
   *        lanzado por el temporizador: ini = inicio real del tick; prog = instante en que se
   *        armó el temporizador que LO lanzó (fin del trabajo del tick anterior); pausa = espera
   *        pedida al armarlo; vig = pausa declarada vigente al saltar. El trabajo del tick i es
   *        reg[i+1].prog - reg[i].ini y la pausa que rige el periodo i → i+1 es reg[i+1].vig.
   * @param {number[]} cortes - Índices de reg en que empieza una partida nueva (rearranques).
   * @param {number} descartar - Ticks iniciales a dejar fuera de cada partida.
   * @returns {Object} Métricas: n, partidas, media, jitter, min, max, desvio, error, deriva,
   *          sobrepasos, trabajoMedio, pausaMedia.
   */
  function _metricas(reg, cortes, descartar) {
    const periodos = [], desvios = [], trabajos = [], pausas = [];
    const marcas = [0].concat(cortes || [], [reg.length]);
    for (let s = 0; s + 1 < marcas.length; s++) {
      const d = reg.slice(marcas[s] + descartar, marcas[s + 1]);
      for (let i = 0; i + 1 < d.length; i++) {
        periodos.push(d[i + 1].ini - d[i].ini);
        pausas.push(d[i + 1].vig);
        desvios.push(periodos[i] - d[i + 1].vig);
        trabajos.push(d[i + 1].prog - d[i].ini);
      }
    }
    const n = periodos.length;
    const media = periodos.reduce((a, b) => a + b, 0) / n;
    const jitter = Math.sqrt(periodos.reduce((a, p) => a + (p - media) * (p - media), 0) / n);
    const pausaMedia = pausas.reduce((a, b) => a + b, 0) / pausas.length;
    const desvio = desvios.reduce((a, b) => a + b, 0) / desvios.length;
    const span = periodos.reduce((a, b) => a + b, 0);
    const sumaPausas = pausas.reduce((a, b) => a + b, 0);
    return {
      n: n,
      partidas: marcas.length - 1,
      media: media,
      jitter: jitter,
      min: Math.min.apply(null, periodos),
      max: Math.max.apply(null, periodos),
      pausaMedia: pausaMedia,
      desvio: desvio,
      error: desvio / pausaMedia * 100,
      deriva: (span - sumaPausas) / sumaPausas * 100,
      sobrepasos: trabajos.filter((t, i) => t > pausas[i]).length,
      trabajoMedio: trabajos.reduce((a, b) => a + b, 0) / trabajos.length
    };
  }

  async function _pruebaTiempos(opc) {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const N = opc.tiemposTicks || 120;
    const real = window.setTimeout;
    const reg = [], cortes = [];
    const pulsarStart = () => {
      for (const tipo of ['keydown', 'keyup'])
        document.dispatchEvent(new KeyboardEvent(tipo, { key: 'z', bubbles: true }));   // Start
    };
    // Solo REGISTRA la programación de _tick; el temporizador original marca el ritmo.
    // (Sin filtro de ms: tras F8-I08 la espera es pausa - trabajo y puede ser menor de 100.)
    window.setTimeout = (f, ms, ...a) => {
      if (f && f.name === '_tick') {
        const prog = performance.now();
        return real.call(window, () => {
          // vig = pausa DECLARADA vigente en este instante: la que rige el periodo que acaba
          // de cumplirse (antes del fix coincide con ms; después, ms = vig - trabajo).
          reg.push({ ini: performance.now(), prog: prog, pausa: ms, vig: juegoDirector.pausaVigente() });
          f();
        }, ms);
      }
      return real.call(window, f, ms, ...a);
    };
    try {
      document.getElementById('pesSimulador').click();
      pulsarStart();
      const t0 = performance.now();
      while (reg.length < N + DESCARTAR + 1 && performance.now() - t0 < ESPERA_MAX) {
        if (!juegoDirector.enMarcha()) {
          if (cortes.length >= REARRANCASES_MAX) break;
          cortes.push(reg.length);                 // la partida terminó: rearranca de nuevo
          document.getElementById('pesSimulador').click();
          pulsarStart();
        }
        await U.esperar(100);
      }
      juegoDirector.detener();
    } finally {
      window.setTimeout = real;
      const t = document.getElementById('pesPruebas');
      if (t && !t.disabled) t.click();
    }
    const m = reg.length > DESCARTAR + 2 ? _metricas(reg, cortes, DESCARTAR) : null;
    if (!m || m.n < 10) {
      ok('TI: la partida dio ticks con reloj real', false,
        'medida insuficiente: ' + reg.length + ' ticks, ' + (m ? m.n : 0) + ' periodos');
      return out;
    }
    ok('TI: medida del periodo con reloj real (carga: reposo, ' + m.n + ' periodos, ' +
      m.partidas + (m.partidas === 1 ? ' partida' : ' partidas') + ', pausa ' +
      m.pausaMedia.toFixed(0) + ' ms)',
      true, 'medio=' + m.media.toFixed(2) + ' ms · jitter=' + m.jitter.toFixed(2) +
      ' ms · mín/máx=' + m.min.toFixed(1) + '/' + m.max.toFixed(1) +
      ' ms · deriva=' + m.deriva.toFixed(2) + ' % · sobrepasos=' + m.sobrepasos +
      ' · trabajo medio=' + m.trabajoMedio.toFixed(2) + ' ms');
    ok('TI: error medio del periodo dentro del ' + TOLERANCIA + ' % (margen de consola F8-I08)',
      Math.abs(m.error) <= TOLERANCIA, 'error=' + m.error.toFixed(2) + ' % (desvio medio ' +
      m.desvio.toFixed(2) + ' ms sobre pausa ' + m.pausaMedia.toFixed(0) + ' ms)');
    Pruebas.datos.tiempos = { metricas: m, cortes: cortes, registro: reg };
    return out;
  }

  Pruebas.registrar([
    { id: 'tiempos', grupo: 'tiempos', nombre: 'TI periodo real del simulador',
      necesita: 'gwi', destructiva: true, ejecutar: _pruebaTiempos }
  ]);
})();

if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module)
  require('./lanzador.js').lanzar('tiempos');
