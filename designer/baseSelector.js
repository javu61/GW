// baseSelector.js — El selector de cartuchos en el PC (Fase 9, F9-I05)
// ====================================================================================================
// PROPÓSITO
//   La lógica COMPLETA del selector (explorar, validar, elegir, copiar, verificar, marcar y
//   jugar), escrita contra dos capas simuladas (F9-I04) para que el port al C++ del ESP32
//   (F9-I06) sea una traducción directa:
//     - capaSd:   la tarjeta SD del aparato, simulada con una CARPETA del PC (input
//                 webkitdirectory, el mismo mecanismo del Generador) o con ficheros sueltos
//                 (el botón «Cargar fichero» de la SD). Cada entrada es un {File}.
//     - capaFlash: la partición «cartucho» de la flash (1,2 MB), simulada con un Uint8Array
//                 persistible como fichero particion.bin. La marca de validez (el equivalente
//                 de la NVS: CRC y tamaño) vive aparte, en localStorage.
//   El JUEGO NUNCA LEE DE LA SD: elegir copia el GWC a la partición y jugar MONTA el cartucho
//   DESDE la partición (baseDirector.montarGWC con los bytes de la flash simulada), igual que
//   el ESP32 mapeará la partición y leerá con cargaByte() (F9-I02).
//
// LA COPIA (el corazón, F9-I01/I02):
//   1. Si la marca es válida y coincide CRC y tamaño -> NO se copia nada (ahorra tiempo y
//      desgaste).
//   2. Marca INVALIDADA (lo primero, como en el aparato: si se corta a mitad, al arrancar no
//      hay marca y se entra en el selector, nunca en un cartucho a medias).
//   3. Copia por bloques de 4 KB (el sector de flash) con barra de progreso en la pantalla del
//      aparato. Con el «corte simulado» activado, la copia se aborta a mitad para probar el
//      arranque sin marca.
//   4. Verificación: CRC-16/CCITT de la partición vs. el del fichero.
//   5. Marca escrita (CRC + tamaño + nombre) y JUGAR desde la partición.
//
// LA INTERFAZ (F9-I04, sin pestaña nueva):
//   - La LISTA se dibuja EN el canvas del aparato (#pantalla), con una fuente de mapa de bits
//     (5×7, la que llevará el ESP32 en PROGMEM): el elemento seleccionado resaltado en
//     invertido y la barra de progreso de la copia. Select abre y cierra el selector (la
//     partida en marcha se detiene); dentro, Start elige, Stop baja ciclando y los cursores
//     navegan arriba/abajo cuando el estilo los tiene.
//   - El PANEL de la SD (#panelSD), junto a la pantalla: montar la carpeta, la lista con la
//     validez y su motivo, Cargar fichero, Eliminar (con confirmación), el estado de la
//     partición y guardar/cargar particion.bin (al cargar, la marca se RECONSTRUYE del
//     contenido: la NVS simulada viaja con la flash, F9-I06).
//   - El botón ENCENDER (#btnEncender) ejecuta el flujo de arranque del aparato: ¿hay marca
//     válida? -> jugar con el cartucho de la partición; si no -> abrir el selector.
//
// DEPENDENCIAS: baseCartucho (rutinas del GWC), baseDirector (avisar, montarGWC, datos de la
// máquina y enganche de pulsaciones). Script clásico (sin módulos, compatible file://). Se
// carga tras baseCartucho.js; su inicializar() lo llama index.html al final.
// ====================================================================================================

var baseSelector = (function () {
  'use strict';

  // ---------------- Constantes ----------------

  const TAM_BLOQUE = 4096;              // el sector de flash: la copia va por bloques
  const TAM_PARTICION = 1245184;        // 1,2 MB (0x130000), la partición «cartucho» de F9-I02
  const TAM_TROZO_LECTURA = 65536;      // trozo de lectura al validar (64 KB; no se retiene el fichero)
  const CLAVE_MARCA = 'gwSelectorMarca';  // el equivalente de la NVS, en localStorage
  const CODIGO_GWC = 'GWC';             // identificador de la cabecera
  const VERSION_GWC = '1';              // versión que se entiende (el 4º byte)
  const TAM_CABECERA = 14;              // 'GWC'+'1'+'#HHHH#'+u32 tamaño

  /** ¿Está la depuración activa? Llave global GW_DEBUG (index.html). */
  function _debug() {
    return typeof GW_DEBUG !== 'undefined' && GW_DEBUG;
  }

  /**
   * CRC-16/CCITT-FALSE (las mismas constantes del GWC: polinomio 0x1021,
   * inicial 0xFFFF, sin reflejar y sin xor final). Copia local: el
   * módulo es autocontenido para su futuro puerto a C++.
   * @param {Uint8Array} bytes - Datos.
   * @param {number} [crcInicial=0xFFFF] - Estado previo (para leer por trozos).
   * @returns {number} CRC de 16 bits.
   */
  function _crc16(bytes, crcInicial) {
    let crc = (crcInicial === undefined) ? 0xFFFF : crcInicial;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i] << 8;
      for (let k = 0; k < 8; k++)
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc;
  }

  /** El código «#HHHH#» que corresponde a un CRC. */
  function _codigoDeCRC(crc) {
    return '#' + crc.toString(16).toUpperCase().padStart(4, '0') + '#';
  }

  // ---------------- La capa SD (la tarjeta simulada) ----------------

  const sd = { montada: false, ficheros: [] };   // ficheros: [{nombre, file(File), tam}]

  /**
   * Filtra lo que NO es un cartucho de la tarjeta (F9-I01): sin la
   * extensión .gwc, ocultos (que empiezan por punto) y de tamaño cero.
   * @param {File[]} ficheros - Los que llegan (carpeta o botón Cargar fichero).
   * @returns {{aceptados: File[], rechazados: string[]}} Los que entran en la SD y los nombres descartados.
   */
  function _filtrarSD(ficheros) {
    const aceptados = [];
    const rechazados = [];
    for (const f of ficheros) {
      const nombre = f.name;
      const ruta = (f.webkitRelativePath || '').split('/');
      if (ruta.some(p => p.startsWith('.')) || nombre.startsWith('.')) {
        rechazados.push(nombre + ' (oculto)');
        continue;
      }
      if (!/\.gwc$/i.test(nombre)) { rechazados.push(nombre + ' (no es .gwc)'); continue; }
      if (f.size === 0) { rechazados.push(nombre + ' (tamaño cero)'); continue; }
      aceptados.push(f);
    }
    return { aceptados: aceptados, rechazados: rechazados };
  }

  /** Nombre visible del cartucho: el del fichero sin la extensión (F9-I01). */
  function _tituloDe(nombre) {
    return nombre.replace(/\.gwc$/i, '');
  }

  // ---------------- La capa flash (la partición simulada) ----------------

  const flash = new Uint8Array(TAM_PARTICION);
  let marca = { valida: false, crc: 0, tam: 0, nombre: '' };   // el equivalente de la NVS
  let corteSimulado = false;         // F9-I05: aborta la copia a mitad (para probar el arranque sin marca)

  /** La marca a la NVS simulada (localStorage; si no hay, solo en memoria). */
  function _guardarMarca() {
    try {
      if (typeof localStorage !== 'undefined')
        localStorage.setItem(CLAVE_MARCA, JSON.stringify(marca));
    } catch (e) { /* sin almacenamiento: la marca solo vive en memoria */ }
  }

  /** Recupera la marca guardada (al cargar la página). */
  function _recuperarMarca() {
    try {
      if (typeof localStorage === 'undefined') return;
      const texto = localStorage.getItem(CLAVE_MARCA);
      if (!texto) return;
      const m = JSON.parse(texto);
      if (m && typeof m === 'object') marca = Object.assign(marca, m);
    } catch (e) { /* marca corrupta: como si no existiera */ }
  }

  /** Invalida la marca (lo PRIMERO de cada copia, F9-I02). */
  function _invalidarMarca() {
    marca = { valida: false, crc: 0, tam: 0, nombre: '' };
    _guardarMarca();
    _refrescarUI();
  }

  /** La partición vuelve a vacía (todo a 0xFF, como tras un borrado). */
  function _borrarParticion() {
    flash.fill(0xFF);
  }

  /**
   * Borra SOLO los sectores de 4 KB que va a ocupar un cartucho de `tam`
   * bytes (F9-I05): cada borrado de sector es caro en el ESP32, no se
   * toca la partición entera si el cartucho es pequeño. Los bytes por
   * detrás del cartucho quedan como estén (inertes: la marca solo cubre
   * el cartucho).
   * @param {number} tam - Tamaño del cartucho a copiar.
   * @returns {void}
   */
  function _borrarSectores(tam) {
    const sectores = Math.ceil(tam / TAM_BLOQUE);
    flash.fill(0xFF, 0, sectores * TAM_BLOQUE);
  }

  // ---------------- Validación (las rutinas del lector, F05-I13) ----------------

  /**
   * Lee la cabecera y el Bloque 0 de los primeros bytes de un GWC.
   * @param {Uint8Array} inicio - El primer trozo del fichero (>= TAM_CABECERA+5+37+24).
   * @param {number} tamFichero - Tamaño COMPLETO del fichero (lo sabe la capa SD).
   * @returns {{estilo:number, ancho:number, alto:number, crcDeclarado:string}}
   * @throws {Error} Con el motivo corto si no pasa ('cabecera', 'versión', 'tamaño', 'Bloque 0').
   */
  function _leerCabeceraYBloque0(inicio, tamFichero) {
    if (inicio.length < TAM_CABECERA) throw new Error('cabecera');
    if (String.fromCharCode(inicio[0], inicio[1], inicio[2]) !== CODIGO_GWC)
      throw new Error('cabecera');
    if (String.fromCharCode(inicio[3]) !== VERSION_GWC) throw new Error('versión');
    const tamDeclarado = inicio[10] | (inicio[11] << 8) | (inicio[12] << 16) | (inicio[13] << 24);
    if (tamDeclarado >>> 0 !== tamFichero) throw new Error('tamaño');
    const codigoDeclarado = String.fromCharCode(...inicio.slice(4, 10));
    if (!/^#[0-9A-Fa-f]{4}#$/.test(codigoDeclarado)) throw new Error('cabecera');
    // Bloque 0 (Datos Generales): tipo 0 en la dirección TAM_CABECERA.
    if (inicio[TAM_CABECERA] !== 0) throw new Error('Bloque 0');
    // Contrato de la versión GWC1: el Bloque 0 lleva SIEMPRE el nombre de
    // 13 bytes. No se mira el tamaño del bloque: la puerta es la versión
    // de la cabecera (validada arriba); cualquier cambio futuro del
    // formato subirá el dígito de versión.
    const conNombre = true;
    const base = conNombre ? 13 : 0;
    const p = TAM_CABECERA + 5;
    if (inicio.length < p + base + 12) throw new Error('Bloque 0');
    const estilo = inicio[p + base];
    const ancho = inicio[p + base + 1] | (inicio[p + base + 2] << 8);
    const alto = inicio[p + base + 3] | (inicio[p + base + 4] << 8);
    if (!estilo || !ancho || !alto) throw new Error('Bloque 0');
    // El nombre del juego (13 bytes al principio del Bloque 0, F7-I13):
    // para reconstruir la marca al cargar una particion.bin (F9-I06).
    let nombreJuego = '';
    if (conNombre) {
      let fin = '';
      for (let i = 0; i < 13; i++) {
        const c = inicio[p + i];
        if (c < 32 || c > 126) break;          // fin del nombre (NUL, 0xFF...)
        fin += String.fromCharCode(c);
      }
      nombreJuego = fin.trim();
    }
    return { estilo: estilo, ancho: ancho, alto: alto, crcDeclarado: codigoDeclarado, nombreJuego: nombreJuego };
  }

  /**
   * Valida una entrada de la SD COMPLETA (F9-I01): cabecera, CRC,
   * Bloque 0, resolución y botones contra la máquina, y tamaño contra la
   * partición. Lee el fichero POR TROZOS (el CRC necesita el cuerpo
   * entero, pero no se retiene el fichero completo en memoria: el aparato
   * hará lo mismo leyendo por sectores).
   * @param {Object} entrada - {nombre, file, tam} de la capa SD.
   * @returns {Promise<Object>} {valido, motivo, crc, tam, titulo}.
   */
  async function _validarEntrada(entrada) {
    const titulo = _tituloDe(entrada.nombre);
    const res = { valido: false, motivo: null, crc: 0, tam: entrada.tam, titulo: titulo };
    if (entrada.tam > TAM_PARTICION) { res.motivo = 'tamaño'; return res; }
    let crc = 0xFFFF;
    let leido = 0;
    let bloque0 = null;
    while (leido < entrada.tam) {
      const trozo = await entrada.file.slice(leido, leido + TAM_TROZO_LECTURA).arrayBuffer();
      const bytes = new Uint8Array(trozo);
      if (leido === 0) {
        try { bloque0 = _leerCabeceraYBloque0(bytes, entrada.tam); }
        catch (e) { res.motivo = e.message; return res; }
        // Resolución y botones (F9-I01): la máquina manda (F5-I13).
        const pantalla = (typeof baseDirector !== 'undefined') ? baseDirector.pantallaDeSetup() : null;
        if (pantalla && (bloque0.ancho !== pantalla.ancho || bloque0.alto !== pantalla.alto)) {
          res.motivo = 'resolución'; return res;
        }
        const estiloMaquina = (typeof baseDirector !== 'undefined') ? baseDirector.estiloDeSetup() : null;
        if (estiloMaquina && bloque0.estilo > Number(estiloMaquina)) {
          res.motivo = 'botones'; return res;      // más botones que el aparato (F05-I12)
        }
        // El CRC del CUERPO: la cabecera (14 bytes) no entra.
        crc = _crc16(bytes.subarray(TAM_CABECERA), crc);
      } else {
        crc = _crc16(bytes, crc);
      }
      leido += bytes.length;
    }
    res.crc = crc >>> 0;
    // El CRC declarado en la cabecera debe ser el del cuerpo.
    if (bloque0 && bloque0.crcDeclarado.toUpperCase() !== _codigoDeCRC(res.crc)) {
      res.motivo = 'CRC'; return res;
    }
    res.valido = true;
    return res;
  }

  // ---------------- El estado del selector ----------------

  let lista = [];               // [{nombre, titulo, tam}] (solo nombres: F9-I05)
  let indice = 0;               // el elemento seleccionado de la lista
  let activo = false;           // el selector está delante (en el canvas)
  let copiando = false;         // una copia en marcha (bloquea todo lo demás)
  let seleccionPanel = -1;      // la línea elegida del panel de la SD (para Eliminar)

  // Elementos de la interfaz (los mira inicializar; null si no están).
  let ui = null;

  // ---------------- El selector en la pantalla del aparato ----------------

  // Fuente de mapa de bits 5×7 (la que llevará el ESP32 en PROGMEM,
  // F9-I06): cada carácter son 7 filas de 5 bits, el bit 4 es la columna
  // de la izquierda. Solo mayúsculas, dígitos y algunos signos: la lista
  // se pinta en mayúsculas, como en un LCD.
  const FUENTE = {
    'A': [14, 17, 17, 31, 17, 17, 17], 'B': [30, 17, 17, 30, 17, 17, 30],
    'C': [14, 17, 16, 16, 16, 17, 14], 'D': [30, 17, 17, 17, 17, 17, 30],
    'E': [31, 16, 16, 30, 16, 16, 31], 'F': [31, 16, 16, 30, 16, 16, 16],
    'G': [14, 17, 16, 23, 17, 17, 15], 'H': [17, 17, 17, 31, 17, 17, 17],
    'I': [14, 4, 4, 4, 4, 4, 14], 'J': [7, 2, 2, 2, 2, 18, 12],
    'K': [17, 18, 20, 24, 20, 18, 17], 'L': [16, 16, 16, 16, 16, 16, 31],
    'M': [17, 27, 21, 21, 17, 17, 17], 'N': [17, 25, 21, 19, 17, 17, 17],
    'O': [14, 17, 17, 17, 17, 17, 14], 'P': [30, 17, 17, 30, 16, 16, 16],
    'Q': [14, 17, 17, 17, 21, 18, 13], 'R': [30, 17, 17, 30, 20, 18, 17],
    'S': [15, 16, 16, 14, 1, 1, 30], 'T': [31, 4, 4, 4, 4, 4, 4],
    'U': [17, 17, 17, 17, 17, 17, 14], 'V': [17, 17, 17, 17, 17, 10, 4],
    'W': [17, 17, 17, 21, 21, 27, 17], 'X': [17, 17, 10, 4, 10, 17, 17],
    'Y': [17, 17, 10, 4, 4, 4, 4], 'Z': [31, 1, 2, 4, 8, 16, 31],
    '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14],
    '2': [14, 17, 1, 2, 4, 8, 31], '3': [31, 2, 4, 2, 1, 17, 14],
    '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14],
    '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
    '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
    ' ': [0, 0, 0, 0, 0, 0, 0], '-': [0, 0, 0, 14, 0, 0, 0],
    '.': [0, 0, 0, 0, 0, 12, 12], '_': [0, 0, 0, 0, 0, 0, 31],
    '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8],
    '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4],
    ':': [0, 12, 12, 0, 12, 12, 0], '/': [1, 1, 2, 4, 8, 16, 16],
    '+': [0, 4, 4, 31, 4, 4, 0], ',': [0, 0, 0, 0, 12, 4, 8]
  };

  /** ¿Tiene el estilo de la máquina los botones 0..3 (cursores)? */
  function _tieneBoton(numero) {
    const el = document.querySelector('.botonFisico[data-numero="' + numero + '"]');
    return !!el;
  }

  /** Botón que SUBE y botón que BAJA en el estilo activo (F9-I04). */
  function _botonesDeNavegacion() {
    return {
      subir: _tieneBoton('2') ? '2' : (_tieneBoton('0') ? '0' : null),
      bajar: _tieneBoton('3') ? '3' : (_tieneBoton('1') ? '1' : null)
    };
  }

  /**
   * Escribe un texto con la fuente de mapa de bits. Los caracteres que no
   * están en la fuente se pintan como hueco. Devuelve la x al terminar.
   * @param {CanvasRenderingContext2D} ctx - Contexto del canvas.
   * @param {string} texto - Texto (se pasa a mayúsculas).
   * @param {number} x - Origen x.
   * @param {number} y - Origen y (la parte alta de la fila).
   * @param {number} esc - Escala del punto (1 = 5×7 píxeles).
   * @param {string} color - Color del tinta ('#000000' o '#FFFFFF').
   * @returns {number} La x tras el texto.
   */
  function _texto(ctx, texto, x, y, esc, color) {
    ctx.fillStyle = color;
    const t = String(texto).toUpperCase();
    for (const car of t) {
      const glifos = FUENTE[car];
      if (glifos) {
        for (let fila = 0; fila < 7; fila++) {
          const bits = glifos[fila];
          for (let col = 0; col < 5; col++) {
            if (bits & (1 << (4 - col)))
              ctx.fillRect(x + col * esc, y + fila * esc, esc, esc);
          }
        }
      }
      x += 6 * esc;      // 5 de glifo + 1 de separación
    }
    return x;
  }

  /** Ancho en píxeles de un texto pintado con la fuente. */
  function _anchoTexto(texto, esc) {
    return String(texto).length * 6 * esc;
  }

  /** Recorta un texto a lo que cabe en maxCar caracteres (con '..'). */
  function _recortar(texto, maxCar) {
    const t = String(texto).toUpperCase();
    return t.length <= maxCar ? t : t.slice(0, Math.max(1, maxCar - 2)) + '..';
  }

  const ALTO_LINEA = 20;         // alto de cada línea de la lista (escala 2: 14 de glifo + 6)

  /**
   * Pinta el selector en el canvas del aparato: fondo liso, título en
   * invertido, la lista paginada con el elemento seleccionado resaltado y
   * una línea de estado con la partición. Sin framebuffer: rectángulos
   * directos, igual que hará el ESP32 (F9-I01).
   * @returns {void}
   */
  function _pintar() {
    if (!activo || copiando) return;      // la copia pinta SU barra
    const canvas = document.getElementById('pantalla');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const ancho = canvas.width, alto = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, ancho, alto);
    const esc = 2;

    // Título en invertido
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, ancho, ALTO_LINEA);
    _texto(ctx, 'SELECTOR DE CARTUCHOS', 4, 3, esc, '#FFFFFF');

    // Lista paginada
    const lineasUtiles = Math.floor((alto - ALTO_LINEA * 2) / ALTO_LINEA);
    if (!sd.montada) {
      _texto(ctx, 'SIN TARJETA SD', 4, ALTO_LINEA + 6, esc, '#000000');
      _texto(ctx, 'MONTA UNA CARPETA EN EL PANEL', 4, ALTO_LINEA + 6 + ALTO_LINEA, esc, '#000000');
    } else if (lista.length === 0) {
      _texto(ctx, 'LA TARJETA NO TIENE CARTUCHOS', 4, ALTO_LINEA + 6, esc, '#000000');
    } else {
      if (indice >= lista.length) indice = 0;
      const pagina = Math.floor(indice / lineasUtiles);
      const primera = pagina * lineasUtiles;
      for (let i = primera; i < Math.min(lista.length, primera + lineasUtiles); i++) {
        const fila = i - primera;
        const y = ALTO_LINEA + 4 + fila * ALTO_LINEA;
        const e = lista[i];
        const texto = _recortar(e.titulo, Math.floor((ancho - 20) / (6 * esc)));
        if (i === indice) {           // el seleccionado, en invertido
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, y - 2, ancho, ALTO_LINEA);
          _texto(ctx, texto, 4, y, esc, '#FFFFFF');
        } else {
          _texto(ctx, texto, 4, y, esc, '#000000');
        }
      }
    }

    // Línea de estado: la partición
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, alto - ALTO_LINEA, ancho, ALTO_LINEA);
    const estado = marca.valida
      ? 'EN FLASH: ' + _recortar(_tituloDe(marca.nombre), Math.floor(ancho / (6 * esc)) - 16)
      : 'FLASH VACIA';
    _texto(ctx, estado, 4, alto - ALTO_LINEA + 3, esc, '#FFFFFF');
  }

  /**
   * Pinta la barra de progreso de la copia (F9-I02): rectángulo con su
   * borde y el relleno al porcentaje, con el texto debajo. La llama la
   * copia entre bloque y bloque.
   * @param {string} texto - Lo que se está haciendo.
   * @param {number} hecho - Bytes copiados.
   * @param {number} total - Bytes a copiar.
   * @returns {void}
   */
  function _pintarProgreso(texto, hecho, total) {
    const canvas = document.getElementById('pantalla');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const ancho = canvas.width, alto = canvas.height;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, ancho, alto);
    const esc = 2;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, ancho, ALTO_LINEA);
    _texto(ctx, _recortar(texto, Math.floor(ancho / (6 * esc)) - 3), 4, 3, esc, '#FFFFFF');
    const margen = 16;
    const anchoBarra = ancho - margen * 2;
    const yBarra = Math.floor(alto / 2) - 10;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(margen, yBarra, anchoBarra, ALTO_LINEA);
    const pct = total > 0 ? Math.min(1, hecho / total) : 0;
    ctx.fillRect(margen + 2, yBarra + 2, Math.round((anchoBarra - 4) * pct), ALTO_LINEA - 4);
    _texto(ctx, Math.round(pct * 100) + '%', margen, yBarra + ALTO_LINEA + 10, esc, '#000000');
  }

  /** Un respiro al navegador entre bloque y bloque (para que se pinte la barra). */
  function _respirar() {
    return new Promise(r => setTimeout(r, 0));
  }

  // ---------------- Explorar y elegir ----------------

  /**
   * EXPLORAR (F9-I05): deja la lista ordenada alfabéticamente con SOLO el
   * nombre de cada cartucho, leído del Bloque 0 con los primeros bytes
   * del fichero. Validar cada fichero entero (CRC del cuerpo) es caro:
   * la validación completa se hace AL ELEGIR.
   * @returns {Promise<Object[]>} La lista con {nombre, titulo, tam}.
   */
  async function explorar() {
    const orden = sd.ficheros.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
    const nueva = [];
    for (const entrada of orden) nueva.push(await _tituloDeEntrada(entrada));
    lista = nueva;
    if (indice >= lista.length) indice = 0;
    _refrescarUI();
    return lista;
  }

  /**
   * Nombre de un cartucho para la lista: lee SOLO el principio del
   * fichero (cabecera + Bloque 0) y saca el nombre del juego. Si no se
   * puede leer, el nombre del fichero (la validación completa avisará
   * al elegir).
   * @param {Object} entrada - {nombre, file, tam} de la capa SD.
   * @returns {Promise<Object>} {nombre, titulo, tam}.
   */
  async function _tituloDeEntrada(entrada) {
    let titulo = _tituloDe(entrada.nombre);
    try {
      const trozo = await entrada.file.slice(0, 256).arrayBuffer();
      const bloque0 = _leerCabeceraYBloque0(new Uint8Array(trozo), entrada.tam);
      if (bloque0.nombreJuego) titulo = bloque0.nombreJuego;
    } catch (e) { /* cabecera ilegible: nombre del fichero */ }
    return { nombre: entrada.nombre, titulo: titulo, tam: entrada.tam };
  }

  /**
   * Copia el fichero a la partición POR BLOQUES DE 4 KB con progreso
   * (y el corte simulado de las pruebas). Borra SOLO los sectores que
   * va a ocupar el cartucho (F9-I05); los bytes por detrás quedan como
   * estén (inertes: la marca solo cubre el cartucho).
   * @param {Object} entrada - La entrada de la capa SD.
   * @param {number} tam - Tamaño del fichero.
   * @returns {Promise<boolean>} false si el corte simulado abortó la copia.
   */
  async function _copiarPorBloques(entrada, tam) {
    _borrarSectores(tam);
    let escrito = 0;
    while (escrito < tam) {
      const n = Math.min(TAM_BLOQUE, tam - escrito);
      const trozo = await entrada.file.slice(escrito, escrito + n).arrayBuffer();
      flash.set(new Uint8Array(trozo), escrito);
      escrito += n;
      _pintarProgreso('COPIANDO ' + _recortar(_tituloDe(entrada.nombre), 20), escrito, tam);
      await _respirar();
      if (corteSimulado && escrito >= Math.floor(tam / 2) && escrito < tam) {
        // Corte simulado (F9-I01): la copia muere a mitad. La marca ya
        // está invalidada: al arrancar se entra en el selector.
        if (_debug()) console.warn('[selector] corte simulado a los ' + escrito + ' bytes');
        return false;
      }
    }
    return true;
  }

  /**
   * ELEGIR (F9-I05): valida el fichero COMPLETO AL ELEGIR (con pantalla
   * de VALIDANDO: la lista solo trae nombres), invalida la marca, borra
   * solo los sectores del cartucho, copia por bloques con progreso,
   * verifica recalculando el CRC de la partición, escribe la marca y
   * JUEGA DESDE LA PARTICIÓN.
   * @param {number} i - Índice en la lista.
   * @param {Object} [opciones] - {jugar:boolean} (por defecto true).
   * @returns {Promise<{ok:boolean, motivo:?string, copiado:boolean}>}
   */
  async function elegir(i, opciones) {
    const jugar = !(opciones && opciones.jugar === false);
    if (copiando) return { ok: false, motivo: 'ya hay una copia en marcha', copiado: false };
    if (i < 0 || i >= lista.length) return { ok: false, motivo: 'índice fuera de la lista', copiado: false };
    const e = lista[i];
    const entrada = sd.ficheros.find(f => f.nombre === e.nombre);
    if (!entrada) return { ok: false, motivo: 'el fichero ya no está en la tarjeta', copiado: false };
    copiando = true;
    try {
      // 1. Validación completa AL ELEGIR (F9-I05): pantalla de VALIDANDO
      //    mientras corre el CRC del cuerpo.
      if (activo) {
        _pintarProgreso('VALIDANDO ' + _recortar(e.titulo, 20), 0, 0);
        await _respirar();
      }
      const valido = await _validarEntrada(entrada);
      if (!valido.valido) {
        copiando = false;
        if (activo) _pintar();       // la lista vuelve a la pantalla
        if (typeof baseDirector !== 'undefined') {
          baseDirector.avisarError('Cartucho no válido: ' + valido.motivo);
        }
        return { ok: false, motivo: valido.motivo, copiado: false };
      }
      // 2. Marca fuera (lo primero), 3. copia por bloques, 4. verificar.
      _invalidarMarca();
      const completo = await _copiarPorBloques(entrada, e.tam);
      if (!completo) {
        copiando = false;
        if (activo) _pintar();       // la lista vuelve a la pantalla
        return { ok: false, motivo: 'corte simulado', copiado: false };
      }
      const crcParticion = _crc16(flash.subarray(TAM_CABECERA, valido.tam)) >>> 0;
      if (crcParticion !== valido.crc) {
        _invalidarMarca();           // la verificación no pasa: sin marca
        copiando = false;
        if (activo) _pintar();
        return { ok: false, motivo: 'la verificación no coincide', copiado: false };
      }
      // 5. Marca escrita (el equivalente de la NVS).
      marca = { valida: true, crc: valido.crc, tam: valido.tam, nombre: entrada.nombre };
      _guardarMarca();
      copiando = false;
      _refrescarUI();
      if (jugar) await _jugar();
      return { ok: true, motivo: null, copiado: true };
    } catch (err) {
      copiando = false;
      _invalidarMarca();
      if (typeof baseDirector !== 'undefined') baseDirector.avisarError('El selector no pudo copiar: ' + err.message);
      return { ok: false, motivo: err.message, copiado: false };
    }
  }

  /**
   * JUGAR (F9-I04): monta el cartucho DESDE LA PARTICIÓN, nunca desde el
   * fichero. Los bytes leen de la flash simulada y entran por el MISMO
   * flujo de carga que un .gwc del disco (baseDirector.montarGWC). Tras
   * montar, arranca la partida (tipo 0), como pulsar Start.
   * @returns {Promise<boolean>} true si la partida quedó en marcha.
   */
  async function _jugar() {
    if (!marca.valida || marca.tam <= 0 || marca.tam > TAM_PARTICION) {
      if (typeof baseDirector !== 'undefined')
        baseDirector.avisarError('El selector no tiene un cartucho válido en la partición.');
      return false;
    }
    activo = false;                    // la pantalla vuelve a ser del juego
    const bytes = flash.subarray(0, marca.tam);
    const ok = await baseDirector.montarGWC(marca.nombre, bytes);
    if (!ok) return false;
    if (typeof juegoDirector !== 'undefined' && typeof juegoDirector.arrancar === 'function') {
      juegoDirector.arrancar(0);       // el TIPO de Start (F9-I03: los tipos 0/1/2 se quedan)
    }
    return true;
  }

  // ---------------- El flujo de arranque (el botón Encender) ----------------

  /**
   * LIMPIA LA FLASH (F9-I05, decisión al desarrollar): deja la partición
   * como recién borrada (todo a 0xFF) y SIN marca, para ver cómo se
   * comporta el aparato sin nada en la memoria: Encender debe abrir el
   * selector, nunca jugar un cartucho fantasma. Con confirmación, como
   * Eliminar (con GW_DEBUG no se pide, criterio D8). No toca la partida
   * en curso (el juego ya tiene sus bytes en RAM).
   * @param {boolean} [pedirConfirmacion=true] - false lo llama el cambio
   *   de máquina del simulador (F9-I06), que ya pide SU confirmación.
   * @returns {boolean} true si se limpió.
   */
  function limpiarFlash(pedirConfirmacion) {
    if (copiando) return false;
    if (pedirConfirmacion !== false && !_debug() &&
      !window.confirm('¿Borrar la partición de la flash? Se pierde el cartucho activo (la SD no se toca).')) return false;
    _borrarParticion();
    _invalidarMarca();            // marca vacía, guardada y UI refrescada
    if (activo) _pintar();        // el selector delante repinta su línea de estado
    if (typeof baseDirector !== 'undefined') baseDirector.avisar(
      'Flash limpia: la partición está borrada y sin marca; Encender abrirá el selector.');
    return true;
  }

  /**
   * ENCENDER (F9-I04): la lógica de la marca del arranque del aparato
   * (F9-I02). ¿Hay marca válida y la partición la cumple (CRC)? -> jugar
   * con el cartucho de la flash simulada. Si no -> abrir el selector.
   * @returns {Promise<boolean>} true si se puso a jugar.
   */
  async function encender() {
    if (marca.valida && marca.tam > 0 && marca.tam <= TAM_PARTICION &&
      _crc16(flash.subarray(TAM_CABECERA, marca.tam)) >>> 0 === marca.crc) {
      return await _jugar();
    }
    abrir();
    return false;
  }

  // ---------------- Abrir, cerrar y pulsaciones del selector ----------------

  /**
   * ABRE el selector en la pantalla del aparato (lo llama _pulsarSistema
   * con Select, finDePartida tras el stop de Select, o Encender sin
   * marca). Explora la tarjeta y pinta la lista.
   * @returns {Promise<void>}
   */
  async function abrir() {
    activo = true;
    if (typeof baseDirector !== 'undefined') baseDirector.avisar(
      'Selector de cartuchos: Start elige, Stop baja, Select cierra.');
    if (sd.montada) await explorar();
    _pintar();
    _refrescarUI();
  }

  /**
   * CIERRA el selector (Select dentro del selector): la pantalla vuelve
   * a como estaba al idle (el fondo del cartucho, o el neutro).
   * @returns {void}
   */
  function cerrar() {
    activo = false;
    if (typeof baseDirector !== 'undefined' && typeof baseDirector.pintarFondoMaquina === 'function')
      baseDirector.pintarFondoMaquina();
    if (typeof baseDirector !== 'undefined') baseDirector.avisar('Selector cerrado.');
    _refrescarUI();
  }

  /** ¿Está el selector delante? (lo consulta _pulsarBoton, F9-I04). */
  function estaActivo() {
    return activo;
  }

  /**
   * Las pulsaciones DENTRO del selector (las despacha _pulsarBoton
   * mientras el selector está delante): Start elige, Stop baja ciclando,
   * Select cierra y los cursores navegan arriba/abajo cuando el estilo
   * los tiene (F9-I04).
   * @param {string} numero - El número del botón físico.
   * @returns {void}
   */
  function pulsar(numero) {
    if (!activo || copiando) return;
    const nav = _botonesDeNavegacion();
    if (numero === '6') {                        // Start: elegir y jugar
      if (lista.length > 0) { elegir(indice); }
      return;
    }
    if (numero === '7') {                        // Stop: baja ciclando
      if (lista.length > 0) { indice = (indice + 1) % lista.length; _pintar(); }
      return;
    }
    if (numero === '8') { cerrar(); return; }    // Select: cerrar
    if (nav.subir && numero === nav.subir) {     // cursor arriba
      if (lista.length > 0) { indice = (indice + lista.length - 1) % lista.length; _pintar(); }
      return;
    }
    if (nav.bajar && numero === nav.bajar) {     // cursor abajo
      if (lista.length > 0) { indice = (indice + 1) % lista.length; _pintar(); }
      return;
    }
    // Cualquier otro botón del juego: sin función en el selector.
  }

  // ---------------- La SD del panel ----------------

  /**
   * MONTA la carpeta que hace de tarjeta (el input webkitdirectory).
   * SUSTITUYE lo que hubiera montado (es otra tarjeta).
   * @param {FileList|File[]} ficheros - Los ficheros del input.
   * @returns {Object} {montados, rechazados} para la barra de estado.
   */
  function montarCarpeta(ficheros) {
    const listaArchivos = Array.from(ficheros || []);
    const { aceptados, rechazados } = _filtrarSD(listaArchivos);
    // FAT32: los nombres de la raíz /cartuchos son únicos (se ignoran repetidos).
    const vistos = new Set();
    sd.ficheros = [];
    for (const f of aceptados) {
      if (vistos.has(f.name)) { rechazados.push(f.name + ' (repetido)'); continue; }
      vistos.add(f.name);
      sd.ficheros.push({ nombre: f.name, file: f, tam: f.size });
    }
    sd.montada = true;
    indice = 0;
    _refrescarUI();
    if (activo) explorar().then(_pintar);
    return { montados: sd.ficheros.length, rechazados: rechazados };
  }

  /**
   * AÑADE ficheros a la tarjeta (el botón «Cargar fichero»: meter un
   * .gwc en la SD). Si no había tarjeta montada, la monta.
   * @param {FileList|File[]} ficheros
   * @returns {Object} {montados, rechazados}
   */
  function cargarFicheros(ficheros) {
    const listaArchivos = Array.from(ficheros || []);
    const { aceptados, rechazados } = _filtrarSD(listaArchivos);
    for (const f of aceptados) {
      if (sd.ficheros.some(x => x.nombre === f.name)) { rechazados.push(f.name + ' (repetido)'); continue; }
      sd.ficheros.push({ nombre: f.name, file: f, tam: f.size });
    }
    sd.montada = true;
    _refrescarUI();
    if (activo) explorar().then(_pintar);
    return { montados: aceptados.length, rechazados: rechazados };
  }

  /**
   * ELIMINA un fichero de la tarjeta (con confirmación, como en el
   * aparato; con GW_DEBUG no se pide, criterio D8).
   * @param {string} nombre - El nombre del fichero en la SD.
   * @returns {boolean} true si se eliminó.
   */
  function eliminar(nombre) {
    const i = sd.ficheros.findIndex(f => f.nombre === nombre);
    if (i < 0) return false;
    if (!_debug() && !window.confirm('¿Eliminar ' + nombre + ' de la SD?')) return false;
    sd.ficheros.splice(i, 1);
    if (seleccionPanel >= sd.ficheros.length) seleccionPanel = sd.ficheros.length - 1;
    _refrescarUI();
    if (activo) explorar().then(_pintar);
    return true;
  }

  // ---------------- particion.bin (persistir la partición) ----------------

  /**
   * Guarda la partición como fichero particion.bin (la simulación
   * sobrevive a recargar la página).
   * @returns {void}
   */
  function guardarParticion() {
    const copia = new Uint8Array(marca.valida ? Math.max(marca.tam, 1) : TAM_PARTICION);
    copia.set(flash.subarray(0, copia.length));
    const blob = new Blob([copia], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'particion.bin';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /**
   * Carga una partición guardada (particion.bin): REEMPLAZA la flash
   * entera (borrado previo, como en el aparato) y RECONSTRUYE la marca
   * desde el contenido cargado (F9-I06): la NVS simulada viaja con la
   * flash. Si la partición trae un cartucho válido (cabecera, tamaño
   * declarado y CRC del cuerpo), queda marca válida y Encender juega
   * directo; si no, marca vacía y Encender abre el selector. Así no
   * depende de la marca que hubiera en este navegador.
   * @param {File} fichero - El .bin elegido.
   * @returns {Promise<{ok:boolean, motivo:?string}>}
   */
  async function cargarParticion(fichero) {
    const bytes = new Uint8Array(await fichero.arrayBuffer());
    if (bytes.length > TAM_PARTICION)
      return { ok: false, motivo: 'el fichero es mayor que la partición' };
    _borrarParticion();
    flash.set(bytes, 0);
    marca = _marcaDeLaParticion(bytes.length);
    _guardarMarca();
    _refrescarUI();
    return { ok: true,
      motivo: marca.valida ? null : 'la partición no contiene un cartucho válido: sin marca' };
  }

  /**
   * Reconstruye la marca desde el CONTENIDO de la partición (F9-I06):
   * valida el GWC que haya al principio (cabecera, versión, tamaño
   * declarado y CRC del cuerpo) y devuelve la marca que le corresponde.
   * Es lo que haría el aparato si la NVS se perdiera y la flash no.
   * @param {number} tamContenido - Bytes útiles escritos en la partición.
   * @returns {Object} La marca recalculada {valida, crc, tam, nombre}.
   */
  function _marcaDeLaParticion(tamContenido) {
    const vacia = { valida: false, crc: 0, tam: 0, nombre: '' };
    if (tamContenido < TAM_CABECERA + 5) return vacia;
    let bloque0;
    try {
      bloque0 = _leerCabeceraYBloque0(
        flash.subarray(0, Math.min(tamContenido, TAM_TROZO_LECTURA)), tamContenido);
    } catch (e) { return vacia; }
    const crc = _crc16(flash.subarray(TAM_CABECERA, tamContenido)) >>> 0;
    if (bloque0.crcDeclarado.toUpperCase() !== _codigoDeCRC(crc)) return vacia;
    return { valida: true, crc: crc, tam: tamContenido,
      nombre: bloque0.nombreJuego || 'particion.bin' };
  }

  // ---------------- El panel de la SD (interfaz) ----------------

  /** Los ids del panel (F9-I04). */
  const IDS_UI = {
    panel: 'panelSD', lista: 'listaSD', btnMontar: 'btnSDMontar', btnCargar: 'btnSDCargar',
    btnEliminar: 'btnSDEliminar', estadoParticion: 'estadoParticion',
    btnParticionGuardar: 'btnParticionGuardar', btnParticionCargar: 'btnParticionCargar',
    sdCorte: 'sdCorte', btnEncender: 'btnEncender', btnFlashLimpiar: 'btnFlashLimpiar',
    infoFlash: 'infoFlash',
    inputCarpeta: 'carpetaSD', inputFicheros: 'ficheroSD', inputParticion: 'ficheroParticion'
  };

  /** Texto del indicador de la memoria flash (F9-I04). */
  function _textoFlash() {
    if (!marca.valida) return 'Flash: vacía';
    const kb = (marca.tam / 1024).toFixed(1);
    return 'Flash: ' + _tituloDe(marca.nombre) + ' (' + kb + ' KB de ' +
      Math.floor(TAM_PARTICION / 1024) + ')';
  }

  /** Repinta el panel de la SD, el estado de la partición y el indicador flash. */
  function _refrescarUI() {
    if (!ui) return;
    // Lista solo con nombres (F9-I05): la validez se comprueba al elegir
    const ul = ui.lista;
    ul.replaceChildren();
    lista.forEach((e, i) => {
      const li = document.createElement('li');
      li.textContent = e.nombre;
      li.className = i === seleccionPanel ? ' sel' : '';
      li.addEventListener('click', () => { seleccionPanel = i; indice = i; _refrescarUI(); if (activo) _pintar(); });
      ul.appendChild(li);
    });
    ui.btnEliminar.disabled = seleccionPanel < 0 || seleccionPanel >= lista.length;
    // Estado de la partición
    ui.estadoParticion.textContent = _textoFlash();
    // Indicador de la flash
    if (ui.infoFlash) ui.infoFlash.textContent = _textoFlash();
  }

  /** ¿Hay algún elemento del panel? (index.html con el selector integrado). */
  function _mirarUI() {
    const faltan = Object.keys(IDS_UI).filter(k => !document.getElementById(IDS_UI[k]));
    if (faltan.length === Object.keys(IDS_UI).length) return false;   // sin panel: solo módulo
    if (faltan.length > 0) {
      console.error('[selector] index.html desactualizado: faltan los ids ' +
        faltan.map(i => '"' + i + '"').join(', ') + '.');
      return false;
    }
    ui = {};
    for (const k of Object.keys(IDS_UI)) ui[k] = document.getElementById(IDS_UI[k]);
    return true;
  }

  /**
   * Cablea el panel de la SD y el botón Encender. Lo llama index.html al
   * final (una vez registrados todos los módulos).
   * @returns {void}
   */
  function inicializar() {
    _recuperarMarca();
    if (!_mirarUI()) return;
    ui.btnMontar.addEventListener('click', () => ui.inputCarpeta.click());
    ui.btnCargar.addEventListener('click', () => ui.inputFicheros.click());
    ui.btnParticionCargar.addEventListener('click', () => ui.inputParticion.click());
    ui.btnEliminar.addEventListener('click', () => {
      if (seleccionPanel >= 0 && seleccionPanel < lista.length)
        eliminar(lista[seleccionPanel].nombre);
    });
    ui.btnParticionGuardar.addEventListener('click', guardarParticion);
    if (ui.btnFlashLimpiar) ui.btnFlashLimpiar.addEventListener('click', () => limpiarFlash());
    ui.sdCorte.addEventListener('change', () => { corteSimulado = ui.sdCorte.checked; });
    ui.btnEncender.addEventListener('click', () => encender());
    ui.inputCarpeta.addEventListener('change', () => {
      const r = montarCarpeta(ui.inputCarpeta.files);
      baseDirector.avisar('SD montada: ' + r.montados + ' cartucho(s)' +
        (r.rechazados.length ? ' — descartados: ' + r.rechazados.join(', ') : ''));
      ui.inputCarpeta.value = '';
    });
    ui.inputFicheros.addEventListener('change', () => {
      const r = cargarFicheros(ui.inputFicheros.files);
      baseDirector.avisar('SD: ' + r.montados + ' fichero(s) añadidos' +
        (r.rechazados.length ? ' — descartados: ' + r.rechazados.join(', ') : ''));
      ui.inputFicheros.value = '';
    });
    ui.inputParticion.addEventListener('change', async () => {
      if (ui.inputParticion.files.length) {
        const r = await cargarParticion(ui.inputParticion.files[0]);
        if (r.ok) baseDirector.avisar('Partición cargada de particion.bin' +
          (r.motivo ? ' (' + r.motivo + ')' : ''));
        else baseDirector.avisarError('particion.bin NO cargada: ' + r.motivo);
      }
      ui.inputParticion.value = '';
    });
    _refrescarUI();
    if (_debug()) console.info('[selector] panel de la SD cableado (partición de ' +
      Math.floor(TAM_PARTICION / 1024) + ' KB)');
  }

  // ---------------- API pública ----------------

  return {
    inicializar: inicializar,
    // El selector en pantalla
    abrir: abrir, cerrar: cerrar, estaActivo: estaActivo, pulsar: pulsar,
    // La lógica (la misma que irá al C++, F9-I07)
    explorar: explorar, elegir: elegir, encender: encender,
    // La capa SD
    montarCarpeta: montarCarpeta, cargarFicheros: cargarFicheros, eliminar: eliminar,
    // La capa flash y la marca
    guardarParticion: guardarParticion, cargarParticion: cargarParticion, limpiarFlash: limpiarFlash,
    fijarCorteSimulado: (valor) => { corteSimulado = !!valor; },
    // Estado (para el panel y las pruebas S8)
    lista: () => lista.map(e => Object.assign({}, e)),
    indiceActual: () => indice,
    sdMontada: () => sd.montada,
    marcaActual: () => Object.assign({}, marca),
    tamParticion: () => TAM_PARTICION,
    bytesParticion: () => flash.subarray(0, marca.valida ? marca.tam : TAM_PARTICION),
    copiando: () => copiando,
    // Utilidades compartidas (las mismas constantes que el formato GWC)
    crc16: _crc16, codigoDeCRC: _codigoDeCRC
  };

})();
