'use strict';

// baseGenerador.js
// ====================================================================================================
// PROPÓSITO
//   La pestaña «Generador» (F6-I03): prepara la generación de lo que necesita
//   cada sistema de destino. La pantalla queda en DOS partes (F6-I19): arriba
//   «Manifiestos», la acción de cada día (el selector de los manifiestos
//   cargados del directorio); abajo «Manifiesto nuevo», la definición de un
//   manifiesto (los selectores de Destino (Mega / ESP), Tipo (Prueba /
//   Juego, antes «etapa» con Completa), GWC (GWC / h, libre en ambos
//   tipos: la vía h sigue disponible para quien no tenga tarjeta SD) y
//   Fondo). La barra trae los botones «Cargar directorio»,
//   «Generar Programa» y «Generar .h», como en el resto de pestañas.
//
// EL GENERADOR EMPAQUETA (F6-I03, corrección de rumbo)
//   Mega + Prueba: la primera prueba del Mega (F6-I02) como UN ÚNICO ZIP.
//   El manifiesto elegido decide cómo viajan los datos del cartucho (F6-I03):
//   'h' los genera como include/gwc.h (la vía recomendada para el Mega) y
//   'GWC' incluye el GWC completo como fichero binario data/gwc.gwc.
//   El Generador NO escribe código: EMPAQUETA la plantilla que lista el
//   manifiesto (un proyecto PlatformIO escrito y probado aparte) y le añade
//   los DATOS del cartucho, con nombres fijos para que el programa no cambie:
//     - include/gwc.h: el GWC completo como arrays PROGMEM troceados
//       (F6-I23, antes un array unico, F6-I02), con o SIN el bloque del
//       fondo según el manifiesto o el selector «Fondo» (F6-I18; por
//       defecto, sin fondo).
//     - include/config.h: lo que cambia de un cartucho a otro: la pausa del
//       banco y los topes de las tablas (F6-I24, alineado con la plantilla
//       de la F6-I09/I10; la Secuencia la manda el GWC y la pantalla, el
//       gws.h).
//   El ZIP lo construye y descarga basePack (guardarPACK), con el nombre
//   <cartucho>_<manifiesto>.zip (p. ej. <cartucho>_mega_prueba_0_h) (F6-I19);
//   el identificador del cartucho solo va en el nombre del paquete.
//
// LOS MANIFIESTOS SALEN DEL DIRECTORIO (F6-I19)
//   Los manifiestos son los .json de la raíz de sistemas_externos/ y se
//   cargan como el resto de ficheros del Designer: «Cargar directorio» abre el
//   selector de directorios (el input oculto carpetaGenerador de index.html)
//   y lee TODOS los .json del directorio, quedándose SOLO con los que
//   declaran tipo "GWM" y version 1 (los mismos campos de identidad que el
//   resto de cartuchos); el resto se descarta, con aviso de cuántos. Ya no
//   hay index.json ni NINGUNA petición de red: el navegador no puede listar
//   un directorio, así que es el usuario quien se lo da, y eso funciona
//   igual por file:// que por http. EL DIRECTORIO ES LA ÚNICA FUENTE (F6-I19):
//   añadir un manifiesto o marcarlo sin contenido no obliga a tocar este
//   JavaScript, basta volver a Cargar directorio. Los ficheros que lista cada
//   manifiesto salen del MISMO directorio cargado (casados por sufijo de
//   ruta, para valer con el directorio entero o con sistemas_externos/).
//   Validación al generar (F6-I19):
//     - Sin lista cargada o sin manifiesto elegido: ERROR.
//     - tipo/version que no sean GWM/1: ERROR (no deberían llegar: la carga
//       ya los descarta).
//     - Cada entrada de «ficheros» es un objeto JSON con los atributos
//       JUNTO al fichero (F6-I19): «nombre» (la ruta), «opcional» (true:
//       si falta, aviso y no viaja) y «renombrar» (otra ruta dentro del
//       ZIP). Sin «opcional», el fichero es OBLIGATORIO (si falta o está
//       vacío, ERROR y no se genera nada).
//     - Si el formatoGWC del manifiesto no es el que genera el Designer
//       (GWC1): ERROR.
//     - Si un fichero listado no está en el directorio cargado: ERROR y no
//       se genera nada.
//     - Si cuadra todo: empaqueta SOLO los ficheros del manifiesto más los
//       datos del cartucho, SIN el manifiesto (no hace falta para compilar).
//   El fondo lo decide el manifiesto (F6-I19): el que declara, SIEMPRE
//   explícito (0-3), sin comodín alguno; el selector «Fondo» de abajo
//   queda para Generar .h y para el manifiesto nuevo.
//   «Generar manifiesto» (botón de la parte de abajo) deriva del directorio
//   cargado la lista de ficheros de la combinación elegida (la base común,
//   los de la placa y el programa del tipo; en la vía GWC, los de
//   src/carga_sd/ si existen), todas las entradas obligatorias (solo con
//   su «nombre»),
//   existan y baja el .json (<destino>_<generar>_<fondo>_<gwc>.json, con la
//   palabra entera y el fondo con su número: mega_prueba_3_h.json) para guardarlo
//   en sistemas_externos/.
//   La nota de la ficha es el indicativo VIVO: describe el manifiesto
//   elegido (o recuerda cargar la lista, con la combinación vigente de los
//   selectores de abajo), con estilo propio (grande y clara, estilos.css).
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
//    pintar     Construye la ficha (la primera vez) y cablea los botones.
//  Lectura
//    estado     La selección vigente { destino, tipo, formato, fondo,
//               manifiestos, manifiesto } (null sin ficha).
//  Generación
//    Cargar directorio Lee el directorio (input carpetaGenerador) y llena el
//                      selector con los manifiestos GWM/1 (async).
//    (Generar Programa)     Con el manifiesto elegido, empaqueta sus ficheros del
//                      directorio cargado + los datos del cartucho en un ZIP
//                      (async).
//    Generar manifiesto  Deriva del directorio el manifiesto de la combina-
//                      ción de abajo y lo descarga (async).
//    (Generar .h)      El gwc.h del cartucho en memoria (F6-I16).
//  Internas
//    _crearElemento   _campo        _lleno               _identificador
//    _textoH          _textoConfig  _combinacion         _bytesDeFichero
//    _textoDeFichero  _ficheroDeRuta _manifiestoElegido  _textoDeManifiesto
//    _llenaSelector   _alCargarCarpeta
//    _generar         _generarManifiesto  _alGenerarH     _pintaNota
//    _ajustaFondo     _opcionesDeFondo    _opcionesFondo
// ====================================================================================================

const baseGenerador = (function () {

  let raiz = null;          // la ficha, construida una vez
  let selManifiesto = null; // el selector de los manifiestos cargados (F6-I19)
  let nota = null;          // la línea informativa de la ficha
  let selDestino = null;    // el select de destino (manifiesto nuevo)
  let selTipo = null;       // el select de tipo (manifiesto nuevo)
  let selGWC = null;        // el select del formato de los datos (GWC / h)
  let selFondo = null;      // el select del formato del fondo del Bloque 5 (F6-I18)

  // Los manifiestos cargados del directorio (F6-I19): [{fichero, man}], con
  // «fichero» el nombre base del .json y «man» su objeto ya validado.
  let manifiestos = [];
  // El directorio cargado (F6-I19): ruta relativa (webkitRelativePath) -> File.
  let ficheros = new Map();

  const DESTINOS = [['mega', 'Mega'], ['esp', 'ESP']];
  // El tipo de manifiesto (F6-I19): Prueba (los cartuchos y el programa de
  // la prueba) o Juego (el juego entero; lo que antes se llamaba Completa).
  const TIPOS = [['prueba', 'Prueba'], ['juego', 'Juego']];
  // El formato de los datos del cartucho (F6-I03): se elige entre el GWC
  // completo (binario) y el .h para su carga directa, libre en ambos tipos.
  const FORMATOS = [['GWC', 'GWC'], ['h', 'h']];
  // El formato del Bloque 5 del fondo (F6-I18): 0 sin fondo (por defecto;
  // la prueba del Mega va con fondo liso) o 1/2/3 para forzar el formato.
  // Con destino Mega SOLO 0 o 3: el fondo del Mega viaja en paleta de 4 bits.
  const FONDOS = [['0', 'Sin fondo'], ['1', 'RGB565 crudo'],
    ['2', 'Paleta de 8 bits'], ['3', 'Paleta de 4 bits']];
  // El formato del GWC que genera este Designer (cabecera «GWC» + versión):
  // el manifiesto ha de declarar el mismo (F6-I03).
  const FORMATO_GWC = 'GWC1';
  // La base común de todo manifiesto (F6-I19): lo que «Generar manifiesto»
  // deriva del directorio antes de añadir placa y programa del tipo. Los
  // .bat de la linea de comandos viajan con el resto (F6-I24).
  const BASE_FICHEROS = [
    'platformio.ini',
    'compilar.bat', 'cargar.bat',
    'include/carga.h', 'include/comprobacion.h', 'include/director.h',
    'include/grafico.h', 'include/gws.h', 'include/plataforma.h',
    'include/tablas.h',
    'src/carga_h/carga_h.cpp',
    'src/nucleo/cartucho.cpp', 'src/nucleo/comprobacion.cpp',
    'src/nucleo/director.cpp', 'src/nucleo/estados.cpp'
  ];
  // Los ficheros de cada placa y de cada tipo (F6-I19).
  const FICHEROS_PLACA = {
    mega: ['src/mega/grafico_mega.cpp', 'src/mega/plataforma_mega.cpp'],
    esp: ['src/esp/grafico_esp.cpp', 'src/esp/plataforma_esp.cpp']
  };
  const FICHEROS_TIPO = {
    prueba: 'src/pruebas/main.cpp',
    juego: 'src/juego/main.cpp'
  };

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
   * El GWC como include/gwc.h: arrays PROGMEM TROCEADOS + su tamaño (F6-I23,
   * antes un array unico, F6-I02). Nombre FIJO (F6-I03): el cartucho solo se
   * menciona en los comentarios. El troceo es para el compilador AVR, que
   * rechaza un objeto PROGMEM grande: los bytes van en arrays GWC_0..N-1 de
   * GWC_TROZO bytes (16384, potencia de 2) y la tabla GWC_TROZO_DIR reune
   * los punteros; cargaByte() los direcciona como memoria continua.
   * @param {Object} p - Lo que devuelve baseDescomponer.prepararGWC.
   * @param {string} id - Identificador C del cartucho.
   * @returns {string} El texto del gwc.h.
   */
  function _textoH(p, id) {
    const gwc = p.gwc;
    const bytes = gwc.bytes;
    const TROZO = 16384;
    const trozos = Math.max(1, Math.ceil(bytes.length / TROZO));
    const lineas = [];
    lineas.push('// GWC de prueba para el Mega o el ESP (F6-I02), generado por el Designer (F6-I03).');
    lineas.push('// Cartucho: ' + (p.json.nombre || id) + ' (identificador ' + id + ').');
    lineas.push('// CRC ' + gwc.codigo + ' - ' + gwc.nSprites + ' sprite(s) - ' +
      gwc.nSegmentos + ' segmento(s) - ' + gwc.bytes.length + ' bytes.');
    lineas.push((gwc.bloques && gwc.bloques.fondo)
      ? '// Con el bloque del fondo (F6-I18): el Bloque 5 viaja dentro del GWC.'
      : '// Sin el bloque del fondo: la prueba del Mega va con fondo liso (F6-I02).');
    lineas.push('// El GWC va TROCEADO (F6-I23): el compilador AVR no acepta un objeto');
    lineas.push('// PROGMEM grande, asi que los bytes van en arrays GWC_0..GWC_' + (trozos - 1) + ' de');
    lineas.push('// ' + TROZO + ' bytes y la tabla GWC_TROZO_DIR reune sus direcciones; cargaByte()');
    lineas.push('// los direcciona como una memoria continua (F6-I23).');
    lineas.push('');
    lineas.push('#include <avr/pgmspace.h>');
    lineas.push('');
    lineas.push('#define GWC_TAM ' + bytes.length);
    lineas.push('#define GWC_TROZO ' + TROZO);
    lineas.push('#define GWC_TROZOS ' + trozos);
    lineas.push('');
    for (let t = 0; t < trozos; t++) {
      lineas.push('const uint8_t GWC_' + t + '[] PROGMEM = {');
      const desde = t * TROZO;
      const hasta = Math.min(desde + TROZO, bytes.length);
      for (let i = desde; i < hasta; i += 12) {
        const fila = [];
        for (let j = i; j < Math.min(i + 12, hasta); j++) {
          fila.push('0x' + bytes[j].toString(16).padStart(2, '0').toUpperCase());
        }
        lineas.push('  ' + fila.join(', ') + (i + 12 < hasta ? ',' : ''));
      }
      lineas.push('};');
    }
    const nombres = [];
    for (let t = 0; t < trozos; t++) nombres.push('GWC_' + t);
    lineas.push('const uint8_t* const GWC_TROZO_DIR[] PROGMEM = {');
    lineas.push('  ' + nombres.join(', '));
    lineas.push('};');
    return lineas.join('\n') + '\n';
  }

  /**
   * Lo que cambia de un cartucho a otro, como include/config.h (F6-I24;
   * antes, F6-I03, emitia el formato viejo con la Secuencia, sus ticks,
   * ID_PANTALLA y ROTACION, que la F6-I09/I10 saco del config.h: la
   * Secuencia la manda el GWC y la pantalla vive en el gws.h). El formato
   * es el de la plantilla: guard de inclusion, la pausa del banco y los
   * TOPES de las tablas ajustados a lo que declara el Bloque 0 (sin ellos
   * tablas.h caeria en el respaldo de 255 y agotaria la RAM del Mega).
   * @param {Object} p - Lo que devuelve baseDescomponer.prepararGWC.
   * @param {string} id - Identificador C del cartucho.
   * @returns {string} El texto del config.h.
   */
  function _textoConfig(p, id) {
    const lineas = [];
    lineas.push('// Configuracion de la prueba del Mega (F6-I02), generada por el Designer (F6-I03).');
    lineas.push('// Cartucho: ' + (p.json.nombre || id) + ' (identificador ' + id + ').');
    lineas.push('// Guard de inclusion: varias unidades lo incluyen via tablas.h (F6-I09).');
    lineas.push('#ifndef CONFIG_H');
    lineas.push('#define CONFIG_H');
    lineas.push('');
    lineas.push('// ---------- El banco de medidas (F6-I02, F6-I07) ----------');
    lineas.push('// El andamiaje de la Secuencia ya no vive aqui: con el motor de estados real');
    lineas.push('// (F6-I11) el recorrido viene del Bloque 3 del cartucho, por enlaces; las');
    lineas.push('// constantes del programa solo serian respaldo, y el GWC manda. Queda la');
    lineas.push('// pausa del banco, que no es del juego: la del cartucho la lee el director');
    lineas.push('// del Bloque 1 (F6-I10).');
    lineas.push('const uint16_t PAUSA_MS = 100;      // pausa entre iteraciones del banco (F6-I02)');
    lineas.push('');
    lineas.push('// ---------- El nombre del cartucho (F6-I16) ----------');
    lineas.push('// Ya no vive aqui: viaja en el GWC, 13 bytes al inicio del Bloque 0, y el');
    lineas.push('// nucleo lo deja en nombreCartucho (tablas.h). La pantalla de comprobacion');
    lineas.push('// lo muestra tras el CRC (F6-I14).');
    lineas.push('');
    lineas.push('// ---------- La pantalla (F6-I04, F6-I08) ----------');
    lineas.push('// La ROTACION y el ID del shield ya no viven aqui: son de la maquina y');
    lineas.push('// viajan en el gws.h, el setup del aparato (F6-I10).');
    lineas.push('');
    lineas.push('// ---------- El tamano de las tablas (F6-I06) ----------');
    lineas.push('// Ajustado a lo que declara el Bloque 0 de este GWC. Si cambia el cartucho,');
    lineas.push('// regenera y ajusta estos dos numeros: el andamiaje fijo de 255 gastaria unos');
    lineas.push('// 3,5 KB de RAM; ajustado al cartucho, menos de 1 KB.');
    lineas.push('#define GWC_SPRITES_N ' + p.gwc.nSprites);
    lineas.push('#define GWC_SEGMENTOS_N ' + p.gwc.nSegmentos);
    lineas.push('');
    lineas.push('#endif  // CONFIG_H');
    return lineas.join('\n') + '\n';
  }

  /**
   * Los textos de los selectores para una combinación (p. ej. «ESP + Juego»).
   * @param {string} destino - Valor del selector de destino ('mega'/'esp').
   * @param {string} tipo - Valor del selector de tipo ('prueba'/'juego').
   * @param {string} [formato] - El formato de los datos, si se muestra.
   * @returns {string} La combinación con SUS textos.
   */
  function _combinacion(destino, tipo, formato) {
    const d = DESTINOS.find(par => par[0] === destino);
    const e = TIPOS.find(par => par[0] === tipo);
    return (d ? d[1] : String(destino)) + ' + ' + (e ? e[1] : String(tipo)) +
      (formato ? ' (' + formato + ')' : '');
  }

  /**
   * Lee un fichero del directorio cargado como bytes (FileReader, que va
   * bien en file:// y en las pruebas) (F6-I19).
   * @param {File} f - El fichero del directorio cargado.
   * @returns {Promise<Uint8Array>} Su contenido.
   */
  function _bytesDeFichero(f) {
    return new Promise((resolver, rechazar) => {
      const fr = new FileReader();
      fr.onload = () => resolver(new Uint8Array(fr.result));
      fr.onerror = () => rechazar(fr.error);
      fr.readAsArrayBuffer(f);
    });
  }

  /**
   * Lee un fichero del directorio cargado como texto (FileReader) (F6-I19).
   * @param {File} f - El fichero del directorio cargado.
   * @returns {Promise<string>} Su contenido.
   */
  function _textoDeFichero(f) {
    return new Promise((resolver, rechazar) => {
      const fr = new FileReader();
      fr.onload = () => resolver(String(fr.result));
      fr.onerror = () => rechazar(fr.error);
      fr.readAsText(f);
    });
  }

  /**
   * El File del directorio cargado para una ruta relativa a
   * sistemas_externos/ (F6-I19): casada EXACTA o por sufijo, para valer con
   * el directorio entero del proyecto o con sistemas_externos/ él solo.
   * @param {string} ruta - La ruta relativa a sistemas_externos/.
   * @returns {File|null} El fichero, o null si no está en el directorio.
   */
  function _ficheroDeRuta(ruta) {
    if (ficheros.has(ruta)) return ficheros.get(ruta);
    for (const [rel, f] of ficheros) {
      if (rel.endsWith('/' + ruta)) return f;
    }
    return null;
  }

  /**
   * El manifiesto elegido en el selector (F6-I19).
   * @returns {{fichero:string, man:Object}|null} El elegido, o null sin
   *          lista o sin selector activo.
   */
  function _manifiestoElegido() {
    if (!selManifiesto || selManifiesto.disabled || manifiestos.length === 0) return null;
    const i = Number(selManifiesto.value);
    return manifiestos[i] || null;
  }

  /**
   * El texto del selector para un manifiesto cargado: «descripcion —
   * combinación, fondo X» (F6-I19).
   * @param {{fichero:string, man:Object}} e - La entrada cargada.
   * @returns {string} El texto de la opción.
   */
  function _textoDeManifiesto(e) {
    const man = e.man;
    const destino = (man.destino === 'esp32') ? 'esp' : man.destino;
    return String(man.descripcion || e.fichero) + ' — ' +
      _combinacion(destino, man.generar, man.gwc) + ', fondo ' + man.fondo;
  }

  /**
   * Rellena el selector de manifiestos con lo cargado (F6-I19) y ajusta el
   * fondo según el manifiesto que quede elegido.
   * @returns {void}
   */
  function _llenaSelector() {
    if (!selManifiesto) return;
    selManifiesto.innerHTML = '';
    for (let i = 0; i < manifiestos.length; i++) {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = _textoDeManifiesto(manifiestos[i]);
      selManifiesto.appendChild(o);
    }
    selManifiesto.disabled = manifiestos.length === 0;
    if (manifiestos.length > 0) selManifiesto.value = '0';
    _pintaNota();
  }

  /**
   * El cambio del input de carpeta (F6-I19): guarda TODOS los ficheros del
   * directorio y llena el selector con los .json de tipo GWM y version 1,
   * descartando el resto con aviso. Sin index.json y sin peticiones: el
   * FileList trae los ficheros y funciona igual por file:// que por http.
   * @returns {Promise<void>}
   */
  async function _alCargarCarpeta() {
    const carpeta = document.getElementById('carpetaGenerador');
    const lista = carpeta ? carpeta.files : null;
    if (!lista || lista.length === 0) return;
    ficheros = new Map();
    for (const f of lista) {
      ficheros.set(f.webkitRelativePath || f.name, f);
    }
    const hallados = [];
    let descartados = 0;
    for (const [rel, f] of ficheros) {
      if (!/\.json$/i.test(rel)) continue;
      let man = null;
      try {
        man = JSON.parse(await _textoDeFichero(f));
      } catch (e) {
        man = null;
      }
      if (man && man.tipo === 'GWM' && Number(man.version) === 1) {
        hallados.push({ fichero: rel.split('/').pop(), man: man });
      } else {
        descartados++;
        if (man && window.console && console.warn) {
          console.warn('[generador] descartado ' + rel +
            ': no declara tipo "GWM" y version 1 (tipo ' + man.tipo + ', version ' + man.version + ').');
        }
      }
    }
    manifiestos = hallados;
    _llenaSelector();
    if (manifiestos.length === 0) {
      // Sin manifiestos el directorio SIGUE cargado: el primero se crea con
      // Generar manifiesto, a mano no hace falta escribir ninguno (F6-I19).
      baseDirector.avisar('Generador: en el directorio cargado no hay ningún manifiesto GWM ' +
        '(los .json con tipo «GWM» y version 1)' +
        (descartados > 0 ? '; se han descartado ' + descartados + '. ' : '. ') +
        'Crea el primero con Generar manifiesto.');
    } else {
      baseDirector.avisar('Generador: cargados ' + manifiestos.length + ' manifiesto(s) GWM del directorio' +
        (descartados > 0 ? ' (' + descartados + ' .json descartado(s) por no ser GWM/1)' : '') + '.');
    }
    _pintaNota();
  }

  /**
   * La nota de la ficha, VIVA (F6-I19): con lista, describe el manifiesto
   * elegido; sin lista, recuerda cargar el directorio con la combinación
   * vigente de los selectores de abajo.
   * @returns {void}
   */
  function _pintaNota() {
    if (!nota || !selManifiesto || !selDestino || !selTipo) return;
    if (manifiestos.length === 0) {
      const formato = (selGWC ? selGWC.value : 'h');
      nota.textContent = 'Sin manifiestos cargados: pulsa Cargar directorio y elige el directorio ' +
        '(p. ej. sistemas_externos); si aún no hay ninguno, crea el primero abajo con ' +
        'Generar manifiesto. La combinación de abajo es ' +
        _combinacion(selDestino.value, selTipo.value, formato) +
        ', fondo ' + (selFondo ? selFondo.value : '0') + '.';
      return;
    }
    const e = _manifiestoElegido();
    if (e) {
      nota.textContent = _textoDeManifiesto(e) +
        '; su manifiesto decide lo que viaja en el ZIP.';
    }
  }

  /**
   * El clic del botón «Generar Programa» (F6-I19): el Generador EMPAQUETA, no
   * escribe código. Toma el manifiesto elegido, lo valida (GWM/1,
   * formatoGWC y los atributos de cada entrada), lee del directorio cargado los ficheros que
   * lista, genera los datos del cartucho en memoria y empaqueta todo en un
   * único ZIP (sin el manifiesto: no hace falta para compilar). El fondo lo
   * decide el manifiesto (siempre explícito). Cualquier fallo avisa y no
   * genera nada. SIN peticiones de red: funciona por file:// y por http.
   * @returns {Promise<void>}
   */
  async function _generar() {
    if (!nota) return;
    try {
      const elegido = _manifiestoElegido();
      if (!elegido) {
        throw new Error('no hay lista de manifiestos: pulsa Cargar directorio y elige el directorio (p. ej. sistemas_externos).');
      }
      const man = elegido.man;
      if (man.tipo !== 'GWM' || Number(man.version) !== 1) {
        throw new Error('el manifiesto «' + elegido.fichero + '» no es GWM/1 (tipo ' + man.tipo +
          ', version ' + man.version + ').');
      }
      if (man.generar !== 'prueba' && man.generar !== 'juego') {
        throw new Error('el manifiesto «' + elegido.fichero +
          '» no declara «generar» (prueba o juego): regéneralo con Generar manifiesto.');
      }
      if (man.formatoGWC !== FORMATO_GWC) {
        throw new Error('el manifiesto trabaja con el formato de GWC ' +
          man.formatoGWC + ' y el Designer genera ' + FORMATO_GWC + '.');
      }
      const listados = Array.isArray(man.ficheros) ? man.ficheros : [];
      if (listados.length === 0) {
        throw new Error('el manifiesto «' + elegido.fichero + '» no lista ficheros (ficheros).');
      }
      if (ficheros.size === 0) {
        throw new Error('no hay directorio cargado: pulsa Cargar directorio (los ficheros del manifiesto salen de él).');
      }
      // Los ficheros del manifiesto, del directorio cargado. Cada entrada
      // es un objeto JSON con los atributos JUNTO al fichero (F6-I19):
      // «nombre» (la ruta), «opcional» (true: si falta, aviso y no viaja)
      // y «renombrar» (otra ruta dentro del ZIP). Sin «opcional», el
      // fichero es OBLIGATORIO: debe existir y tener contenido (si falta o
      // está vacío, ERROR y no se genera nada).
      const entradas = [];
      const omitidos = [];
      for (const entrada of listados) {
        if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada) ||
            typeof entrada.nombre !== 'string' || entrada.nombre.trim() === '') {
          throw new Error('la entrada «' + JSON.stringify(entrada) + '» del manifiesto «' +
            elegido.fichero + '» no es un objeto con «nombre» (los atributos van junto al ' +
            'fichero: nombre, opcional y renombrar).');
        }
        const ruta = entrada.nombre.trim();
        const obligatorio = !entrada.opcional;
        if (entrada.renombrar !== undefined &&
            (typeof entrada.renombrar !== 'string' || entrada.renombrar.trim() === '')) {
          throw new Error('la entrada «' + ruta + '» del manifiesto «' + elegido.fichero +
            '» tiene «renombrar» vacío.');
        }
        const destino = entrada.renombrar ? entrada.renombrar.trim() : ruta;
        const f = _ficheroDeRuta(ruta);
        if (!f) {
          if (obligatorio) {
            throw new Error(ruta + ' es obligatorio y no está en el directorio cargado.');
          }
          omitidos.push(ruta);
          continue;
        }
        const contenido = await _bytesDeFichero(f);
        if (obligatorio && contenido.length === 0) {
          throw new Error(ruta + ' es obligatorio y está sin contenido (0 bytes).');
        }
        entradas.push({ nombre: destino, contenido: contenido });
      }
      const omision = (omitidos.length > 0)
        ? ' (se omiten ' + omitidos.length + ' fichero(s) opcional(es) por no estar en el directorio: ' +
          omitidos.join(', ') + ')'
        : '';      // El fondo lo decide el manifiesto (F6-I19): el que declara, siempre
      // explícito (0-3), NUNCA el selector «Fondo» de la parte de abajo.
      const opciones = (man.fondo !== undefined && man.fondo !== '')
        ? _opcionesDeFondo(String(man.fondo))
        : _opcionesFondo();
      let p;
      try {
        p = baseDescomponer.prepararGWC(opciones);
      } catch (e) {
        console.error(e);
        baseDirector.avisarError('No se generó el cartucho: ' + e.message);
        return;
      }
      if (!p) return;                          // cambios sin aplicar: ya se avisó
      const id = _identificador(p.json.nombre || 'cartucho');
      // Los DATOS del cartucho, con nombres fijos (F6-I03), según el gwc del
      // manifiesto: el .h para su carga directa (la vía del Mega) o el GWC
      // completo como binario en data/ (la vía de la tarjeta SD).
      if (String(man.gwc).toUpperCase() === 'GWC') {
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
      const nombreBase = id + '_' + String(elegido.fichero).replace(/\.json$/i, '');
      const tamano = await basePack.guardarPACK(entradas, nombreBase);
      baseDirector.avisar('Generado ' + basePack.nombreFichero(nombreBase) +
        ' (manifiesto ' + elegido.fichero + ', ' + tamano + ' bytes): ' +
        baseCartucho.estadistica(p.gwc) + omision);
      nota.textContent = 'Generado ' + basePack.nombreFichero(nombreBase) +
        ': descomprímelo en sistemas_externos_fuentes y compila y carga desde ahí (pio run -t upload).';
    } catch (e) {
      console.error(e);
      baseDirector.avisarError('Generador: ' + (e && e.message ? e.message : String(e)));
    }
  }

  /**
   * El clic del botón «Generar manifiesto» (F6-I19): deriva de las listas
   * fijas la lista de ficheros de la combinación elegida (base común,
   * placa y programa del tipo; en la vía GWC, los de src/carga_sd/ si el
   * directorio cargado los trae), comprueba que todos existan y baja el
   * .json con TODAS las entradas obligatorias (objetos solo con su
   * «nombre»), para guardarlo en sistemas_externos/.
   * @returns {Promise<void>}
   */
  async function _generarManifiesto() {
    if (!nota) return;
    try {
      // El manifiesto nuevo NO necesita el directorio (F6-I19): las listas
      // fijas bastan y el .json se descarga para colocarlo donde se quiera.
      // Con directorio cargado, además, se comprueba la existencia y se
      // descubre src/carga_sd/; sin él, el manifiesto es una declaración.
      const destino = selDestino ? selDestino.value : null;
      const tipo = selTipo ? selTipo.value : null;
      const gwc = (selGWC ? selGWC.value : 'h');
      const fondo = (selFondo ? selFondo.value : '0');
      const lista = BASE_FICHEROS.slice();
      lista.push(...(FICHEROS_PLACA[destino] || []));
      if (FICHEROS_TIPO[tipo]) lista.push(FICHEROS_TIPO[tipo]);
      if (gwc === 'GWC') {
        // La vía GWC necesita el programa que lee el GWC de la tarjeta SD:
        // con el directorio cargado se descubre si trae src/carga_sd/ (se
        // lista, con «+» de obligatorio como todos); sin directorio el
        // manifiesto no los trae (se regenera cuando haya que añadirlos).
        const deCargaSD = [];
        for (const rel of ficheros.keys()) {
          if (/(^|\/)src\/carga_sd\/[^/]+$/.test(rel)) {
            const prefijo = 'sistemas_externos/';
            deCargaSD.push(rel.startsWith(prefijo) ? rel.slice(prefijo.length) : rel);
          }
        }
        if (deCargaSD.length > 0) {
          lista.push(...deCargaSD.sort());
        }
      }
      if (ficheros.size > 0) {
        // Solo con directorio tiene sentido comprobar la existencia.
        const faltan = lista.filter(ruta => !_ficheroDeRuta(ruta));
        if (faltan.length > 0) {
          throw new Error('no se encontraron en el directorio cargado: ' + faltan.join(', ') + '.');
        }
      }
      const d = DESTINOS.find(par => par[0] === destino);
      const t = TIPOS.find(par => par[0] === tipo);
      const man = {
        tipo: 'GWM',
        version: 1,
        descripcion: 'Manifiesto para ' + (d ? d[1] : String(destino)) + ', ' +
          (t ? t[1] : String(tipo)) + ' con fondo ' + fondo +
          ' cartucho ' + gwc.toLowerCase(),
        destino: destino,
        generar: tipo,                              // prueba / juego (F6-I19)
        gwc: gwc,
        fondo: fondo,                               // el fondo elegido, explícito (F6-I19)
        formatoGWC: FORMATO_GWC,
        ficheros: lista.map(ruta => ({ nombre: ruta }))
      };
      // El nombre del fichero lleva los CUATRO valores con palabra entera
      // (F6-I19): mega_prueba_3_h.json, esp_juego_0_gwc.json.
      const nombre = destino + '_' + tipo + '_' + fondo + '_' +
        gwc.toLowerCase() + '.json';
      basePack.descargarBlob(new Blob([JSON.stringify(man, null, 2) + '\n'],
        { type: 'application/json' }), nombre);
      baseDirector.avisar('Generado el manifiesto ' + nombre + ' (' + lista.length +
        ' ficheros' + (ficheros.size > 0 ? '' :
          ', sin directorio: no se comprueba la existencia') +
        '): guárdalo en sistemas_externos/ y vuelve a Cargar directorio.');
    } catch (e) {
      console.error(e);
      baseDirector.avisarError('Generador: ' + (e && e.message ? e.message : String(e)));
    }
  }

  /**
   * El clic del botón «Generar .h» (F6-I16): el Generador crea el fichero
   * gwc.h del cartucho en memoria y lo descarga, SIN tocar los manifiestos
   * ni empaquetar nada. Si no hay cartucho en memoria, avisa y no genera
   * nada. Usa los mismos datos que el ZIP del Generador (F6-I17).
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

  // Con el tipo Juego el selector GWC queda LIBRE (F6-I19): la vía h sigue
  // disponible también para el juego entero, para quien no tenga tarjeta SD.

  /**
   * El selector del fondo sigue al destino (F6-I18): con destino Mega el
   * fondo SOLO puede ser «Sin fondo» o paleta de 4 bits (formato 3, el
   * que el Mega lee), así que las opciones 1 y 2 se deshabilitan y, si
   * estaba elegida una de ellas, se cae a 3. Con destino ESP quedan todas.
   * Con un manifiesto que fija el fondo, el selector está deshabilitado y
   * no se toca (F6-I19).
   * @returns {void}
   */
  function _ajustaFondo() {
    if (!selFondo || !selDestino) return;
    if (selFondo.disabled) return;           // el fondo lo fija el manifiesto
    const mega = selDestino.value === 'mega';
    for (const o of selFondo.options) {
      o.disabled = mega && (o.value === '1' || o.value === '2');
    }
    if (mega && selFondo.value !== '0' && selFondo.value !== '3') {
      selFondo.value = '3';
    }
  }

  /**
   * Las opciones para prepararGWC a partir de un valor de fondo (F6-I18):
   * «0»: sin fondo; «1», «2» o «3»: con fondo y su formato forzado.
   * @param {string} valor - El valor del fondo ('0'..'3').
   * @returns {{conFondo:boolean, formatoFondo:(number|undefined)}} Las
   *          opciones para baseDescomponer.prepararGWC.
   */
  function _opcionesDeFondo(valor) {
    return (String(valor) === '0')
      ? { conFondo: false }
      : { conFondo: true, formatoFondo: Number(valor) };
  }

  /**
   * Las opciones del fondo según el selector «Fondo» (para «Generar .h» y
   * como respaldo si un manifiesto no declara fondo) (F6-I18, F6-I19).
   * @returns {{conFondo:boolean, formatoFondo:(number|undefined)}} Las
   *          opciones para baseDescomponer.prepararGWC.
   */
  function _opcionesFondo() {
    return _opcionesDeFondo(selFondo ? selFondo.value : '0');
  }

  /**
   * Construye la ficha (la primera vez) en el contenedor y cablea los
   * botones: los de la barra (Cargar directorio, Generar Programa, Generar .h) y el
   * de Generar manifiesto de la ficha (F6-I19); el input de carpeta
   * carpetaGenerador vive en index.html.
   * @param {HTMLElement} contenedor - El #fichaGenerador de la vista.
   * @returns {void}
   */
  function pintar(contenedor) {
    if (!contenedor) return;
    if (raiz && raiz.parentNode === contenedor) return;   // ya construida
    contenedor.innerHTML = '';
    raiz = _crearElemento('div', 'fichaSeccion');

    // Parte 1 (F6-I19): los manifiestos cargados del directorio.
    raiz.appendChild(_crearElemento('h3', null, 'Manifiestos'));
    const rejilla1 = _crearElemento('div', 'fichaRejilla');
    selManifiesto = document.createElement('select');
    selManifiesto.id = 'genManifiesto';
    selManifiesto.disabled = true;           // sin lista cargada todavía
    _campo(rejilla1, 'Manifiesto', selManifiesto,
      'Los manifiestos GWM del directorio cargado: elige con cuál se genera el ZIP.');
    raiz.appendChild(rejilla1);
    nota = _crearElemento('p', 'fichaNota', '');
    nota.id = 'genNota';
    raiz.appendChild(nota);

    // Parte 2 (F6-I19): el manifiesto nuevo, con los cuatro selectores.
    raiz.appendChild(_crearElemento('h3', null, 'Manifiesto nuevo'));
    const rejilla2 = _crearElemento('div', 'fichaRejilla');
    selDestino = document.createElement('select');
    selDestino.id = 'genDestino';
    _lleno(selDestino, DESTINOS);
    _campo(rejilla2, 'Destino', selDestino, 'El sistema para el que se genera.');
    selTipo = document.createElement('select');
    selTipo.id = 'genTipo';
    _lleno(selTipo, TIPOS);
    _campo(rejilla2, 'Tipo', selTipo, 'Prueba: los cartuchos y el programa de la prueba. Juego: el juego entero.');
    selGWC = document.createElement('select');
    selGWC.id = 'genGWC';
    _lleno(selGWC, FORMATOS);
    selGWC.value = 'h';                     // por defecto, la vía del .h (F6-I02)
    _campo(rejilla2, 'GWC', selGWC, 'Cómo viajan los datos: el .h para su carga directa o el GWC completo en data/.');
    selFondo = document.createElement('select');
    selFondo.id = 'genFondo';
    _lleno(selFondo, FONDOS);
    selFondo.value = '0';                   // por defecto, sin fondo (F6-I18)
    _campo(rejilla2, 'Fondo', selFondo, 'El bloque 5 del fondo: sin fondo, RGB565 crudo (1), paleta de 8 bits (2) o paleta de 4 bits (3). Con destino Mega solo sin fondo o 3. Lo usa Generar .h y Generar manifiesto; al generar el ZIP manda el fondo del manifiesto.');
    raiz.appendChild(rejilla2);
    const btnMan = document.createElement('button');
    btnMan.id = 'btnGeneradorManifiesto';
    btnMan.textContent = 'Generar manifiesto';
    btnMan.title = 'Deriva del directorio cargado el manifiesto de la combinación elegida y lo descarga';
    raiz.appendChild(btnMan);
    contenedor.appendChild(raiz);

    // Cableado de los botones de la barra (index.html) y del input de carpeta.
    const btn = document.getElementById('btnGeneradorGenerar');
    if (btn) btn.addEventListener('click', _generar);
    const btnH = document.getElementById('btnGeneradorH');
    if (btnH) btnH.addEventListener('click', _alGenerarH);
    const btnLista = document.getElementById('btnGeneradorLista');
    const carpeta = document.getElementById('carpetaGenerador');
    if (btnLista && carpeta) {
      btnLista.addEventListener('click', () => carpeta.click());
      carpeta.addEventListener('change', _alCargarCarpeta);
    }
    btnMan.addEventListener('click', _generarManifiesto);

    // La nota es VIVA (F6-I03): sigue a los selectores y al manifiesto.
    selManifiesto.addEventListener('change', _pintaNota);
    selDestino.addEventListener('change', () => { _ajustaFondo(); _pintaNota(); });
    selGWC.addEventListener('change', _pintaNota);
    selFondo.addEventListener('change', _pintaNota);
    selTipo.addEventListener('change', _pintaNota);
    _ajustaFondo();
    _pintaNota();
  }

  /**
   * La selección vigente de la ficha.
   * @returns {{destino:string, tipo:string, formato:string, fondo:string,
   *            manifiestos:number, manifiesto:(string|null)}|null} Los
   *          valores, o null si la ficha no está construida.
   */
  function estado() {
    if (!selDestino || !selTipo) return null;
    const elegido = _manifiestoElegido();
    return {
      destino: selDestino.value, tipo: selTipo.value,
      formato: (selGWC ? selGWC.value : null),
      fondo: selFondo ? selFondo.value : '0',
      manifiestos: manifiestos.length,
      manifiesto: elegido ? elegido.fichero : null
    };
  }

  return {
    pintar: pintar,
    estado: estado
  };

})();
