'use strict';

// baseGenerador.js
// ====================================================================================================
// PROPÓSITO
//   La pestaña «Generador» (F6-I03): prepara la generación de lo que necesita
//   cada sistema de destino. La ficha trae los selectores de Destino (Mega /
//   ESP), Etapa (Prueba / Completa) y GWC (GWC / h, solo editable con la
//   etapa Prueba; con Completa queda fijo en GWC); el botón «Generar» vive
//   en la barra superior, como en el resto de pestañas.
//
// EL GENERADOR EMPAQUETA (F6-I03, corrección de rumbo)
//   Mega + Prueba: la primera prueba del Mega (F6-I02) como UN ÚNICO ZIP.
//   El selector GWC decide cómo viajan los datos del cartucho (F6-I03):
//   'h' los genera como include/gwc.h (la vía recomendada para el Mega) y
//   'GWC' incluye el GWC completo como fichero binario data/gwc.gwc.
//   El Generador NO escribe código: EMPAQUETA la plantilla elegida con los
//   selectores (un proyecto PlatformIO que vive en la carpeta plantillas/
//   del repositorio, escrito y probado aparte) y le añade los DATOS del
//   cartucho, con nombres fijos para que el programa no cambie:
//     - include/gwc.h: el GWC completo como const uint8_t GWC[] PROGMEM
//       (la vía recomendada para el Mega, F6-I02), SIN el bloque del fondo
//       (la prueba va con fondo liso).
//     - include/config.h: lo que cambia de un cartucho a otro: la Secuencia
//       como constante, sus ticks, la pausa y la pantalla (ID y rotación).
//   El ZIP lo construye y descarga basePack (guardarPACK), con el nombre
//   <cartucho>_<carpeta de la plantilla>.zip (p. ej. <cartucho>_mega_prueba_h);
//   el identificador del cartucho solo va en el nombre del paquete.
//
// LAS PLANTILLAS (carpetas de plantillas/, tabla de F6-I03)
//   plantillas/mega_prueba_h    plantillas/mega_prueba_GWC
//   plantillas/mega_completa
//   plantillas/esp32_prueba_h   plantillas/esp32_prueba_GWC
//   plantillas/esp32_completa
//   La tabla PLANTILLAS de este módulo dice, para cada combinación, su
//   carpeta y los ficheros que se piden por fetch y van al ZIP tal cual
//   (sin manifiesto: las plantillas no cambian y la tabla es su lista,
//   siempre de acuerdo con lo que hay en plantillas/). Una combinación
//   aún sin contenido avisa «Nada que generar en este momento: <Destino>
//   + <Etapa> (<formato>)» con su motivo, y no genera nada.
//
// SEPARACIÓN
//   El GWC lo monta baseDescomponer.prepararGWC (las mismas comprobaciones
//   que «Generar GWI+GWC», sin estampar nada en el par del Editor); aquí
//   solo se le da forma de ficheros de datos C y se empaqueta con
//   basePack. La ficha se construye UNA vez y conserva la selección entre
//   visitas. Como las plantillas se leen por URL, index.html ha de abrirse
//   por servidor local (http), igual que para las pruebas; abierto con
//   doble clic (file://) el fetch falla y se avisa de ello.
//
// FUNCIONES
//  Pantalla
//    pintar     Construye la ficha (la primera vez) y cablea el botón.
//  Lectura
//    estado     La selección vigente { destino, etapa } (null sin ficha).
//  Generación
//    (el botón) Empaqueta la plantilla + los datos del cartucho en un ZIP.
//  Internas
//    _crearElemento   _campo     _lleno    _identificador  _combinacion
//    _ajustaGWC       _plantillaDe    _textoH    _textoConfig
//    _alGenerar
// ====================================================================================================

const baseGenerador = (function () {

  let raiz = null;          // la ficha, construida una vez
  let selDestino = null;    // el select de destino
  let selEtapa = null;      // el select de etapa
  let selGWC = null;        // el select del formato de los datos (GWC / h)
  let nota = null;          // la línea informativa de la ficha

  const DESTINOS = [['mega', 'Mega'], ['esp', 'ESP']];
  const ETAPAS = [['prueba', 'Prueba'], ['completa', 'Completa']];
  // El formato de los datos del cartucho (F6-I03): con la etapa Prueba se
  // elige entre el GWC completo (binario) y el .h para su carga directa;
  // con la etapa Completa el valor es fijo GWC.
  const FORMATOS = [['GWC', 'GWC'], ['h', 'h']];

  /**
   * Crea un elemento con clase y texto opcionales.
   * @param {string} etiqueta - Nombre de la etiqueta.
   * @param {string} [clase] - Clase CSS.
   * @param {string} [texto] - Texto a poner como contenido.
   * @returns {HTMLElement} El elemento creado.
   */
  function _crearElemento(etiqueta, clase, texto) {
    const e = document.createElement(etiqueta);
    if (clase) e.className = clase;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  /**
   * Añade una fila «caption + control (+ nota)» a la rejilla.
   * @param {HTMLElement} padre - Elemento donde se añade la fila.
   * @param {string} caption - Texto de la etiqueta.
   * @param {HTMLElement} control - Control (select).
   * @param {string} [notaTexto] - Nota opcional junto al control.
   * @returns {void}
   */
  function _campo(padre, caption, control, notaTexto) {
    padre.appendChild(_crearElemento('div', 'fichaCaption', caption));
    const celda = _crearElemento('div', 'fichaCampo');
    celda.appendChild(control);
    if (notaTexto) celda.appendChild(_crearElemento('span', 'fichaNota', notaTexto));
    padre.appendChild(celda);
  }

  /**
   * Llena un select con las opciones [valor, texto].
   * @param {HTMLSelectElement} select - El select a llenar.
   * @param {Array<string[]>} opciones - Pares valor/texto.
   * @returns {void}
   */
  function _lleno(select, opciones) {
    for (const [valor, texto] of opciones) {
      const o = document.createElement('option');
      o.value = valor;
      o.textContent = texto;
      select.appendChild(o);
    }
  }

  /**
   * El nombre del cartucho como identificador C: letras, dígitos y
   * subrayado (los espacios y el resto, a subrayado).
   * @param {string} nombre - El nombre del cartucho.
   * @returns {string} El identificador saneado (nunca vacío).
   */
  function _identificador(nombre) {
    const id = String(nombre || '').replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '').replace(/_{2,}/g, '_');
    return id || 'cartucho';
  }

  /**
   * El GWC como include/gwc.h: array PROGMEM + su tamaño (F6-I02). Nombre
   * FIJO (F6-I03): el cartucho solo se menciona en los comentarios.
   * @param {Object} p - Lo que devuelve baseDescomponer.prepararGWC.
   * @param {string} id - Identificador C del cartucho.
   * @returns {string} El texto del gwc.h.
   */
  function _textoH(p, id) {
    const gwc = p.gwc;
    const lineas = [];
    lineas.push('// GWC de prueba para el Mega (F6-I02), generado por el Designer (F6-I03).');
    lineas.push('// Cartucho: ' + (p.json.nombre || id) + ' (identificador ' + id + ').');
    lineas.push('// CRC ' + gwc.codigo + ' - ' + gwc.nSprites + ' sprite(s) - ' +
      gwc.nSegmentos + ' segmento(s) - ' + gwc.bytes.length + ' bytes.');
    lineas.push('// Sin el bloque del fondo: la prueba del Mega va con fondo liso (F6-I02).');
    lineas.push('');
    lineas.push('#include <avr/pgmspace.h>');
    lineas.push('');
    lineas.push('#define GWC_TAM ' + gwc.bytes.length);
    lineas.push('');
    lineas.push('const uint8_t GWC[] PROGMEM = {');
    const bytes = gwc.bytes;
    for (let i = 0; i < bytes.length; i += 12) {
      const fila = [];
      for (let j = i; j < Math.min(i + 12, bytes.length); j++) {
        fila.push('0x' + bytes[j].toString(16).padStart(2, '0').toUpperCase());
      }
      lineas.push('  ' + fila.join(', ') + (i + 12 < bytes.length ? ',' : ''));
    }
    lineas.push('};');
    return lineas.join('\n') + '\n';
  }

  /**
   * Los datos que cambian de un cartucho a otro, como include/config.h:
   * la Secuencia (constante), sus ticks, la pausa y la pantalla (F6-I03).
   * @param {Object} p - Lo que devuelve baseDescomponer.prepararGWC.
   * @param {string} id - Identificador C del cartucho.
   * @returns {string} El texto del config.h.
   */
  function _textoConfig(p, id) {
    const secuencia = (p.secuencia.length > 0) ? p.secuencia : [0];
    const lineas = [];
    lineas.push('// Configuracion de la prueba del Mega (F6-I02), generada por el Designer (F6-I03).');
    lineas.push('// Cartucho: ' + (p.json.nombre || id) + ' (identificador ' + id + ').');
    lineas.push('');
    lineas.push('// ---------- La Secuencia del cartucho (F6-I02: constante) ----------');
    lineas.push('// Indices de SEGMENTO del GWC, en el orden de la Secuencia.');
    lineas.push('const uint8_t SECUENCIA[] = { ' + secuencia.join(', ') + ' };');
    lineas.push('const uint8_t SECUENCIA_N = ' + p.secuencia.length + ';');
    lineas.push('const uint8_t TICKS = ' + Math.max(1, Math.min(255, p.ticks)) + ';            // iteraciones por paso de la Secuencia');
    lineas.push('const uint16_t PAUSA_MS = 500;    // pausa entre iteraciones (F6-I02)');
    lineas.push('');
    lineas.push('// ---------- La pantalla del Mega (F6-I04) ----------');
    lineas.push('// El shield de la prueba devuelve 0x1601, que la biblioteca no soporta, y se usa');
    lineas.push('// 0x1602, el de su familia con init (probado en el sketch pantalla_id). Con otro');
    lineas.push('// shield, pon aqui su ID (0 = usar el que devuelva readID()).');
    lineas.push('const uint16_t ID_PANTALLA = 0x1602;');
    lineas.push('const uint8_t ROTACION = ' + (p.pantalla.ancho > p.pantalla.alto ? 1 : 0) +
      ';        // apaisada (1/3) o vertical (0/2)');
    return lineas.join('\n') + '\n';
  }

  /**
   * Los textos de los selectores para una combinación (p. ej. «ESP + Completa»).
   * @param {string} destino - Valor del selector de destino ('mega'/'esp').
   * @param {string} etapa - Valor del selector de etapa ('prueba'/'completa').
   * @returns {string} La combinación con SUS textos.
   */
  function _combinacion(destino, etapa, formato) {
    const d = DESTINOS.find(par => par[0] === destino);
    const e = ETAPAS.find(par => par[0] === etapa);
    return (d ? d[1] : String(destino)) + ' + ' + (e ? e[1] : String(etapa)) +
      (formato ? ' (' + formato + ')' : '');
  }

  // LA TABLA DE PLANTILLAS (F6-I03): la clave es destino|etapa|formato y
  // cada entrada trae la carpeta de plantillas/ y, o la lista de sus
  // ficheros (se piden por fetch y van al ZIP tal cual), o el motivo por
  // el que la combinación aún no tiene contenido. Sin manifiestos: las
  // plantillas no cambian y esta tabla es su lista de ficheros.
  const PLANTILLAS = {
    'mega|prueba|h':     { carpeta: 'plantillas/mega_prueba_h',
                           ficheros: ['platformio.ini', 'src/main.cpp'] },
    'mega|prueba|GWC':   { carpeta: 'plantillas/mega_prueba_GWC',
                           motivo: 'falta el programa que lee el GWC completo (desde la particion de datos o el serie), llega mas adelante' },
    'mega|completa|GWC': { carpeta: 'plantillas/mega_completa',
                           motivo: 'el juego entero llega en una iteracion de la Fase 6' },
    'esp|prueba|h':      { carpeta: 'plantillas/esp32_prueba_h',
                           motivo: 'el Bloque 5 del fondo en su formato definitivo (F6-I91) y el programa del ESP32' },
    'esp|prueba|GWC':    { carpeta: 'plantillas/esp32_prueba_GWC',
                           motivo: 'el Bloque 5 del fondo (F6-I91) y el programa del ESP32 que lea el GWC desde su particion' },
    'esp|completa|GWC':  { carpeta: 'plantillas/esp32_completa',
                           motivo: 'el Bloque 5 del fondo (F6-I91) y el juego entero' }
  };

  /**
   * La entrada de la tabla de plantillas para una combinación (F6-I03).
   * @param {string} destino - Valor del selector de destino ('mega'/'esp').
   * @param {string} etapa - Valor del selector de etapa ('prueba'/'completa').
   * @param {string} formato - Valor del selector de GWC ('GWC'/'h').
   * @returns {Object|null} { carpeta, ficheros } o { carpeta, motivo }, o
   *          null si la combinación no está en la tabla.
   */
  function _plantillaDe(destino, etapa, formato) {
    return PLANTILLAS[destino + '|' + etapa + '|' + formato] || null;
  }

  /**
   * El clic del botón «Generar» (F6-I03): el Generador EMPAQUETA, no escribe
   * código. Consulta la tabla de plantillas; si la combinación no tiene
   * contenido, avisa y no genera nada; si lo tiene, monta el GWC
   * (prepararGWC), lee los ficheros de la plantilla, añade los datos del
   * cartucho (include/gwc.h o data/gwc.gwc, más include/config.h) y
   * descarga todo como un único ZIP (basePack.guardarPACK).
   * @returns {Promise<void>}
   */
  async function _alGenerar() {
    if (!nota) return;
    const destino = selDestino ? selDestino.value : null;
    const etapa = selEtapa ? selEtapa.value : null;
    const formato = (etapa === 'completa') ? 'GWC' : (selGWC ? selGWC.value : 'h');
    const plantilla = _plantillaDe(destino, etapa, formato);
    // Sin plantilla para la combinación, o plantilla aún sin contenido:
    // aviso en la nota de la ficha y NO se genera nada (F6-I03).
    if (!plantilla || plantilla.motivo) {
      nota.textContent = 'Nada que generar en este momento: ' +
        _combinacion(destino, etapa, etapa === 'completa' ? null : formato) +
        (plantilla && plantilla.motivo ? ' (' + plantilla.motivo + ')' : '') + '.';
      return;
    }
    const carpeta = plantilla.carpeta;
    let p;
    try {
      p = baseDescomponer.prepararGWC({ conFondo: false });
    } catch (e) {
      console.error(e);
      baseDirector.avisarError('No se generó la prueba del Mega: ' + e.message);
      return;
    }
    if (!p) return;                          // cambios sin aplicar: ya se avisó
    const id = _identificador(p.json.nombre || 'cartucho');
    // Los ficheros de la plantilla, tal cual (los lista la tabla).
    const entradas = [];
    try {
      for (const ruta of (plantilla.ficheros || [])) {
        const r = await fetch(carpeta + '/' + ruta);
        if (!r.ok) throw new Error('HTTP ' + r.status + ' leyendo ' + carpeta + '/' + ruta);
        entradas.push({ nombre: ruta, contenido: new Blob([await r.text()], { type: 'text/plain' }) });
      }
    } catch (e) {
      console.error(e);
      baseDirector.avisarError('Generador: ' + e.message +
        ' (si has abierto index.html con doble clic, abrelo por el servidor local: pruebas/Servidor.bat).');
      return;
    }
    // Los DATOS del cartucho, con nombres fijos (F6-I03), según el selector
    // GWC: el .h para su carga directa (la vía del Mega) o el GWC completo
    // como binario en data/ (la vía de la partición de datos, uploadfs).
    if (formato === 'GWC') {
      entradas.push({ nombre: 'data/gwc.gwc',
        contenido: new Blob([p.gwc.bytes], { type: 'application/octet-stream' }) });
    } else {
      entradas.push({ nombre: 'include/gwc.h',
        contenido: new Blob([_textoH(p, id)], { type: 'text/plain' }) });
    }
    entradas.push({ nombre: 'include/config.h',
      contenido: new Blob([_textoConfig(p, id)], { type: 'text/plain' }) });
    const nombreBase = id + '_' + carpeta.replace('plantillas/', '');
    const tamano = await basePack.guardarPACK(entradas, nombreBase);
    baseDirector.avisar('Generado ' + basePack.nombreFichero(nombreBase) +
      ' (plantilla ' + carpeta + ', ' + tamano + ' bytes): ' + baseCartucho.estadistica(p.gwc));
    nota.textContent = 'Generado ' + basePack.nombreFichero(nombreBase) +
      ': descomprímelo y compila y carga desde esa carpeta (pio run -t upload).';
  }

  /**
   * El selector GWC solo es editable con la etapa Prueba (F6-I03): con la
   * etapa Completa queda deshabilitado y fijo en GWC.
   * @returns {void}
   */
  function _ajustaGWC() {
    if (!selGWC || !selEtapa) return;
    const completa = selEtapa.value === 'completa';
    selGWC.disabled = completa;
    if (completa) selGWC.value = 'GWC';
  }

  /**
   * Construye la ficha (la primera vez) en el contenedor y cablea el botón
   * «Generar» de la barra (F6-I04), que vive en index.html.
   * @param {HTMLElement} contenedor - El #fichaGenerador de la vista.
   * @returns {void}
   */
  function pintar(contenedor) {
    if (!contenedor) return;
    if (raiz && raiz.parentNode === contenedor) return;   // ya construida
    contenedor.innerHTML = '';
    raiz = _crearElemento('div', 'fichaSeccion');
    raiz.appendChild(_crearElemento('h3', null, 'Generador'));

    const rejilla = _crearElemento('div', 'fichaRejilla');
    selDestino = document.createElement('select');
    selDestino.id = 'genDestino';
    _lleno(selDestino, DESTINOS);
    _campo(rejilla, 'Destino', selDestino, 'El sistema para el que se genera.');
    selEtapa = document.createElement('select');
    selEtapa.id = 'genEtapa';
    _lleno(selEtapa, ETAPAS);
    _campo(rejilla, 'Etapa', selEtapa, 'Prueba: los cartuchos y el programa de la prueba. Completa: el juego entero.');
    selGWC = document.createElement('select');
    selGWC.id = 'genGWC';
    _lleno(selGWC, FORMATOS);
    selGWC.value = 'h';                     // por defecto, la vía del .h (F6-I02)
    _campo(rejilla, 'GWC', selGWC, 'Cómo viajan los datos: el .h para su carga directa o el GWC completo en data/.');
    raiz.appendChild(rejilla);

    nota = _crearElemento('p', 'fichaNota',
      'Prepara la generación para el destino, la etapa y el formato GWC elegidos. Mega + Prueba + h empaqueta la plantilla plantillas/mega_prueba_h con los datos del cartucho (F6-I03).');
    nota.id = 'genNota';
    raiz.appendChild(nota);
    contenedor.appendChild(raiz);

    const btn = document.getElementById('btnGeneradorGenerar');
    if (btn) btn.addEventListener('click', _alGenerar);
    selEtapa.addEventListener('change', _ajustaGWC);
    _ajustaGWC();
  }

  /**
   * La selección vigente de la ficha.
   * @returns {{destino:string, etapa:string}|null} Los valores, o null si la ficha no está construida.
   */
  function estado() {
    if (!selDestino || !selEtapa) return null;
    return { destino: selDestino.value, etapa: selEtapa.value,
      formato: (selEtapa.value === 'completa') ? 'GWC' : (selGWC ? selGWC.value : null) };
  }

  return {
    pintar: pintar,
    estado: estado
  };

})();
