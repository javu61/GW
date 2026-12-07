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
//   El Generador NO escribe código: EMPAQUETA la plantilla elegida (un
//   proyecto PlatformIO escrito y probado aparte) y le añade los DATOS del
//   cartucho, con nombres fijos para que el programa no cambie:
//     - include/gwc.h: el GWC completo como const uint8_t GWC[] PROGMEM
//       (la vía recomendada para el Mega, F6-I02), con o SIN el bloque del
//       fondo según el selector «Fondo» (F6-I18; por defecto, sin fondo).
//     - include/config.h: lo que cambia de un cartucho a otro: la Secuencia
//       como constante, sus ticks, la pausa y la pantalla (ID y rotación).
//   El ZIP lo construye y descarga basePack (guardarPACK), con el nombre
//   <cartucho>_<manifiesto>.zip (p. ej. <cartucho>_mega_prueba_h) (F6-I19);
//   el identificador del cartucho solo va en el nombre del paquete.
//
// LA PLANTILLA LA BUSCA EL ÍNDICE (F6-I19)
//   Pulsar Generar ya no abre selector de carpeta: el botón descarga
//   sistemas_externos/index.json (la raíz del proyecto, por URL: index.html
//   ha de abrirse con el servidor local, pruebas/Servidor.bat) y toma EL
//   PRIMERO de sus entradas que case con los CUATRO selectores vigentes
//   (Destino, Etapa, GWC y Fondo; el fondo '*' vale para cualquiera): el
//   orden del índice es autoridad, así que las entradas específicas van
//   antes que las genéricas. EL ÍNDICE ES LA ÚNICA FUENTE (F6-I19): añadir
//   una combinación o marcarla sin contenido no obliga a tocar este
//   JavaScript. Con la entrada elegida descarga su manifiesto, lo valida
//   (clave de cuatro valores, formatoGWC 'GWC1', «sinContenido» con su
//   motivo) y descarga los ficheros que lista, con rutas relativas a
//   sistemas_externos/ («destinos» los renombra al meterlos en el ZIP):
//     - Sin entrada que case: ERROR con la lista de combinaciones del índice.
//     - Con «sinContenido»: ERROR con ese texto (el manifiesto explica el
//       motivo; hoy lo llevan las vías GWC, que aún no tienen programa).
//     - Si la clave del manifiesto no cuadra con lo elegido: ERROR.
//     - Si el formatoGWC de la plantilla no es el que genera el Designer
//       (GWC1): ERROR.
//     - Si cuadra todo: empaqueta SOLO los ficheros del manifiesto más los
//       datos del cartucho, SIN el manifiesto (no hace falta para compilar).
//   La nota de la ficha es el indicativo VIVO de la combinación elegida
//   (se repinta con el cambio de los cuatro selectores) y recuerda que
//   decide el manifiesto, con estilo propio (grande y clara, estilos.css).
//
// SEPARACIÓN
//   El GWC lo monta baseDescomponer.prepararGWC (las mismas comprobaciones
//   que «Generar GWI+GWC», sin estampar nada en el par del Editor); aquí
//   solo se le da forma de ficheros de datos C y se empaqueta con
//   basePack. La ficha se construye UNA vez y conserva la selección entre
//   visitas.
//
// FUNCIONES
//  Pantalla
//    pintar     Construye la ficha (la primera vez) y cablea el botón.
//  Lectura
//    estado     La selección vigente { destino, etapa, formato, fondo } (null sin ficha).
//  Generación
//    (el botón) Busca en sistemas_externos/index.json la plantilla que case
//               con los cuatro selectores; con su manifiesto, empaqueta sus
//               ficheros + los datos del cartucho en un ZIP (async).
//  Internas
//    _crearElemento   _campo        _lleno               _identificador          _combinacion
//    _ajustaGWC       _ajustaFondo  _opcionesFondo       _textoH    _textoConfig
//    _generar         _alGenerarH   _traeJSON  _traeBytes _pintaNota
// ====================================================================================================

const baseGenerador = (function () {

  let raiz = null;          // la ficha, construida una vez
  let selDestino = null;    // el select de destino
  let selEtapa = null;      // el select de etapa
  let selGWC = null;        // el select del formato de los datos (GWC / h)
  let selFondo = null;      // el select del formato del fondo del Bloque 5 (F6-I18)
  let nota = null;          // la línea informativa de la ficha

  const DESTINOS = [['mega', 'Mega'], ['esp', 'ESP']];
  const ETAPAS = [['prueba', 'Prueba'], ['completa', 'Completa']];
  // El formato de los datos del cartucho (F6-I03): con la etapa Prueba se
  // elige entre el GWC completo (binario) y el .h para su carga directa;
  // con la etapa Completa el valor es fijo GWC.
  const FORMATOS = [['GWC', 'GWC'], ['h', 'h']];
  // El formato del Bloque 5 del fondo (F6-I18): 0 sin fondo (por defecto;
  // la prueba del Mega va con fondo liso) o 1/2/3 para forzar el formato.
  // Con destino Mega SOLO 0 o 3: el fondo del Mega viaja en paleta de 4 bits.
  const FONDOS = [['0', 'Sin fondo'], ['1', 'RGB565 crudo'],
    ['2', 'Paleta de 8 bits'], ['3', 'Paleta de 4 bits']];
  // El formato del GWC que genera este Designer (cabecera «GWC» + versión):
  // el manifiesto de la plantilla ha de declarar el mismo (F6-I03).
  const FORMATO_GWC = 'GWC1';
  // La plantilla vive en el repositorio (F6-I19): el índice y sus
  // manifiestos, por URL relativa a la raíz del proyecto.
  const RUTA_SE = 'sistemas_externos/';
  const RUTA_INDICE = RUTA_SE + 'index.json';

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
    lineas.push('// GWC de prueba para el Mega o el ESP (F6-I02), generado por el Designer (F6-I03).');
    lineas.push('// Cartucho: ' + (p.json.nombre || id) + ' (identificador ' + id + ').');
    lineas.push('// CRC ' + gwc.codigo + ' - ' + gwc.nSprites + ' sprite(s) - ' +
      gwc.nSegmentos + ' segmento(s) - ' + gwc.bytes.length + ' bytes.');
    lineas.push((gwc.bloques && gwc.bloques.fondo)
      ? '// Con el bloque del fondo (F6-I18): el Bloque 5 viaja dentro del GWC.'
      : '// Sin el bloque del fondo: la prueba del Mega va con fondo liso (F6-I02).');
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

  /**
   * Lee un JSON por URL (el índice y los manifiestos, F6-I19).
   * @param {string} ruta - La URL relativa a la raíz del proyecto.
   * @returns {Promise<Object>} El JSON leído.
   * @throws {Error} Si no se puede leer (HTTP distinto de 200) o no es JSON.
   */
  async function _traeJSON(ruta) {
    const r = await fetch(ruta);
    if (!r.ok) {
      throw new Error('no se pudo leer ' + ruta + ' (HTTP ' + r.status + ').');
    }
    return r.json();
  }

  /**
   * Lee un fichero por URL como bytes (los ficheros del manifiesto, F6-I19).
   * @param {string} ruta - La URL relativa a la raíz del proyecto.
   * @returns {Promise<Uint8Array>} El contenido del fichero.
   * @throws {Error} Si no se puede leer (HTTP distinto de 200).
   */
  async function _traeBytes(ruta) {
    const r = await fetch(ruta);
    if (!r.ok) {
      throw new Error('no se pudo leer ' + ruta + ' (HTTP ' + r.status + ').');
    }
    return new Uint8Array(await r.arrayBuffer());
  }

  /**
   * La nota de la ficha, VIVA (F6-I03): el indicativo de la combinación
   * elegida, que se repinta con el cambio de cualquiera de los cuatro
   * selectores, y recuerda quién decide la plantilla (F6-I19).
   * @returns {void}
   */
  function _pintaNota() {
    if (!nota || !selDestino || !selEtapa) return;
    const etapa = selEtapa.value;
    const formato = (etapa === 'completa') ? 'GWC' : (selGWC ? selGWC.value : 'h');
    nota.textContent = 'Pulsa Generar y se busca en sistemas_externos/index.json la ' +
      'plantilla para ' +
      _combinacion(selDestino.value, etapa, etapa === 'completa' ? null : formato) +
      '; su manifiesto decide lo que viaja en el ZIP.';
  }

  /**
   * El clic del botón «Generar» (F6-I19): el Generador EMPAQUETA, no escribe
   * código. Descarga el índice, toma EL PRIMERO que case con los cuatro
   * selectores, descarga su manifiesto, lo valida, descarga sus ficheros y
   * empaqueta todo con los datos del cartucho en un único ZIP (sin el
   * manifiesto: no hace falta para compilar). Cualquier fallo avisa y no
   * genera nada.
   * @returns {Promise<void>}
   */
  async function _generar() {
    if (!nota) return;
    const destino = selDestino ? selDestino.value : null;
    const etapa = selEtapa ? selEtapa.value : null;
    const formato = (etapa === 'completa') ? 'GWC' : (selGWC ? selGWC.value : 'h');
    const fondo = selFondo ? selFondo.value : '0';
    try {
      const indice = await _traeJSON(RUTA_INDICE);
      if (!Array.isArray(indice) || indice.length === 0) {
        throw new Error('el índice ' + RUTA_INDICE + ' no trae entradas.');
      }
      const comoTexto = (e) => _combinacion((e.destino === 'esp32') ? 'esp' : e.destino,
        e.etapa, e.etapa === 'completa' ? null : e.gwc) + ', fondo ' + e.fondo;
      // EL PRIMERO QUE CASE (F6-I19): el orden del índice es autoridad, y el
      // '*' del fondo vale para cualquiera.
      const entrada = indice.find((e) => {
        const d = (e && e.destino === 'esp32') ? 'esp' : (e && e.destino);
        const g = (e && e.etapa === 'completa') ? 'GWC' : (e && e.gwc);
        return d === destino && e && e.etapa === etapa && g === formato &&
          (!e.fondo || e.fondo === '*' || String(e.fondo) === fondo);
      });
      if (!entrada) {
        throw new Error('no hay plantilla para ' +
          _combinacion(destino, etapa, etapa === 'completa' ? null : formato) +
          ' con fondo ' + fondo + '. Las combinaciones del índice son: ' +
          indice.map(comoTexto).join('; ') + '.');
      }
      const man = await _traeJSON(RUTA_SE + entrada.fichero);
      // El manifiesto habla el idioma de las placas (el ESP es esp32) y de
      // la versión del GWC; la pestaña, el de sus selectores.
      const manDestino = (man.destino === 'esp32') ? 'esp' : man.destino;
      const manFormato = (man.etapa === 'completa') ? 'GWC' : man.gwc;
      if (manDestino !== destino || man.etapa !== etapa || manFormato !== formato) {
        throw new Error('la plantilla «' + entrada.fichero + '» no coincide: su manifiesto declara ' +
          _combinacion(manDestino, man.etapa, etapa === 'completa' ? null : manFormato) +
          ' y has elegido ' + _combinacion(destino, etapa, etapa === 'completa' ? null : formato) + '.');
      }
      // «sinContenido» marca una plantilla mantenida pero aún sin programa:
      // el VALOR del campo es el motivo (F6-I03).
      if (man.sinContenido) {
        throw new Error('la plantilla «' + entrada.fichero + '» está sin contenido: ' +
          (typeof man.sinContenido === 'string'
            ? man.sinContenido
            : (man.motivo || 'el manifiesto no da el motivo.')));
      }
      if (man.formatoGWC !== FORMATO_GWC) {
        throw new Error('la plantilla trabaja con el formato de GWC ' +
          man.formatoGWC + ' y el Designer genera ' + FORMATO_GWC + '.');
      }
      const listados = Array.isArray(man.ficheros) ? man.ficheros : [];
      if (listados.length === 0) {
        throw new Error('el manifiesto «' + entrada.fichero + '» no lista ficheros (ficheros).');
      }
      // Los ficheros de la plantilla, por URL relativa a sistemas_externos/;
      // «destinos» renombra al meterlos en el ZIP (opcional, F6-I19).
      const renombres = (man.destinos && typeof man.destinos === 'object') ? man.destinos : {};
      const entradas = [];
      for (const ruta of listados) {
        entradas.push({
          nombre: renombres[ruta] || ruta,
          contenido: await _traeBytes(RUTA_SE + ruta)
        });
      }
      // Los DATOS del cartucho, con nombres fijos (F6-I03), según el selector
      // GWC: el .h para su carga directa (la vía del Mega) o el GWC completo
      // como binario en data/ (la vía de la partición de datos, uploadfs).
      let p;
      try {
        p = baseDescomponer.prepararGWC(_opcionesFondo());
      } catch (e) {
        console.error(e);
        baseDirector.avisarError('No se generó el cartucho: ' + e.message);
        return;
      }
      if (!p) return;                          // cambios sin aplicar: ya se avisó
      const id = _identificador(p.json.nombre || 'cartucho');
      if (formato === 'GWC') {
        entradas.push({
          nombre: 'data/gwc.gwc',
          contenido: new Blob([p.gwc.bytes], { type: 'application/octet-stream' })
        });
      } else {
        entradas.push({
          nombre: 'include/gwc.h',
          contenido: new Blob([_textoH(p, id)], { type: 'text/plain' })
        });
      }
      entradas.push({
        nombre: 'include/config.h',
        contenido: new Blob([_textoConfig(p, id)], { type: 'text/plain' })
      });
      const nombreBase = id + '_' + String(entrada.fichero).replace(/\.json$/i, '');
      const tamano = await basePack.guardarPACK(entradas, nombreBase);
      baseDirector.avisar('Generado ' + basePack.nombreFichero(nombreBase) +
        ' (plantilla ' + entrada.fichero + ', ' + tamano + ' bytes): ' +
        baseCartucho.estadistica(p.gwc));
      nota.textContent = 'Generado ' + basePack.nombreFichero(nombreBase) +
        ': descomprímelo en sistemas_externos_fuentes y compila y carga desde ahí (pio run -t upload).';
    } catch (e) {
      console.error(e);
      // Con index.html abierto por doble clic (file://) el fetch del índice
      // no funciona: se avisa de que toca servidor local.
      const pista = (location.protocol === 'file:')
        ? ' index.html ha de abrirse con el servidor local (pruebas/Servidor.bat): la plantilla se lee por URL.'
        : '';
      baseDirector.avisarError('Generador: ' + (e && e.message ? e.message : String(e)) + pista);
    }
  }

  /**
   * El clic del botón «Generar .h» (F6-I16): el Generador crea el fichero
   * gwc.h del cartucho en memoria y lo descarga, SIN tocar la plantilla ni
   * empaquetar nada. Si no hay cartucho en memoria, avisa y no genera nada.
   * Usa los mismos datos que el ZIP del Generador (F6-I17).
   * @returns {void}
   */
  function _alGenerarH() {
    let p;
    try {
      p = baseDescomponer.prepararGWC(_opcionesFondo());
    } catch (e) {
      console.error(e);
      baseDirector.avisarError('No se generó el gwc.h: ' + e.message);
      return;
    }
    if (!p) return;                          // cambios sin aplicar: ya se avisó
    const id = _identificador(p.json.nombre || 'cartucho');
    basePack.descargarBlob(
      new Blob([_textoH(p, id)], { type: 'text/plain' }), 'gwc.h');
    baseDirector.avisar('Generado gwc.h: ' + baseCartucho.estadistica(p.gwc));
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
   * El selector del fondo sigue al destino (F6-I18): con destino Mega el
   * fondo SOLO puede ser «Sin fondo» o paleta de 4 bits (formato 3, el
   * que el Mega lee), así que las opciones 1 y 2 se deshabilitan y, si
   * estaba elegida una de ellas, se cae a 3. Con destino ESP quedan todas.
   * @returns {void}
   */
  function _ajustaFondo() {
    if (!selFondo || !selDestino) return;
    const mega = selDestino.value === 'mega';
    for (const o of selFondo.options) {
      o.disabled = mega && (o.value === '1' || o.value === '2');
    }
    if (mega && selFondo.value !== '0' && selFondo.value !== '3') {
      selFondo.value = '3';
    }
  }

  /**
   * Las opciones del fondo para prepararGWC (F6-I18): el valor del
   * selector «Fondo» («0»: sin fondo; «1», «2» o «3»: con fondo y su
   * formato forzado; sin selector: sin fondo, el comportamiento previo).
   * @returns {{conFondo:boolean, formatoFondo:(number|undefined)}} Las
   *          opciones para baseDescomponer.prepararGWC.
   */
  function _opcionesFondo() {
    const fondo = selFondo ? selFondo.value : '0';
    return (fondo === '0')
      ? { conFondo: false }
      : { conFondo: true, formatoFondo: Number(fondo) };
  }

  /**
   * Construye la ficha (la primera vez) en el contenedor y cablea el botón
   * «Generar» de la barra (F6-I04) y el input de carpeta (F6-I03), que
   * viven en index.html.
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
    selFondo = document.createElement('select');
    selFondo.id = 'genFondo';
    _lleno(selFondo, FONDOS);
    selFondo.value = '0';                   // por defecto, sin fondo (F6-I18)
    _campo(rejilla, 'Fondo', selFondo, 'El bloque 5 del fondo: sin fondo, RGB565 crudo (1), paleta de 8 bits (2) o paleta de 4 bits (3). Con destino Mega solo sin fondo o 3.');
    raiz.appendChild(rejilla);

    nota = _crearElemento('p', 'fichaNota', '');
    nota.id = 'genNota';
    raiz.appendChild(nota);
    contenedor.appendChild(raiz);

    const btn = document.getElementById('btnGeneradorGenerar');
    if (btn) btn.addEventListener('click', _generar);
    const btnH = document.getElementById('btnGeneradorH');
    if (btnH) btnH.addEventListener('click', _alGenerarH);

    // La nota es VIVA (F6-I03): sigue a los cuatro selectores.
    selDestino.addEventListener('change', () => { _ajustaFondo(); _pintaNota(); });
    selGWC.addEventListener('change', _pintaNota);
    selFondo.addEventListener('change', _pintaNota);
    selEtapa.addEventListener('change', () => { _ajustaGWC(); _pintaNota(); });
    _ajustaGWC();
    _ajustaFondo();
    _pintaNota();
  }

  /**
   * La selección vigente de la ficha.
   * @returns {{destino:string, etapa:string}|null} Los valores, o null si la ficha no está construida.
   */
  function estado() {
    if (!selDestino || !selEtapa) return null;
    return {
      destino: selDestino.value, etapa: selEtapa.value,
      formato: (selEtapa.value === 'completa') ? 'GWC' : (selGWC ? selGWC.value : null),
      fondo: selFondo ? selFondo.value : '0'
    };
  }

  return {
    pintar: pintar,
    estado: estado
  };

})();
