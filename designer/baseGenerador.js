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
//   <cartucho>_<carpeta elegida>.zip (p. ej. <cartucho>_mega_prueba_h);
//   el identificador del cartucho solo va en el nombre del paquete.
//
// LA PLANTILLA LA ENTREGA EL USUARIO (F6-I03)
//   Pulsar Generar abre el selector de CARPETA, el mismo mecanismo
//   webkitdirectory de la carga de cartuchos (F5-I19), que funciona en
//   todos los navegadores y también con index.html abierto por doble clic
//   (file://): no hace falta servidor para las plantillas. El usuario elige
//   la carpeta de la plantilla (p. ej. mega_prueba_h) y el navegador
//   entrega sus ficheros con su ruta relativa (webkitRelativePath). El
//   Generador lee el manifest.json de la RAÍZ de esa carpeta, que declara
//   su destino, su etapa, el valor GWC del selector que sirve ('h'/'GWC'),
//   el formato del GWC con el que trabaja (formatoGWC) y la lista de sus
//   ficheros. EL MANIFIESTO ES LA ÚNICA FUENTE (F6-I03): el Generador no
//   guarda una tabla de plantillas, así que AÑADIR una plantilla o marcar
//   una sin contenido no obliga a tocar este JavaScript:
//     - Sin manifest.json en la raíz: ERROR (no es una carpeta de plantilla).
//     - Con «sinContenido»: ERROR con ese texto (el manifiesto explica el
//       motivo; p. ej. «sinContenido»: "El programa no se ha desarrollado
//       todavía para esta combinación").
//     - Si destino/etapa/GWC no cuadran con los selectores: ERROR (dice
//       qué es la carpeta y qué se había pedido).
//     - Si el formatoGWC de la plantilla no es el que genera el Designer
//       (GWC1): ERROR.
//     - Si cuadra todo: toma SOLO los ficheros que lista el manifiesto y
//       los empaqueta tal cual con los datos del cartucho.
//   La nota de la ficha es el indicativo VIVO de la combinación elegida
//   (se repinta con el cambio de los tres selectores) y recuerda que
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
//    pintar     Construye la ficha (la primera vez) y cablea botón e input.
//  Lectura
//    estado     La selección vigente { destino, etapa, formato } (null sin ficha).
//  Generación
//    (el botón) Abre el selector de carpeta; con la carpeta entregada,
//               empaqueta plantilla + datos del cartucho en un ZIP.
//  Internas
//    _crearElemento   _campo        _lleno               _identificador          _combinacion
//    _ajustaGWC       _ajustaFondo  _opcionesFondo       _textoH    _textoConfig
//    _alGenerar       _alGenerarH   _alElegirCarpeta     _pintaNotaCarpeta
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
   * La nota de la ficha, VIVA (F6-I03): el indicativo de la combinación
   * elegida, que se repinta con el cambio de cualquiera de los tres
   * selectores. La carpeta concreta ya no la dice el JavaScript (no hay
   * tabla): la nombra quien mantiene las plantillas y la valida el
   * manifest.json de la carpeta que se elija.
   * @returns {void}
   */
  function _pintaNotaCarpeta() {
    if (!nota || !selDestino || !selEtapa) return;
    const etapa = selEtapa.value;
    const formato = (etapa === 'completa') ? 'GWC' : (selGWC ? selGWC.value : 'h');
    nota.textContent = 'Elige en el selector la carpeta de la plantilla para ' +
      _combinacion(selDestino.value, etapa, etapa === 'completa' ? null : formato) +
      ' (p. ej. una carpeta de plantillas/); decide el manifest.json de su raíz.';
  }

  /**
   * El clic del botón «Generar» (F6-I03): el Generador EMPAQUETA, no escribe
   * código. Si la combinación no tiene plantilla, avisa y no genera nada;
   * si la tiene, abre el selector de CARPETA (el mismo mecanismo
   * webkitdirectory de los cartuchos, F5-I19): el usuario elige la carpeta
   * de la plantilla y el resto lo hace _alElegirCarpeta.
   * @returns {void}
   */
  function _alGenerar() {
    if (!nota) return;
    // El selector se abre SIEMPRE (F6-I03): lo que haya o no haya que
    // generar lo decide el manifest.json de la carpeta que se elija, no
    // este JavaScript. Directamente, sin trabajo previo (algunos
    // navegadores bloquean el selector si pasa tiempo desde el clic).
    const input = document.getElementById('carpetaGenerador');
    if (!input) {
      baseDirector.avisarError('Generador: no se encuentra el selector de carpeta (carpetaGenerador).');
      return;
    }
    input.click();
  }

  /**
   * El clic del botón «Generar .h» (F6-I16): el Generador crea el fichero
   * gwc.h del cartucho en memoria y lo descarga, SIN tocar la plantilla ni
   * empaquetar nada. Si no hay cartucho en memoria, avisa y no genera nada.
   * @returns {void}
   */
  /**
   * «Generar .h»: descarga solo el gwc.h del cartucho en memoria, sin
   * plantilla (F6-I17). Usa los mismos datos que el ZIP del Generador.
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
   * La carpeta de la plantilla ya está elegida (F6-I03): el navegador
   * entrega sus ficheros con su ruta relativa (webkitRelativePath). Lee el
   * manifest.json de la RAÍZ de la carpeta (destino, etapa, formato y
   * lista de ficheros), comprueba que cuadra con lo elegido en la pestaña
   * y, si cuadra, toma SOLO los ficheros del manifiesto y los empaqueta
   * con los datos del cartucho (include/gwc.h o data/gwc.gwc, más
   * include/config.h) en un único ZIP (basePack.guardarPACK).
   * @returns {Promise<void>}
   */
  async function _alElegirCarpeta() {
    const input = document.getElementById('carpetaGenerador');
    if (!input || !nota) return;
    const ficheros = Array.from(input.files || []);
    input.value = '';                        // permite repetir la misma carpeta
    if (ficheros.length === 0) {
      baseDirector.avisarError('Generador: no se ha leído ningún fichero de la carpeta seleccionada.');
      return;
    }
    // La raíz de la selección es la carpeta elegida: cada ruta relativa
    // empieza por ella (webkitRelativePath = <carpeta>/<ruta>).
    const nombreCarpeta = String(ficheros[0].webkitRelativePath || '').split('/')[0];
    if (!nombreCarpeta) {
      baseDirector.avisarError('Generador: la selección no trae la ruta relativa de la carpeta (webkitRelativePath).');
      return;
    }
    const manifiesto = ficheros.find(f => f.webkitRelativePath === nombreCarpeta + '/manifest.json');
    if (!manifiesto) {
      baseDirector.avisarError('Generador: la carpeta «' + nombreCarpeta +
        '» no lleva manifest.json en su raíz (elige la carpeta de la plantilla, no su padre).');
      return;
    }
    let man = null;
    try {
      man = JSON.parse(await manifiesto.text());
    } catch (e) {
      baseDirector.avisarError('Generador: el manifest.json de «' + nombreCarpeta + '» no es un JSON válido: ' + e.message);
      return;
    }
    const destino = selDestino ? selDestino.value : null;
    const etapa = selEtapa ? selEtapa.value : null;
    const formato = (etapa === 'completa') ? 'GWC' : (selGWC ? selGWC.value : 'h');
    // El manifiesto habla el idioma de las carpetas (el ESP es esp32) y de
    // la versión del GWC; la pestaña, el de sus selectores.
    const manDestino = (man.destino === 'esp32') ? 'esp' : man.destino;
    const manFormato = (man.etapa === 'completa') ? 'GWC' : man.gwc;
    if (manDestino !== destino || man.etapa !== etapa || manFormato !== formato) {
      baseDirector.avisarError('Generador: la plantilla no coincide: su manifiesto declara ' +
        _combinacion(manDestino, man.etapa, etapa === 'completa' ? null : manFormato) +
        ' y has elegido ' + _combinacion(destino, etapa, etapa === 'completa' ? null : formato) + '.');
      return;
    }
    // «sinContenido» marca una plantilla mantenida pero aún sin programa:
    // el VALOR del campo es el motivo (F6-I03).
    if (man.sinContenido) {
      baseDirector.avisarError('Generador: la plantilla «' + nombreCarpeta +
        '» está sin contenido: ' + (typeof man.sinContenido === 'string'
          ? man.sinContenido
          : (man.motivo || 'el manifiesto no da el motivo.')));
      return;
    }
    const listados = Array.isArray(man.ficheros) ? man.ficheros : [];
    if (listados.length === 0) {
      baseDirector.avisarError('Generador: el manifest.json de «' + nombreCarpeta + '» no lista ficheros (ficheros).');
      return;
    }
    // Los ficheros de la carpeta, por su ruta relativa DENTRO de ella.
    const dentro = new Map();
    for (const f of ficheros) {
      const ruta = String(f.webkitRelativePath || '').slice(nombreCarpeta.length + 1);
      if (ruta) dentro.set(ruta, f);
    }
    const entradas = [];
    for (const ruta of listados) {
      const f = dentro.get(ruta);
      if (!f) {
        baseDirector.avisarError('Generador: a la plantilla «' + nombreCarpeta +
          '» le falta el fichero «' + ruta + '» que lista su manifiesto.');
        return;
      }
      entradas.push({ nombre: ruta, contenido: f });
    }
    // El propio manifiesto viaja en el paquete (F6-I03).
    entradas.push({ nombre: 'manifest.json', contenido: manifiesto });
    if (man.formatoGWC !== FORMATO_GWC) {
      baseDirector.avisarError('Generador: la plantilla trabaja con el formato de GWC ' +
        man.formatoGWC + ' y el Designer genera ' + FORMATO_GWC + '.');
      return;
    }
    // Los DATOS del cartucho, con nombres fijos (F6-I03), según el selector
    // GWC: el .h para su carga directa (la vía del Mega) o el GWC completo
    // como binario en data/ (la vía de la partición de datos, uploadfs).
    let p;
    try {
      p = baseDescomponer.prepararGWC(_opcionesFondo());
    } catch (e) {
      console.error(e);
      baseDirector.avisarError('No se generó la prueba del Mega: ' + e.message);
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
    const nombreBase = id + '_' + nombreCarpeta;
    try {
      const tamano = await basePack.guardarPACK(entradas, nombreBase);
      baseDirector.avisar('Generado ' + basePack.nombreFichero(nombreBase) +
        ' (plantilla ' + nombreCarpeta + ', ' + tamano + ' bytes): ' + baseCartucho.estadistica(p.gwc));
      nota.textContent = 'Generado ' + basePack.nombreFichero(nombreBase) +
        ': descomprímelo y compila y carga desde esa carpeta (pio run -t upload).';
    } catch (e) {
      console.error(e);
      baseDirector.avisarError('Generador: no se pudo empaquetar: ' + e.message);
    }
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
    if (btn) btn.addEventListener('click', _alGenerar);
    const btnH = document.getElementById('btnGeneradorH');
    if (btnH) btnH.addEventListener('click', _alGenerarH);

    const input = document.getElementById('carpetaGenerador');
    if (input) input.addEventListener('change', _alElegirCarpeta);
    // La nota de la carpeta es VIVA (F6-I03): sigue a los cuatro selectores.
    selDestino.addEventListener('change', () => { _ajustaFondo(); _pintaNotaCarpeta(); });
    selGWC.addEventListener('change', _pintaNotaCarpeta);
    selFondo.addEventListener('change', _pintaNotaCarpeta);
    selEtapa.addEventListener('change', () => { _ajustaGWC(); _pintaNotaCarpeta(); });
    _ajustaGWC();
    _ajustaFondo();
    _pintaNotaCarpeta();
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
