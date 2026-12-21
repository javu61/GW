// pruebas/pruebasDirector.js — Pruebas del DIRECTOR del editor (baseDirector): carga de cartuchos
// ================================================================================================
// PROPÓSITO
//   Cargan cartuchos por los inputs del diseñador, como si el usuario los eligiera, y comprueban
//   en qué estado queda el diseñador. TODAS sustituyen el cartucho cargado (el botón avisa).
//   Necesitan los cartuchos de ejemplo del proyecto (pruebas/cartuchos (setup2.json, cartucho_GWI.zip
//   y cartucho_GWB.zip), que leen por URL: GeneradorGW.html debe abrirse por un servidor local.
//
// PRUEBAS (grupo «director»)
//   D5  (F5-I19) Un GWC sin máquina previa NO carga y da un error claro. Requiere la página
//       RECIÉN cargada: debe ser la PRIMERA de la suite (y D6 la sigue).
//   D6  (F5-I19) Carga SIN setup: un GWB con estilo declarado y un GWI cargan y poblan Setup
//       y Cartucho; #estado avisa «Setup derivado del cartucho».
//   D1  Cargar un GWC tras un GWI no deja la autoría del GWI viva (editable, Guardar, Generar).
//   D2  Un cartucho que no arranca la autoría no deja habilitados Guardar, Generar ni el Editor.
//   D3  Un cartucho incompatible con la máquina NO destruye el cartucho que ya estaba cargado.
//   D4  (F5-I17) Cargar un GWB sobre un GWI con autoría avisa del historial que se descarta;
//       recargar el mismo GWI, no.
//   D7  (F5-I19) Cambio de máquina EN CALIENTE: tras un setup2, cargar un GWB de estilo 4
//       re-ajusta esqueleto, botonera, lienzo, sprites y título (y avisa de setup derivado).
//   D8  (F5-I19) El botón «Limpiar» de la Carga REINICIA: sin setup ni cartucho, máquina
//       oculta, pestaña Carga delante y las pestañas de datos deshabilitadas; el Simulador
//       sigue habilitado (F9-I08: nunca se deshabilita, sin Setup monta la máquina por
//       defecto); repetido sin nada cargado es idempotente y no rompe.
//   D9  (F5-I20) Aplicar/cargar un setup PROPAGA a la ficha de Cartucho todos los datos
//       comunes (nombre, memoria, ColorFondo + estilo/resolución); a la inversa, la
//       memoria del setup derivado sale del cartucho, subcampo a subcampo. Con
//       cartucho en memoria pide SIEMPRE confirmación (cancelar conserva, confirmar
//       aplica) y con GW_DEBUG no se pide (criterio D8).
//   D10 (F5-I21) Ajuste de resolución (modelo simple): SOLO cambia la resolución
//       declarada (setup, ficha y canvas del aparato); el JUEGO NO SE REESCALA nunca
//       (img_s, sprites y segmentos quedan igual: el emulador reescala al vuelo y el
//       GWC escala al generar). Fuera de rango (F5-I16) se rechaza sin tocar nada; la
//       ventana muestra actuales, nuevos, factor de escala y si afecta a los
//       segmentos; cancelar conserva todo.
//   D11 (A02) El fondo del GWC en el emulador: un GWC con Bloque 5 reconstruye la
//       img_f YA escalada y la pinta; el ColorFondo del Bloque 0 queda debajo.
//   D12 (F6-I19) La pestaña Generador en DOS partes: se habilita con un
//       cartucho editable (como el Editor); arriba «Manifiestos» (el selector
//       de los manifiestos cargados, deshabilitado sin lista) y abajo
//       «Manifiesto nuevo» (el botón Generar manifiesto y los CUATRO
//       selectores: Destino, Tipo, GWC —libre en ambos tipos—
//       y Fondo, con su restricción del Mega); la barra trae Cargar directorio,
//       Generar Programa y Generar .h; la nota es indicativo VIVO de la
//       combinación o del manifiesto elegido.
//   D13 (F6-I19, los manifiestos salen del directorio) Generación Mega +
//       Prueba + h: Cargar directorio lee el FileList de carpetaGenerador (aquí
//       simulado con los ficheros REALES del repositorio y
//       webkitRelativePath), se queda con los .json de tipo GWM y version 1
//       y descarta el resto; el manifiesto elegido es la ÚNICA fuente: si
//       su formatoGWC no es GWC1, o si un fichero OBLIGATORIO (entrada sin
//       «opcional») falta o está sin contenido, da ERROR y no genera (una
//       entrada «opcional» que falta solo avisa y no viaja);
//       el manifiesto bueno (sistemas_externos/mega_prueba_3_h.json)
//       baja UN paquete ZIP con SOLO sus ficheros + include/gwc.h (el GWC sin
//       bloque de fondo, revalidado con leerGWC) + include/config.h, SIN el
//       manifiesto y SIN peticiones de red; el fondo del manifiesto es el
//       que se usa al generar (siempre explícito, sin «*») y la nota lo
//       describe; Generar manifiesto deriva del directorio el .json con el
//       fondo del selector, igual al real.
//   D14 (F6-I18) Cambiar el fondo o la portada SIN limpiar: con la misma
//       img_s, el Aplicar de la pestaña Cartucho actúa EN CALIENTE (fondo
//       y portada en memoria, datos no destructivos de la ficha) y los
//       segmentos y su autoría quedan como estaban; cambiar img_s sigue
//       reconstruyendo el cartucho y limpiando la memoria.
//
// FUNCIONES
//   _estado              Lo que ve el usuario: tipo y nombre del cartucho, botones y pestañas.
//   _gwbModificado       El GWB de ejemplo con el JSON y la imagen img_s cambiados (en memoria).
//   _pruebaD1 ... _pruebaD14
//                        Una función por prueba (D5/D6/D7/D8: F5-I19; D9: F5-I20;
//                        D10: F5-I21; D11: A02; D12 y D13: F6-I19; D14: F6-I18).
//
// USO
//   Pestaña «Pruebas» (GeneradorGW.html por servidor local con GW_DEBUG) o, en consola:
//     pruebas\Lanzar.bat director
// ================================================================================================
'use strict';

(function () {
  if (typeof Pruebas === 'undefined') return;     // en Node solo cuenta el lanzador del final
  const U = Pruebas.util;

  const _estado = () => ({
    tipo: baseDirector.datosCartucho() ? baseDirector.datosCartucho().tipo : null,
    nombre: baseDirector.datosCartucho() ? baseDirector.datosCartucho().nombre : null,
    imgS: !!baseDirector.imagenSegmentos(),
    guardar: !document.getElementById('btnGuardar').disabled,
    generar: !document.getElementById('btnGenerar').disabled,
    pesEditor: !document.getElementById('pesEditor').disabled
  });

  /**
   * El GWB de ejemplo (cartucho_GWB.zip) con cambios, empaquetado de nuevo en memoria.
   * @param {function(Object): void} cambiarJson - Modifica el JSON del cartucho.
   * @param {boolean} [imgSBlanca] - Sustituye img_s por una imagen toda blanca.
   * @returns {Promise<File>}
   */
  async function _gwbModificado(cambiarJson, imgSBlanca) {
    const zip = await JSZip.loadAsync(await U.traerBytes('pruebas/cartuchos/cartucho_GWB.zip'));
    const nombre = Object.keys(zip.files).find(n => /^[^/]+\.json$/.test(n));
    const json = JSON.parse(await zip.file(nombre).async('string'));
    cambiarJson(json);
    zip.file(nombre, JSON.stringify(json));
    if (imgSBlanca) {
      const c = document.createElement('canvas'); c.width = 320; c.height = 240;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 240);
      const png = await new Promise(r => c.toBlob(r, 'image/png'));
      zip.file(json.imagenes.img_s, await png.arrayBuffer());
    }
    return U.fichero('gwb.zip', await zip.generateAsync({ type: 'uint8array' }));
  }

  async function _pruebaD1(opc) {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    await U.cargarEn('ficheroCartucho', [U.fichero('setup4.json', await U.traerBytes(opc.setupUrl || 'pruebas/cartuchos/setup2.json'))], 500);
    await U.cargarEn('ficheroCartucho', [U.fichero('g.zip', await U.traerBytes(opc.gwiUrl || 'pruebas/cartuchos/cartucho_GWI.zip'))], 3500);
    const antes = _estado();
    ok('D1 (previo): con el GWI cargado hay autoría y Guardar/Generar activos',
      antes.tipo === 'GWI' && antes.guardar && antes.generar && antes.pesEditor, JSON.stringify(antes));
    const lab = U.cartuchoLaboratorio();
    lab.json.estilo = baseDirector.datosCartucho().estilo;     // el GWC ha de ser de la máquina cargada
    const gwc = baseCartucho.generarGWC(lab.json, lab.sprites, lab.pantalla);
    await U.cargarEn('ficheroCartucho', [U.fichero('lab.gwc', gwc.bytes)], 1500);
    const despues = _estado();
    ok('D1: tras cargar el GWC el cartucho es el GWC', despues.tipo === 'GWC', JSON.stringify(despues));
    ok('D1: tras cargar el GWC no quedan Guardar/Generar ni Editor de la autoría del GWI',
      !despues.guardar && !despues.generar && !despues.pesEditor, JSON.stringify(despues));
    return out;
  }

  async function _pruebaD3() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const etiquetas = () => [...document.querySelectorAll('.botonFisico .etiqueta')].map(e => e.textContent).join(',');
    await U.cargarEn('ficheroCartucho', [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    await U.cargarEn('ficheroCartucho', [await _gwbModificado(() => { })], 2500);
    const bueno = _estado();
    ok('D3 (previo): el GWB bueno carga', bueno.tipo === 'GWB' && bueno.nombre === 'Parachute' && bueno.imgS, JSON.stringify(bueno));
    const nAntes = document.querySelectorAll('.botonFisico').length, eAntes = etiquetas();
    await U.cargarEn('ficheroCartucho', [await _gwbModificado(j => { j.nombre = 'Malo'; j.botones.push({ numero: 99, id: 'X' }); })], 2500);
    const tras = _estado();
    const nTras = document.querySelectorAll('.botonFisico').length, eTras = etiquetas();
    ok('D3: el cartucho incompatible no carga y el anterior sigue siendo el cartucho', tras.nombre === 'Parachute' && tras.imgS, JSON.stringify(tras));
    ok('D3: la botonera sigue como la del cartucho anterior', nTras === nAntes && eTras === eAntes, nAntes + ' ' + eAntes + ' | ' + nTras + ' ' + eTras);
    ok('D3: el editor sigue disponible con el cartucho anterior', tras.pesEditor && tras.guardar !== undefined, JSON.stringify(tras));
    return out;
  }

  async function _pruebaD2() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    await U.cargarEn('ficheroCartucho', [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    // img_s completamente blanca: no hay nada que descomponer y la autoría no arranca
    await U.cargarEn('ficheroCartucho', [await _gwbModificado(j => { j.nombre = 'SinS'; }, true)], 2500);
    const sin = _estado();
    ok('D2: un GWB cuya img_s no descompone no deja Guardar/Generar ni Editor habilitados',
      sin.nombre === 'SinS' && !sin.guardar && !sin.generar && !sin.pesEditor, JSON.stringify(sin));
    return out;
  }

  // F5-I17 (M3): cargar un cartucho no-GWI sobre un GWI con autoría descarta el historial: aviso.
  async function _pruebaD4() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const estado = () => document.getElementById('estado').textContent;
    await U.cargarEn('ficheroCartucho', [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    const bytes = await U.traerBytes('pruebas/cartuchos/cartucho_GWI.zip');
    await U.cargarEn('ficheroCartucho', [U.fichero('g.zip', bytes)], 3500);
    const antes = _estado();
    ok('D4 (previo): el GWI cargado tiene autoría y Guardar activo',
      antes.tipo === 'GWI' && antes.guardar, JSON.stringify(antes));
    await U.cargarEn('ficheroCartucho', [U.fichero('g.zip', bytes)], 3500);
    ok('D4: recargar el MISMO GWI no avisa de historial',
      !/descarta el historial/.test(estado()), estado());
    await U.cargarEn('ficheroCartucho', [await _gwbModificado(() => { })], 2500);
    const tras = _estado();
    ok('D4: cargar un GWB sobre un GWI con autoría avisa del historial descartado',
      /descarta el historial/.test(estado()) && /acción/.test(estado()), estado());
    ok('D4 (previo): el GWB ahora es el cartucho en memoria', tras.tipo === 'GWB', JSON.stringify(tras));
    return out;
  }

  // F5-I19 (PA4): un GWC sin máquina previa no carga, con error claro.
  // Requiere la PÁGINA RECIÉN cargada (sin setup ni cartucho derivado):
  // debe ser la PRIMERA de la suite; tras ella viene D6, que aprovecha
  // esa misma máquina-aún-no-cargada para probar la carga sin setup.
  async function _pruebaD5() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const estado = () => document.getElementById('estado').textContent;
    // Ya NO exige pagina recien cargada (F5-I19): si hay maquina de pruebas
    // previas, la quita con el Limpiar de la Carga (el mismo de D8) y queda
    // como al arrancar. Asi puede ir en su sitio dentro del grupo.
    if (_estado().tipo !== null ||
        !document.getElementById('maquina').classList.contains('oculto')) {
      document.getElementById('btnLimpiarCarga').click();
      await new Promise(r => setTimeout(r, 300));
    }
    const bytes = await U.traerBytes('pruebas/cartuchos/cartucho.GWC');
    await U.cargarEn('ficheroCartucho', [U.fichero('cartucho.GWC', bytes)], 1500);
    ok('D5: un GWC sin máquina previa NO carga con el error claro',
      /Cartucho NO cargado: falta la configuración de la máquina/.test(estado()), estado());
    ok('D5: no hay cartucho en memoria', _estado().tipo === null, estado());
    return out;
  }

  // F5-I19 (PA4): la carga SIN setup. Un GWB con estilo declarado y un
  // GWI cargan solos, crean la máquina y poblan las pestañas Setup y
  // Cartucho; #estado avisa de que el setup es derivado del cartucho.
  async function _pruebaD6() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const estado = () => document.getElementById('estado').textContent;
    await U.cargarEn('ficheroCartucho',
      [U.fichero('gwb.zip', await U.traerBytes('pruebas/cartuchos/cartucho_GWB.zip'))], 2500);
    const s1 = _estado();
    ok('D6: un GWB con estilo carga SIN setup y crea la máquina',
      s1.tipo === 'GWB' && s1.nombre === 'Parachute' && s1.imgS, JSON.stringify(s1));
    ok('D6: las pestañas Setup y Cartucho quedan disponibles',
      !document.getElementById('pesSetup').disabled &&
      !document.getElementById('pesCartucho').disabled, estado());
    ok('D6: #estado avisa que el setup es derivado del cartucho',
      /Setup derivado del cartucho/.test(estado()), estado());
    await U.cargarEn('ficheroCartucho',
      [U.fichero('g.zip', await U.traerBytes('pruebas/cartuchos/cartucho_GWI.zip'))], 3500);
    const s2 = _estado();
    ok('D6: un GWI también carga sin setup y trae su autoría',
      s2.tipo === 'GWI' && s2.guardar && s2.generar, JSON.stringify(s2));
    return out;
  }

  // F5-I19 (PA4): EL PUNTO PENDIENTE — el cambio de máquina en caliente.
  // Tras un setup2 real, un GWB de estilo 4 re-ajusta TODO: esqueleto,
  // botonera, lienzo, sprites y título, y el setup mostrado pasa a ser
  // derivado del cartucho.
  async function _pruebaD7() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const estado = () => document.getElementById('estado').textContent;
    await U.cargarEn('ficheroCartucho',
      [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    ok('D7 (previo): la máquina es la del setup2 (maquina-2)',
      !document.getElementById('maquina-2').classList.contains('oculto'), estado());
    // Un GWB valedero de estilo 4 (con contenido negro: debe descomponer
    // para que Guardar/Generar y el Editor queden disponibles, como en D2).
    const lienzo = document.createElement('canvas');
    lienzo.width = 320; lienzo.height = 240;
    const g = lienzo.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 240);
    g.fillStyle = '#000'; g.fillRect(10, 10, 40, 20);
    const png = await new Promise(r => lienzo.toBlob(r, 'image/png'));
    const gw4 = {
      tipo: 'GWB', version: 1, nombre: 'Estilo4', estilo: '4',
      resolucion: { ancho: 320, alto: 240 },
      imagenes: { img_s: 'img_s.png' },
      botones: [{ numero: 0, id: 'IZQ' }, { numero: 4, id: 'DER' }, { numero: 6, id: 'Start' }]
    };
    const zip = new JSZip();
    zip.file('estilo4.json', JSON.stringify(gw4));
    zip.file('img_s.png', await png.arrayBuffer());
    await U.cargarEn('ficheroCartucho',
      [U.fichero('estilo4.zip', await zip.generateAsync({ type: 'uint8array' }))], 2500);
    const s = _estado();
    ok('D7: el cartucho nuevo está cargado',
      s.tipo === 'GWB' && s.nombre === 'Estilo4', JSON.stringify(s));
    ok('D7: la máquina se re-ajusta en caliente (esqueleto del estilo 4)',
      !document.getElementById('maquina-4').classList.contains('oculto') &&
      document.getElementById('maquina-2').classList.contains('oculto'), '');
    ok('D7: el lienzo toma la resolución del cartucho',
      document.getElementById('pantalla').width === 320 &&
      document.getElementById('pantalla').height === 240, '');
    ok('D7: la botonera es la del estilo 4',
      document.querySelectorAll('#maquina-4 .botonFisico').length > 0 &&
      document.querySelectorAll('#maquina-2 .botonFisico').length === 0, '');
    ok('D7: img_s del cartucho cargado y autoría disponible',
      s.imgS && s.pesEditor, JSON.stringify(s));
    ok('D7: #estado avisa del setup derivado',
      /Setup derivado del cartucho/.test(estado()), estado());
    return out;
  }

  // F5-I20 (ajuste)/F5-I21: cargar un setup propaga a la ficha de Cartucho los datos
  // comunes (nombre, ColorFondo + estilo/resolución); la memoria vive en el Setup. Y con
  // un cartucho en memoria, «Aplicar» va EN CALIENTE: SIN confirmación y SIN descartar
  // nada (los datos comunes de la ficha se aplican al juego vivo).
  async function _pruebaD9() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const estado = () => document.getElementById('estado').textContent;
    const gwb = () => baseFicha.estado();
    // 1) Un GWS con memoria/nombre/ColorFondo: la ficha de Cartucho los recibe.
    const setup = JSON.parse(new TextDecoder().decode(await U.traerBytes('pruebas/cartuchos/setup2.json')));
    setup.nombre = 'Memoria';
    setup.ColorFondo = '#AABBCC';
    setup.memoria = { RAM: 216, FLASH: 128 };
    await U.cargarEn('ficheroCartucho', [U.fichero('setup2.json', JSON.stringify(setup))], 500);
    ok('D9 (previo): el GWS cargó y no hay cartucho',
      _estado().tipo === null && baseDirector.datosCartucho() === null, JSON.stringify(_estado()));
    const e1 = gwb();
    ok('D9: el nombre del setup llega a la ficha de Cartucho', e1.nombre === 'Memoria', e1.nombre);
    // F5-I21: la memoria ya no está en la ficha de Cartucho: vive en el Setup.
    ok('D9: la memoria del setup (RAM/FLASH) vive en el Setup (no en la ficha)',
      JSON.stringify(baseDirector.datosSetup().memoria) === JSON.stringify({ RAM: 216, FLASH: 128 })
      && e1.memoria === undefined,
      JSON.stringify(baseDirector.datosSetup().memoria));
    ok('D9: el ColorFondo del setup llega a la ficha de Cartucho',
      e1.colorFondo === '#AABBCC', String(e1.colorFondo));
    ok('D9: estilo y resolución siguen llegando (como antes)',
      e1.estilo === '2' && e1.resolucion && e1.resolucion.ancho === 320, JSON.stringify(e1));
    // 2) A la inversa: la memoria del GWB pasa al setup derivado (subcampo a
    //    subcampo: su RAM 128 manda; la FLASH no la declara y sigue 128, del GWS).
    await U.cargarEn('ficheroCartucho',
      [await _gwbModificado(j => { j.memoria = { RAM: 128 }; })], 2500);
    const memDerivada = baseDirector.datosSetup().memoria;
    ok('D9: la memoria del GWB pasa al setup derivado (subcampo a subcampo)',
      JSON.stringify(memDerivada) === JSON.stringify({ RAM: 128, FLASH: 128 }),
      JSON.stringify(memDerivada));
    ok('D9 (previo): hay cartucho (Parachute) antes de aplicar',
      (_estado().tipo === 'GWB' && _estado().nombre === 'Parachute'), JSON.stringify(_estado()));
    // 2b) Con ese cartucho en memoria, «Aplicar» va EN CALIENTE (F5-I21):
    //     SIN confirmación (ni siquiera sin GW_DEBUG) y SIN descartar nada;
    //     los datos comunes de la ficha de Setup se aplican al juego vivo.
    const confirmadas = [];
    const confirmOriginal = window.confirm;
    const gwdOriginal = window.GW_DEBUG;
    window.GW_DEBUG = false;                        // aún así no debe pedir nada
    window.confirm = (m) => { confirmadas.push(String(m)); return false; };
    const inNombreSetup = [...document.querySelectorAll('#fichaSetup input[type=text]')][0];
    inNombreSetup.value = 'Memoria2';
    document.getElementById('btnAplicarSetup').click();
    await new Promise(r => setTimeout(r, 400));
    window.GW_DEBUG = gwdOriginal;
    window.confirm = confirmOriginal;
    ok('D9: con cartucho en memoria, aplicar NO pide confirmación',
      confirmadas.length === 0, confirmadas.join(' | '));
    ok('D9: aplicar en caliente conserva el cartucho y su autoría',
      _estado().tipo === 'GWB' && _estado().nombre === 'Parachute' && _estado().pesEditor,
      JSON.stringify(_estado()));
    ok('D9: #estado avisa de que el cartucho sigue en memoria',
      /el cartucho y su autoría siguen en memoria/.test(estado()), estado());
    ok('D9: el nombre tocado en la ficha llega al setup vigente',
      baseDirector.datosSetup().nombre === 'Memoria2',
      String(baseDirector.datosSetup().nombre));
    ok('D9: la memoria sigue en el Setup tras aplicar en caliente',
      JSON.stringify(baseDirector.datosSetup().memoria) === JSON.stringify({ RAM: 128, FLASH: 128 }),
      JSON.stringify(baseDirector.datosSetup().memoria));
    return out;
  }

  async function _pruebaD8() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const estado = () => document.getElementById('estado').textContent;
    await U.cargarEn('ficheroCartucho',
      [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    ok('D8 (previo): hay máquina y la pestaña Simulador está habilitada',
      !document.getElementById('maquina').classList.contains('oculto') &&
      !document.getElementById('pesSimulador').disabled, estado());
    document.getElementById('btnLimpiarCarga').click();
    await new Promise(r => setTimeout(r, 300));
    ok('D8: #estado queda en «Sin setup cargado.»',
      /Sin setup cargado/.test(estado()), estado());
    ok('D8: no queda cartucho en memoria', _estado().tipo === null, estado());
    ok('D8: la máquina queda oculta',
      document.getElementById('maquina').classList.contains('oculto'), '');
    ok('D8: la vista delante es la Carga',
      document.body.dataset.vista === 'vistaCarga' &&
      !document.getElementById('vistaCarga').classList.contains('oculto'), '');
    ok('D8: Cartucho se deshabilita (el Simulador NO: F9-I08, nunca se deshabilita)',
      document.getElementById('pesCartucho').disabled &&
      !document.getElementById('pesSimulador').disabled, '');
    // Segunda pulsación: sin confirmación previa (GW_DEBUG la omite) y
    // sin NADA que perder, Limpiar es idempotente y no rompe (F5-I19).
    document.getElementById('btnLimpiarCarga').click();
    await new Promise(r => setTimeout(r, 300));
    ok('D8: repetir Limpiar sin nada cargado no rompe (idempotente)',
      document.body.dataset.vista === 'vistaCarga' && _estado().tipo === null, estado());
    return out;
  }

  // F5-I21 (D10): el AJUSTE de resolución, modelo simple: SOLO cambia la
  // resolución declarada; el juego (img_s, sprites, posiciones) NO se toca
  // (el GWI conserva el origen; el emulador reescala al vuelo y el GWC
  // escala declarada/fuente al generar). La ventana es la confirmación; la
  // vía programática aplicarAjusteResolucion es lo que usan también C9 y E10.
  async function _pruebaD10() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const estado = () => document.getElementById('estado').textContent;
    const crudos = (segs) => JSON.stringify(segs.filter(s => s.tipo < 5).map(s => [s.id, s.x, s.y]));
    // Previo: setup2 + GWI con autoría.
    await U.cargarEn('ficheroCartucho',
      [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    await U.cargarEn('ficheroCartucho',
      [U.fichero('gwi.zip', await U.traerBytes('pruebas/cartuchos/cartucho_GWI.zip'))], 3500);
    ok('D10 (previo): el GWI cargó con juego en memoria',
      baseDescomponer.segmentos().length > 0 && baseDirector.datosCartucho() !== null,
      JSON.stringify(_estado()));
    const acciones = baseDescomponer.numeroDeCambios();
    const en320 = crudos(baseDescomponer.segmentos());
    const dimsBase = () => JSON.stringify(baseDescomponer.dimensionesBase());
    const dimsSprites = () => JSON.stringify(baseDescomponer.sprites().map(s => [s.id, s.ancho, s.alto]));
    const base320 = dimsBase(), sprites320 = dimsSprites();
    // 1. A la MISMA resolución no toca nada (y no pide nada).
    ok('D10: ajustar a la misma resolución no toca nada',
      baseDirector.aplicarAjusteResolucion(320, 240) === true &&
      crudos(baseDescomponer.segmentos()) === en320, '');
    // 2. Ajuste a 640×480: SOLO la resolución declarada cambia; el juego
    //    queda EXACTO (posiciones, sprites e img_s) — el GWI conserva el
    //    origen; el escalado lo hacen el emulador (al vuelo) y el GWC (al generar).
    ok('D10: ajustar a 640×480 se aplica',
      baseDirector.aplicarAjusteResolucion(640, 480) === true, estado());
    ok('D10: el juego no se reescala (posiciones exactas)',
      crudos(baseDescomponer.segmentos()) === en320, '');
    ok('D10: el juego no se reescala (sprites exactos)',
      dimsSprites() === sprites320, '');
    ok('D10: img_s no se reescala (espacio fuente intacto)',
      dimsBase() === base320, '');
    ok('D10: la autoría queda intacta (mismas acciones)',
      baseDescomponer.numeroDeCambios() === acciones, String(acciones));
    ok('D10: el setup declara la nueva resolución',
      baseDirector.datosSetup().resolucion.ancho === 640 &&
      baseDirector.datosSetup().resolucion.alto === 480,
      JSON.stringify(baseDirector.datosSetup().resolucion));
    ok('D10: la pantalla del aparato mide lo nuevo',
      document.getElementById('pantalla').width === 640 &&
      document.getElementById('pantalla').height === 480, 'canvas');
    const resolucionFicha = () => {
      const nums = [...document.querySelectorAll('#fichaCartucho input[type=number]')];
      return nums.length === 2 ? { ancho: Number(nums[0].value), alto: Number(nums[1].value) } : null;
    };
    ok('D10: la ficha de Cartucho muestra la nueva resolución',
      JSON.stringify(resolucionFicha()) === '{"ancho":640,"alto":480}',
      JSON.stringify(resolucionFicha()));
    // 3. Fuera de rango (F5-I16): se rechaza ANTES de tocar nada (atómico).
    ok('D10: fuera de rango (200×200) se rechaza sin tocar nada',
      baseDirector.aplicarAjusteResolucion(200, 200) === false &&
      baseDirector.datosSetup().resolucion.ancho === 640, estado());
    // 4. La ventana: contenido, fuera de rango deshabilita y cancelar conserva.
    baseDirector.ajustarResolucion();
    const vent = document.querySelector('.ventanaResolucion');
    ok('D10: la ventana abre con factor de escala y aviso de que el juego queda igual',
      vent && /Factor de escala/.test(vent.textContent) &&
        /NO se reescala/.test(vent.textContent) && /el GWC escala al generar/.test(vent.textContent),
      vent ? vent.textContent.slice(0, 100) : '(sin ventana)');
    const botonesVent = () => Array.from(vent.querySelectorAll('button'));
    let btnCancelar = botonesVent().find(b => b.textContent === 'Cancelar');
    ok('D10: la ventana tiene Cancelar y Ajustar resolución',
      btnCancelar && botonesVent().some(b => b.textContent === 'Ajustar resolución'), '');
    btnCancelar.click();
    ok('D10: cancelar cierra y conserva', !document.querySelector('.ventanaResolucion') &&
      baseDirector.datosSetup().resolucion.ancho === 640, '');
    baseDirector.ajustarResolucion();
    const vent2 = document.querySelector('.ventanaResolucion');
    const inputs = Array.from(vent2.querySelectorAll('input[type=number]'));
    inputs[0].value = '200'; inputs[1].value = '200';
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
    inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
    const btnFuera = Array.from(vent2.querySelectorAll('button'))
      .find(b => b.textContent === 'Ajustar resolución');
    ok('D10: fuera de rango la ventana deshabilita «Ajustar resolución»',
      btnFuera && btnFuera.disabled && /fuera del rango/.test(vent2.textContent), '');
    Array.from(vent2.querySelectorAll('button')).find(b => b.textContent === 'Cancelar').click();
    // 5. Vuelta a 320×240: el juego sigue exacto (nada se reescala nunca).
    baseDirector.aplicarAjusteResolucion(320, 240);
    ok('D10: vuelta a 320×240 con el juego exacto',
      crudos(baseDescomponer.segmentos()) === en320 && dimsBase() === base320 &&
      baseDirector.datosSetup().resolucion.ancho === 320, '');
    return out;
  }

  async function _pruebaD11() {
    const U = Pruebas.util;
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    // Máquina previa (el GWC la exige, D5) y GWC de laboratorio CON fondo
    // (160×120 → declarada 320×240: el generador escala el Bloque 5 ×2).
    await U.cargarEn('ficheroCartucho', [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    const lab = U.cartuchoLaboratorio();
    lab.json.estilo = baseDirector.datosSetup().estilo;   // el GWC ha de ser de la máquina cargada
    const fondo = document.createElement('canvas');
    fondo.width = 160; fondo.height = 120;
    const g = fondo.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 160, 120);
    g.fillStyle = '#000'; g.fillRect(10, 10, 20, 10);
    const gwc = baseCartucho.generarGWC(lab.json, lab.sprites, lab.pantalla, fondo);
    await U.cargarEn('ficheroCartucho', [U.fichero('labFondo.gwc', gwc.bytes)], 2000);
    const estado = document.getElementById('estado').textContent;
    ok('D11: el GWC con Bloque 5 carga', /Cartucho cargado \(GWC\)/.test(estado), estado);
    const imgF = baseDirector.imagenFondo();
    ok('D11: el fondo reconstruido mide la pantalla declarada',
      !!imgF && (imgF.naturalWidth || imgF.width) === 320 &&
      (imgF.naturalHeight || imgF.height) === 240,
      imgF ? ((imgF.naturalWidth || imgF.width) + 'x' + (imgF.naturalHeight || imgF.height)) : '(sin fondo)');
    const lienzo = document.createElement('canvas');
    lienzo.width = 320; lienzo.height = 240;
    if (imgF) lienzo.getContext('2d').drawImage(imgF, 0, 0);
    const ctx = lienzo.getContext('2d');
    const negro = ctx.getImageData(30, 30, 1, 1).data;
    const claro = ctx.getImageData(5, 5, 1, 1).data;
    ok('D11: el cuadrado negro del fondo queda en su sitio (×2)',
      !!negro && negro[0] === 0 && !!claro && claro[0] === 255,
      negro && claro ? (negro[0] + '/' + claro[0]) : '(sin canvas)');
    ok('D11: el ColorFondo del Bloque 0 queda bajo el fondo',
      baseDirector.colorFondo() === '#FFFFFF', baseDirector.colorFondo());
    return out;
  }

  // F6-I19: la pestaña Generador en DOS partes (los manifiestos cargados
  // arriba y el manifiesto nuevo abajo) y los cuatro botones. Sin lista
  // cargada, el selector de manifiestos está deshabilitado y la nota
  // recuerda Cargar directorio y Generar manifiesto; con un manifiesto
  // elegido, la nota describe su fondo y el selector queda SIEMPRE libre.
  async function _pruebaD12() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    // Con un setup sin cartucho editable, la pestaña no está disponible.
    await U.cargarEn('ficheroCartucho', [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    ok('D12: con solo el setup, la pestaña Generador está deshabilitada',
      document.getElementById('pesGenerador').disabled);
    // Con un GWI editable, se habilita y la ficha trae sus controles.
    await U.cargarEn('ficheroCartucho', [U.fichero('cartucho_GWI.zip', await U.traerBytes('pruebas/cartuchos/cartucho_GWI.zip'))], 3000);
    ok('D12: con un GWI editable, la pestaña Generador está habilitada',
      !document.getElementById('pesGenerador').disabled);
    document.getElementById('pesGenerador').click();
    ok('D12: la vista Generador queda delante',
      document.body.dataset.vista === 'vistaGenerador' &&
      !document.getElementById('vistaGenerador').classList.contains('oculto'),
      document.body.dataset.vista);
    ok('D12: la ficha trae las DOS partes: el selector de manifiestos y los CUATRO selectores',
      !!document.getElementById('genManifiesto') &&
      !!document.getElementById('genDestino') && !!document.getElementById('genTipo') &&
      !!document.getElementById('genGWC') && !!document.getElementById('genFondo'));
    ok('D12: la barra trae Cargar directorio, Generar Programa y Generar .h, y la ficha Generar manifiesto',
      !!document.getElementById('btnGeneradorLista') &&
      /Cargar directorio/.test(document.getElementById('btnGeneradorLista').textContent) &&
      /Generar Programa/.test(document.getElementById('btnGeneradorGenerar').textContent) &&
      !!document.getElementById('btnGeneradorH') &&
      !!document.getElementById('btnGeneradorManifiesto') &&
      !!document.getElementById('carpetaGenerador'));
    ok('D12: sin lista cargada, el selector de manifiestos está deshabilitado',
      document.getElementById('genManifiesto').disabled && baseGenerador.estado().manifiestos === 0,
      JSON.stringify(baseGenerador.estado()));
    ok('D12: valores por defecto: destino Mega, tipo Prueba y sin fondo',
      baseGenerador.estado().destino === 'mega' && baseGenerador.estado().tipo === 'prueba' &&
      baseGenerador.estado().fondo === '0',
      JSON.stringify(baseGenerador.estado()));
    ok('D12: el formato GWC por defecto es h (la vía del .h para el Mega)',
      baseGenerador.estado().formato === 'h' &&
      document.getElementById('genGWC').options[0].value === 'GWC' &&
      document.getElementById('genGWC').options[1].value === 'h',
      JSON.stringify(baseGenerador.estado()));
    ok('D12: la nota recuerda Cargar directorio y Generar manifiesto con la combinación elegida',
      /Sin manifiestos cargados: pulsa Cargar directorio/.test(document.getElementById('genNota').textContent) &&
      /crea el primero abajo con Generar manifiesto/.test(document.getElementById('genNota').textContent) &&
      /La combinación de abajo es Mega \+ Prueba \(h\), fondo 0/.test(document.getElementById('genNota').textContent),
      document.getElementById('genNota').textContent);
    document.getElementById('genDestino').value = 'esp';
    document.getElementById('genDestino').dispatchEvent(new Event('change'));
    ok('D12: la nota es VIVA: sigue a los selectores sin pulsar nada',
      /La combinación de abajo es ESP \+ Prueba \(h\)/.test(document.getElementById('genNota').textContent),
      document.getElementById('genNota').textContent);
    document.getElementById('genDestino').value = 'mega';
    document.getElementById('genDestino').dispatchEvent(new Event('change'));
    ok('D12: al volver a Mega, la nota vuelve a la combinación Mega + Prueba (h)',
      /La combinación de abajo es Mega \+ Prueba \(h\)/.test(document.getElementById('genNota').textContent),
      document.getElementById('genNota').textContent);
    // El selector del fondo sigue al destino (F6-I18): con Mega solo 0 o 3.
    document.getElementById('genFondo').value = '1';
    document.getElementById('genFondo').dispatchEvent(new Event('change'));
    ok('D12: con Mega se puede elegir el fondo 1 mientras el destino no cambie',
      baseGenerador.estado().fondo === '1');
    document.getElementById('genDestino').dispatchEvent(new Event('change'));
    ok('D12: con destino Mega, los fondos 1 y 2 quedan deshabilitados y cae a 3',
      document.getElementById('genFondo').options[1].disabled &&
      document.getElementById('genFondo').options[2].disabled &&
      document.getElementById('genFondo').value === '3' &&
      baseGenerador.estado().fondo === '3',
      JSON.stringify(baseGenerador.estado()));
    document.getElementById('genDestino').value = 'esp';
    document.getElementById('genDestino').dispatchEvent(new Event('change'));
    ok('D12: con destino ESP, todas las opciones de fondo vuelven a estar disponibles',
      !document.getElementById('genFondo').options[1].disabled &&
      !document.getElementById('genFondo').options[2].disabled,
      'fondo ' + baseGenerador.estado().fondo);
    document.getElementById('genDestino').value = 'mega';
    document.getElementById('genDestino').dispatchEvent(new Event('change'));
    document.getElementById('genFondo').value = '0';
    document.getElementById('genFondo').dispatchEvent(new Event('change'));
    document.getElementById('genDestino').value = 'esp';
    document.getElementById('genTipo').value = 'juego';
    document.getElementById('genTipo').dispatchEvent(new Event('change'));
    ok('D12: los selectores aceptan ESP y Juego',
      baseGenerador.estado().destino === 'esp' && baseGenerador.estado().tipo === 'juego',
      JSON.stringify(baseGenerador.estado()));
    ok('D12: con el tipo Juego el selector GWC sigue libre (la vía h disponible)',
      !document.getElementById('genGWC').disabled &&
      baseGenerador.estado().formato === 'h',
      JSON.stringify(baseGenerador.estado()));
    document.getElementById('genDestino').value = 'mega';
    document.getElementById('genTipo').value = 'prueba';
    document.getElementById('genGWC').value = 'h';
    document.getElementById('genGWC').dispatchEvent(new Event('change'));
    document.getElementById('genFondo').value = '0';
    document.getElementById('genFondo').dispatchEvent(new Event('change'));
    ok('D12: al terminar, la combinación queda en Mega + Prueba (h) y sin fondo, la vía del .h',
      baseGenerador.estado().destino === 'mega' && baseGenerador.estado().tipo === 'prueba' &&
      baseGenerador.estado().formato === 'h' && baseGenerador.estado().fondo === '0' &&
      /La combinación de abajo es Mega \+ Prueba \(h\), fondo 0/.test(document.getElementById('genNota').textContent),
      JSON.stringify(baseGenerador.estado()) + ' | ' + document.getElementById('genNota').textContent);
    return out;
  }

  // F6-I19: los manifiestos SALEN DEL DIRECTORIO. Cargar directorio lee el
  // FileList del input carpetaGenerador (aquí simulado con los ficheros
  // REALES del repositorio y webkitRelativePath), se queda con los .json
  // de tipo GWM y version 1 y descarta el resto; Generar Programa empaqueta los
  // ficheros del manifiesto elegido (del MISMO directorio, sin ninguna
  // petición de red) más los datos del cartucho, SIN el manifiesto.
  // Generar manifiesto deriva del directorio el .json de la combinación
  // elegida. Los casos de error del LaTeX, con manifiestos del propio
  // directorio (dos malos de laboratorio y un .json ajeno).
  async function _pruebaD13() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    await U.cargarEn('ficheroCartucho', [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    await U.cargarEn('ficheroCartucho', [U.fichero('cartucho_GWI.zip', await U.traerBytes('pruebas/cartuchos/cartucho_GWI.zip'))], 3000);
    document.getElementById('pesGenerador').click();
    const estado = () => document.getElementById('estado');
    const nota = () => document.getElementById('genNota');
    // Sin lista cargada todavía: Generar Programa da el error claro.
    document.getElementById('btnGeneradorGenerar').click();
    await U.esperar(800);
    ok('D13: sin lista cargada, Generar Programa pide Cargar directorio',
      /no hay lista de manifiestos/.test(estado().textContent), estado().textContent);
    // El directorio SIMULADO: los ficheros reales del repositorio, con el
    // webkitRelativePath que entrega el selector de directorios.
    const man = JSON.parse(new TextDecoder().decode(
      await U.traerBytes('sistemas_externos/mega_prueba_3_h.json')));
    // Las entradas de ficheros son objetos {nombre, opcional?, renombrar?}
    // (F6-I19): las rutas reales del directorio salen del campo nombre.
    const rutasReales = man.ficheros.map(e => e.nombre);
    const deCarpeta = async (ruta, bytes) => {
      const f = U.fichero(ruta.split('/').pop(), bytes);
      Object.defineProperty(f, 'webkitRelativePath', { value: 'sistemas_externos/' + ruta });
      return f;
    };
    const ficherosDir = [];
    // 0) Generar manifiesto SIN directorio (F6-I19): son temas independientes;
    //    las listas fijas bastan y el .json se descarga para colocarlo donde
    //    se quiera (con directorio, además, se comprueba la existencia).
    const primeros = [];
    const db0 = basePack.descargarBlob;
    basePack.descargarBlob = function (blob, nombre) { primeros.push({ nombre: nombre, blob: blob }); };
    document.getElementById('btnGeneradorManifiesto').click();
    await U.esperar(1500);
    ok('D13: sin directorio, Generar manifiesto baja el .json (mega_prueba_0_h.json)',
      primeros.length === 1 && primeros[0].nombre === 'mega_prueba_0_h.json' &&
      /Generado el manifiesto mega_prueba_0_h\.json/.test(estado().textContent) &&
      /sin directorio: no se comprueba la existencia/.test(estado().textContent),
      primeros.map(b => b.nombre).join(', ') + ' | ' + estado().textContent);
    // La vía GWC sin directorio: ya SIN sinContenido (F6-I19), fondo 0,
    // todas las entradas objetos obligatorios y carga_sd como módulo de
    // carga (NO carga_h: incluye gwc.h y en esta vía no existe, F6-I25).
    document.getElementById('genGWC').value = 'GWC';
    document.getElementById('genGWC').dispatchEvent(new Event('change'));
    document.getElementById('btnGeneradorManifiesto').click();
    await U.esperar(1500);
    ok('D13: la vía GWC sin directorio baja mega_prueba_0_gwc.json',
      primeros.length === 2 && primeros[1].nombre === 'mega_prueba_0_gwc.json',
      primeros.map(b => b.nombre).join(', '));
    let primerGWC = null;
    if (primeros.length === 2) {
      const texto = await new Promise((resolver, rechazar) => {
        const fr = new FileReader();
        fr.onload = () => resolver(String(fr.result));
        fr.onerror = () => rechazar(fr.error);
        fr.readAsText(primeros[1].blob);
      });
      try { primerGWC = JSON.parse(texto); } catch (e) { primerGWC = null; }
    }
    ok('D13: el manifiesto GWC sin directorio NO lleva sinContenido, fondo 0, descripcion/generar y entradas objetos obligatorios',
      !!primerGWC && primerGWC.fondo === '0' && !primerGWC.sinContenido &&
      primerGWC.generar === 'prueba' && typeof primerGWC.descripcion === 'string' &&
      primerGWC.ficheros.length > 0 &&
      primerGWC.ficheros.every(e => e && typeof e === 'object' && !Array.isArray(e) &&
        typeof e.nombre === 'string' && !e.opcional && !e.renombrar) &&
      primerGWC.ficheros.some(e => e.nombre === 'src/carga_sd/carga_sd.cpp') &&
      !primerGWC.ficheros.some(e => e.nombre.indexOf('carga_h') >= 0),
      primerGWC ? JSON.stringify({ fondo: primerGWC.fondo, ficheros: primerGWC.ficheros.length }) : 'no se parsea');
    document.getElementById('genGWC').value = 'h';
    document.getElementById('genGWC').dispatchEvent(new Event('change'));
    // Con el directorio cargado y cero manifiestos, el aviso es informativo:
    // la lista queda sin operar, pero el manifiesto nuevo sigue funcionando.
    const sinManifiestos = [await deCarpeta('platformio.ini',
      await U.traerBytes('sistemas_externos/platformio.ini'))];
    for (const ruta of rutasReales) {
      sinManifiestos.push(await deCarpeta(ruta, await U.traerBytes('sistemas_externos/' + ruta)));
    }
    await U.cargarEn('carpetaGenerador', sinManifiestos, 2500);
    ok('D13: un directorio sin manifiestos avisa SIN error y deja el selector vacío',
      /no hay ningún manifiesto GWM/.test(estado().textContent) &&
      /Crea el primero con Generar manifiesto/.test(estado().textContent) &&
      baseGenerador.estado().manifiestos === 0 &&
      document.getElementById('genManifiesto').disabled,
      estado().textContent);
    basePack.descargarBlob = db0;
    // Los manifiestos (el primero queda elegido), dos malos de laboratorio,
    // un .json ajeno (que la carga ha de descartar) y los ficheros listados.
    const nombresManifiestos = ['mega_prueba_0_h.json', 'mega_prueba_0_gwc.json',
      'mega_prueba_3_h.json', 'mega_juego_3_gwc.json', 'mega_juego_3_h.json',
      'esp_prueba_0_h.json', 'esp_prueba_0_gwc.json', 'esp_juego_0_gwc.json',
      'malo_formato.json', 'malo_falta.json', 'ajeno.json'];
    for (const nombre of nombresManifiestos) {
      let texto;
      if (nombre === 'malo_formato.json') {
        texto = JSON.stringify({ tipo: 'GWM', version: 1, descripcion: 'Malo formato',
          destino: 'mega', generar: 'prueba', gwc: 'h', fondo: '0',
          formatoGWC: 'GWC2', ficheros: ['platformio.ini'] });
      } else if (nombre === 'malo_falta.json') {
        texto = JSON.stringify({ tipo: 'GWM', version: 1, descripcion: 'Malo falta',
          destino: 'mega', generar: 'prueba', gwc: 'h', fondo: '0',
          formatoGWC: 'GWC1', ficheros: [{ nombre: 'platformio.ini' }, { nombre: 'lib/leeme.h' }] });
      } else if (nombre === 'ajeno.json') {
        texto = JSON.stringify({ tipo: 'GWI', version: 1, nombre: 'Ajeno' });
      } else {
        texto = new TextDecoder().decode(await U.traerBytes('sistemas_externos/' + nombre));
      }
      ficherosDir.push(await deCarpeta(nombre, new TextEncoder().encode(texto).buffer));
    }
    for (const ruta of rutasReales) {
      ficherosDir.push(await deCarpeta(ruta, await U.traerBytes('sistemas_externos/' + ruta)));
    }
    // El modulo de carga de la via GWC (F6-I25): los manifiestos gwc lo
    // listan y sin el no se podria generar el ZIP desde el directorio.
    if (!rutasReales.includes('src/carga_sd/carga_sd.cpp')) {
      ficherosDir.push(await deCarpeta('src/carga_sd/carga_sd.cpp',
        await U.traerBytes('sistemas_externos/src/carga_sd/carga_sd.cpp')));
    }
    await U.cargarEn('carpetaGenerador', ficherosDir, 2500);
    ok('D13: Cargar directorio deja el selector con los 10 manifiestos GWM y activo',
      baseGenerador.estado().manifiestos === 10 &&
      !document.getElementById('genManifiesto').disabled &&
      document.getElementById('genManifiesto').options.length === 10,
      JSON.stringify(baseGenerador.estado()));
    ok('D13: el .json ajeno se descarta, con el recuento en el aviso',
      /cargados 10 manifiesto/.test(estado().textContent) && /1 \.json descartado/.test(estado().textContent),
      estado().textContent);
    ok('D13: el primer manifiesto queda elegido (Mega + Prueba + h, fondo 0)',
      baseGenerador.estado().manifiesto === 'mega_prueba_0_h.json' &&
      /Mega \+ Prueba/.test(nota().textContent) && /fondo 0/.test(nota().textContent),
      nota().textContent);
    ok('D13: el fondo del manifiesto se describe en la nota y el selector queda libre',
      !document.getElementById('genFondo').disabled);
    // guardarPACK llama a descargarBlob con su referencia interna, de modo que
    // un espia sobre basePack.descargarBlob NO la intercepta: el espia se pone
    // sobre guardarPACK, construye el paquete real y captura el Blob.
    const descargas = [];
    const gpReal = basePack.guardarPACK;
    basePack.guardarPACK = async function (entradas, nombreBase) {
      const construido = await basePack.construirPACK(entradas);
      const bytes = await new Promise((resolver, rechazar) => {
        const fr = new FileReader();
        fr.onload = () => resolver(new Uint8Array(fr.result));
        fr.onerror = () => rechazar(fr.error);
        fr.readAsArrayBuffer(construido.blob);
      });
      descargas.push({ nombre: basePack.nombreFichero(nombreBase), bytes: bytes });
      return construido;
    };
    // 1) EL FLUJO BUENO: el manifiesto elegido (mega_prueba_3_h) manda; sus
    //    ficheros salen del directorio cargado, SIN peticiones de red.
    try {
      document.getElementById('btnGeneradorGenerar').click();
      await U.esperar(4000);
    } finally {
      basePack.guardarPACK = gpReal;
    }
    ok('D13: Mega + Prueba + h descarga UN paquete ZIP con el nombre del cartucho',
      descargas.length === 1 && /_mega_prueba_0_h\.zip$/.test(descargas[0] ? descargas[0].nombre : ''),
      descargas.map(d => d.nombre).join(', '));
    if (descargas.length !== 1) return out;
    const zip = await JSZip.loadAsync(descargas[0].bytes);
    const esperados = rutasReales.concat(['include/gwc.h', 'include/config.h']);
    const ficherosDelZip = Object.keys(zip.files).filter(n => !zip.files[n].dir);
    ok('D13: el ZIP trae SOLO los ficheros del manifiesto y los datos, SIN el manifiesto',
      esperados.every(n => !!zip.files[n]) && ficherosDelZip.length === esperados.length &&
      !zip.files['manifest.json'] && !zip.files['index.json'] &&
      !ficherosDelZip.some(n => /manifest\.json$|index\.json$/.test(n)),
      ficherosDelZip.sort().join(', '));
    // El gwc.h del paquete, reconstruido, se revalida con el lector del GWC.
    const cab = zip.files['include/gwc.h'] ? await zip.files['include/gwc.h'].async('string') : '';
    let leido = null, tam = 0;
    if (cab) {
      const cuerpo = (cab.split('= {')[1] || '').split('};')[0] || '';
      const hexs = cuerpo.match(/0x[0-9A-Fa-f]{2}/g) || [];
      const bytes = new Uint8Array(hexs.map(h => parseInt(h.slice(2), 16)));
      tam = bytes.length;
      try { leido = baseCartucho.leerGWC(bytes); } catch (e) { leido = null; }
    }
    ok('D13: el gwc.h del paquete se revalida con leerGWC y su código «#HHHH#»',
      !!leido && /^#[0-9A-F]{4}#$/.test(leido.codigo),
      leido ? leido.codigo + ' (' + tam + ' bytes)' : 'no se revalida');
    if (leido) {
      const crcDelComentario = (cab.match(/CRC (#[0-9A-F]{4}#)/) || [])[1];
      ok('D13: el CRC declarado en el gwc.h coincide con el del GWC',
        crcDelComentario === leido.codigo, crcDelComentario || 'sin CRC en el comentario');
      ok('D13: el gwc.h NO lleva bloque de fondo (fondo 0 del manifiesto elegido)',
        leido.fondoImagen === null, String(leido.fondoImagen));
    }
    const config = zip.files['include/config.h'] ? await zip.files['include/config.h'].async('string') : '';
    ok('D13: el config.h trae el guard, la pausa del banco y los topes del Bloque 0',
      /#ifndef CONFIG_H/.test(config) && /#define CONFIG_H/.test(config) &&
      /const uint16_t PAUSA_MS/.test(config) &&
      /#define GWC_SPRITES_N/.test(config) && /#define GWC_SEGMENTOS_N/.test(config) &&
      !/^(const\s+\w+[^\n]*(SECUENCIA|ID_PANTALLA|ROTACION))/m.test(config),
      config ? config.split('\n').filter(l => l.indexOf('const ') >= 0 || l.indexOf('#define') >= 0).join(' | ') : 'sin config.h');
    const version = zip.files['include/version.h'] ? await zip.files['include/version.h'].async('string') : '';
    ok('D13: el version.h del paquete declara el build (F6-I26)',
      /#define GW_BUILD\s+\d+/.test(version),
      version ? version.split('\n').filter(l => l.indexOf('GW_BUILD') >= 0).join(' | ') : 'sin version.h');
    const cpp = zip.files['src/pruebas/main.cpp'] ? await zip.files['src/pruebas/main.cpp'].async('string') : '';
    ok('D13: el main.cpp de la plantilla incluye Arduino.h y los datos, y valida el cartucho',
      /#include <Arduino\.h>/.test(cpp) && /#include <config\.h>/.test(cpp) &&
      /validarCartucho/.test(cpp) && /GWC no valido/.test(cpp),
      cpp ? 'src/pruebas/main.cpp' : 'sin src/pruebas/main.cpp');
    const pio = zip.files['platformio.ini'] ? await zip.files['platformio.ini'].async('string') : '';
    ok('D13: el platformio.ini trae el entorno del Mega y sus bibliotecas',
      /megaatmega2560/.test(pio) && /MCUFRIEND_kbv/.test(pio) && /monitor_speed = 115200/.test(pio),
      pio ? 'platformio.ini' : 'sin platformio.ini');
    ok('D13: la nota de la ficha apunta al ZIP, a sistemas_externos_fuentes y a cómo compilarlo',
      /_mega_prueba_0_h\.zip/.test(nota().textContent) &&
      /sistemas_externos_fuentes/.test(nota().textContent) && /pio run/.test(nota().textContent),
      nota().textContent);
    // 2) Vía GWC: ya NO lleva sinContenido (F6-I19); sus ficheros están
    //    todos con + en el directorio cargado y el ZIP sale con data/gwc.gwc.
    document.getElementById('genManifiesto').value = '1';    // mega_prueba_0_gwc
    document.getElementById('genManifiesto').dispatchEvent(new Event('change'));
    const viaGwc = [];
    const gpGwc = basePack.guardarPACK;
    basePack.guardarPACK = async function (entradas, nombreBase) {
      viaGwc.push(entradas.map(e => e.nombre));
      return { blob: null };
    };
    try {
      document.getElementById('btnGeneradorGenerar').click();
      await U.esperar(1500);
    } finally {
      basePack.guardarPACK = gpGwc;
    }
    ok('D13: la vía GWC genera el ZIP con data/gwc.gwc (sin sinContenido)',
      viaGwc.length === 1 && viaGwc[0].indexOf('data/gwc.gwc') >= 0,
      JSON.stringify(viaGwc));
    // 3) Un manifiesto con OTRO formato de GWC: ERROR.
    document.getElementById('genManifiesto').value = '8';    // malo_formato
    document.getElementById('genManifiesto').dispatchEvent(new Event('change'));
    document.getElementById('btnGeneradorGenerar').click();
    await U.esperar(1500);
    ok('D13: otro formato de GWC en el manifiesto da error (GWC2 frente a GWC1)',
      /formato de GWC GWC2/.test(estado().textContent),
      estado().textContent);
    // 4) Un manifiesto que lista un fichero que no está en el directorio: ERROR.
    document.getElementById('genManifiesto').value = '9';    // malo_falta
    document.getElementById('genManifiesto').dispatchEvent(new Event('change'));
    document.getElementById('btnGeneradorGenerar').click();
    await U.esperar(1500);
    ok('D13: si falta un fichero OBLIGATORIO del manifiesto, error y no genera',
      /lib\/leeme\.h es obligatorio y no está en el directorio cargado/.test(estado().textContent),
      estado().textContent);
    // 5) Los atributos junto al fichero (F6-I19): un obligatorio vacío da
    //    ERROR; una entrada opcional que falta, aviso y NO viaja.
    ficherosDir.push(await deCarpeta('lib/vacio.h', new Uint8Array(0).buffer));
    const obligVacio = JSON.stringify({ tipo: 'GWM', version: 1, descripcion: 'Obligatorio vacio',
      destino: 'mega', generar: 'prueba', gwc: 'h', fondo: '0',
      formatoGWC: 'GWC1', ficheros: [{ nombre: 'lib/vacio.h' }] });
    ficherosDir.push(await deCarpeta('oblig_vacio.json', new TextEncoder().encode(obligVacio).buffer));
    const opcionalFalta = JSON.stringify({ tipo: 'GWM', version: 1, descripcion: 'Opcional falta',
      destino: 'mega', generar: 'prueba', gwc: 'h', fondo: '0',
      formatoGWC: 'GWC1',
      ficheros: [{ nombre: 'platformio.ini' }, { nombre: 'lib/nosea.h', opcional: true }] });
    ficherosDir.push(await deCarpeta('opcional_falta.json', new TextEncoder().encode(opcionalFalta).buffer));
    await U.cargarEn('carpetaGenerador', ficherosDir, 2500);
    document.getElementById('genManifiesto').value = '10';   // oblig_vacio
    document.getElementById('genManifiesto').dispatchEvent(new Event('change'));
    document.getElementById('btnGeneradorGenerar').click();
    await U.esperar(1500);
    ok('D13: un obligatorio vacío da ERROR de obligatorio sin contenido',
      /lib\/vacio\.h es obligatorio/.test(estado().textContent) &&
      /sin contenido/.test(estado().textContent),
      estado().textContent);
    document.getElementById('genManifiesto').value = '11';   // opcional_falta
    document.getElementById('genManifiesto').dispatchEvent(new Event('change'));
    const omitidas = [];
    const gpOpc = basePack.guardarPACK;
    basePack.guardarPACK = async function (entradas, nombreBase) {
      omitidas.push(entradas.map(e => e.nombre));
      return { blob: null };
    };
    try {
      document.getElementById('btnGeneradorGenerar').click();
      await U.esperar(1500);
    } finally {
      basePack.guardarPACK = gpOpc;
    }
    ok('D13: una entrada sin + que falta se avisa y NO viaja (las demás sí)',
      /se omiten 1 fichero/.test(estado().textContent) &&
      estado().textContent.indexOf('lib/nosea.h') >= 0 &&
      omitidas.length === 1 && omitidas[0].indexOf('platformio.ini') === 0 &&
      omitidas[0].indexOf('lib/nosea.h') < 0,
      estado().textContent + ' | ' + JSON.stringify(omitidas));
    // 5) El fondo lo decide el manifiesto (F6-I19): la nota describe el fondo
    //    del elegido y el selector queda SIEMPRE libre (para Generar .h y para
    //    el manifiesto nuevo).
    const fondoFijo = JSON.stringify({ tipo: 'GWM', version: 1, descripcion: 'Fondo fijo',
      destino: 'mega', generar: 'prueba', gwc: 'h', fondo: '3',
      formatoGWC: 'GWC1', ficheros: man.ficheros });
    ficherosDir.push(await deCarpeta('fondo_fijo.json', new TextEncoder().encode(fondoFijo).buffer));
    await U.cargarEn('carpetaGenerador', ficherosDir, 2500);
    document.getElementById('genManifiesto').value = '12';   // fondo_fijo
    document.getElementById('genManifiesto').dispatchEvent(new Event('change'));
    ok('D13: un manifiesto con fondo fijo (3) se describe en la nota y el selector queda libre',
      !document.getElementById('genFondo').disabled && /fondo 3/.test(nota().textContent),
      nota().textContent);
    document.getElementById('genManifiesto').value = '0';    // mega_prueba_0_h, de nuevo
    document.getElementById('genManifiesto').dispatchEvent(new Event('change'));
    ok('D13: al volver a Mega + Prueba + h, la nota vuelve al fondo 0 del manifiesto',
      /fondo 0/.test(nota().textContent), nota().textContent);
    // 6) Generar manifiesto: deriva del directorio el .json de la combinación
    //    de abajo (Mega + Prueba + h) y lo baja; el espía captura el Blob.
    document.getElementById('genFondo').value = '0';         // el fondo del selector, explicito en el manifiesto
    document.getElementById('genFondo').dispatchEvent(new Event('change'));
    const bajados = [];
    const dbReal = basePack.descargarBlob;
    basePack.descargarBlob = function (blob, nombre) { bajados.push({ nombre: nombre, blob: blob }); };
    try {
      document.getElementById('btnGeneradorManifiesto').click();
      await U.esperar(1500);
    } finally {
      basePack.descargarBlob = dbReal;
    }
    ok('D13: Generar manifiesto baja mega_prueba_0_h.json',
      bajados.length === 1 && bajados[0].nombre === 'mega_prueba_0_h.json',
      bajados.map(b => b.nombre).join(', '));
    let gen = null;
    if (bajados.length === 1) {
      const texto = await new Promise((resolver, rechazar) => {
        const fr = new FileReader();
        fr.onload = () => resolver(String(fr.result));
        fr.onerror = () => rechazar(fr.error);
        fr.readAsText(bajados[0].blob);
      });
      try { gen = JSON.parse(texto); } catch (e) { gen = null; }
    }
    ok('D13: el manifiesto derivado declara tipo GWM, version 1, generar prueba, fondo 0 y los ficheros del real',
      !!gen && gen.tipo === 'GWM' && gen.version === 1 && gen.generar === 'prueba' &&
      typeof gen.descripcion === 'string' && gen.fondo === '0' &&
      gen.formatoGWC === 'GWC1' &&
      JSON.stringify(gen.ficheros) === JSON.stringify(man.ficheros),
      gen ? JSON.stringify({ tipo: gen.tipo, version: gen.version, ficheros: gen.ficheros.length }) : 'no se parsea');
    // 7) El renombrado dentro de la propia lista (F6-I19): «origen >> destino».
    const renombre = JSON.stringify({ tipo: 'GWM', version: 1, descripcion: 'Renombre',
      destino: 'mega', generar: 'prueba', gwc: 'h', fondo: '0',
      formatoGWC: 'GWC1', ficheros: [{ nombre: 'platformio.ini', renombrar: 'plataforma.ini' }] });
    ficherosDir.push(await deCarpeta('renombre.json', new TextEncoder().encode(renombre).buffer));
    await U.cargarEn('carpetaGenerador', ficherosDir, 2500);
    document.getElementById('genManifiesto').value = '13';   // renombre
    document.getElementById('genManifiesto').dispatchEvent(new Event('change'));
    document.getElementById('genFondo').value = '3';         // el selector NO manda:
    document.getElementById('genFondo').dispatchEvent(new Event('change'));   // el fondo lo pone el manifiesto (0)
    const renombradas = [];
    const gp2 = basePack.guardarPACK;
    basePack.guardarPACK = async function (entradas, nombreBase) {
      renombradas.push(entradas.map(e => e.nombre));
      return { blob: null };
    };
    try {
      document.getElementById('btnGeneradorGenerar').click();
      await U.esperar(1500);
    } finally {
      basePack.guardarPACK = gp2;
    }
    ok('D13: la entrada «origen >> destino» viaja con la ruta del destino',
      renombradas.length === 1 && renombradas[0].indexOf('plataforma.ini') === 0 &&
      renombradas[0].indexOf('platformio.ini') < 0,
      JSON.stringify(renombradas));
    document.getElementById('genManifiesto').value = '0';
    document.getElementById('genManifiesto').dispatchEvent(new Event('change'));
    ok('D13: al terminar, el manifiesto elegido vuelve a ser Mega + Prueba + h',
      baseGenerador.estado().manifiesto === 'mega_prueba_0_h.json',
      JSON.stringify(baseGenerador.estado()));
    return out;
  }

  // F6-I18 (cambiar el fondo o la portada sin limpiar): con la misma
  // img_s, el Aplicar de la pestaña Cartucho NO reconstruye el cartucho:
  // sustituye el fondo y la portada en memoria y los segmentos y su
  // autoría quedan como estaban. Cambiar img_s sigue siendo destructivo.
  async function _pruebaD14() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const estado = () => document.getElementById('estado').textContent;
    // Un PNG de un color liso, como File (lo que entrega el selector).
    const pngDeColor = async (rgb) => {
      const c = document.createElement('canvas'); c.width = 320; c.height = 240;
      const g = c.getContext('2d'); g.fillStyle = rgb; g.fillRect(0, 0, 320, 240);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      return U.fichero('fondo.png', await blob.arrayBuffer(), 'image/png');
    };
    const ficheroDeTarjeta = async (indice, fichero) => {
      const input = document.querySelectorAll('#fichaCartucho input[type=file]')[indice];
      const dt = new DataTransfer(); dt.items.add(fichero);
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await U.esperar(400);
    };
    await U.cargarEn('ficheroCartucho',
      [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    await U.cargarEn('ficheroCartucho',
      [U.fichero('g.zip', await U.traerBytes('pruebas/cartuchos/cartucho_GWI.zip'))], 3500);
    const antes = _estado();
    const cambiosAntes = baseDescomponer.numeroDeCambios();
    const segsAntes = baseDescomponer.resumen().segmentos;
    ok('D14 (previo): el GWI cargado tiene autoría y segmentos',
      antes.tipo === 'GWI' && cambiosAntes > 0 && segsAntes > 0,
      'cambios=' + cambiosAntes + ' segmentos=' + segsAntes);
    // 1) Cambiar SOLO el fondo en la ficha y aplicar: EN CALIENTE.
    await ficheroDeTarjeta(1, await pngDeColor('#336699'));   // tarjeta img_f
    ok('D14 (previo): la ficha queda como borrador tras cargar el fondo',
      baseFicha.hayCambios(), String(baseFicha.hayCambios()));
    document.getElementById('btnAplicarCartucho').click();
    await U.esperar(1500);
    ok('D14: Aplicar con la misma img_s avisa del cambio en caliente',
      /fondo y portada cambiados/.test(estado()), estado());
    ok('D14: los segmentos siguen en memoria',
      baseDescomponer.resumen().segmentos === segsAntes,
      'segmentos=' + baseDescomponer.resumen().segmentos + ' (antes ' + segsAntes + ')');
    ok('D14: la autoría no se toca',
      baseDescomponer.numeroDeCambios() === cambiosAntes,
      'cambios=' + baseDescomponer.numeroDeCambios() + ' (antes ' + cambiosAntes + ')');
    ok('D14: el cartucho sigue siendo el mismo GWI',
      _estado().tipo === 'GWI' && _estado().nombre === antes.nombre, JSON.stringify(_estado()));
    ok('D14: el fondo en memoria es el nuevo (img_f sustituido)',
      !!baseDirector.imagenFondo() &&
      baseDirector.imagenFondo() === baseFicha.imagenesEnMemoria().img_f, '');
    ok('D14: la ficha queda aplicada (sin cambios sin aplicar)',
      !baseFicha.hayCambios(), String(baseFicha.hayCambios()));
    // 2) Cambiar img_s: destructivo, reconstruye y limpia como siempre.
    await ficheroDeTarjeta(0, await pngDeColor('#000000'));   // tarjeta img_s
    document.getElementById('btnAplicarCartucho').click();
    await U.esperar(2500);
    ok('D14: cambiar img_s reconstruye el cartucho y limpia la memoria',
      /descarta el historial/.test(estado()) &&
      baseDescomponer.numeroDeCambios() < cambiosAntes, estado());
    return out;
  }

  Pruebas.registrar([
    // F5-I19: d5 y d6 necesitan la página RECIÉN cargada: d5 PRIMERO.
    { id: 'pd01', grupo: 'director', nombre: 'D1 GWC tras GWI', destructiva: true, ejecutar: (o) => _pruebaD1(o) },
    { id: 'pd02', grupo: 'director', nombre: 'D2 GWB que no descompone', destructiva: true, ejecutar: () => _pruebaD2() },
    { id: 'pd03', grupo: 'director', nombre: 'D3 cartucho incompatible', destructiva: true, ejecutar: () => _pruebaD3() },
    { id: 'pd04', grupo: 'director', nombre: 'D4 GWB sobre autoría', destructiva: true, ejecutar: () => _pruebaD4() },
    { id: 'pd05', grupo: 'director', nombre: 'D5 GWC sin máquina (limpia la carga previa)', destructiva: true, ejecutar: () => _pruebaD5() },
    { id: 'pd06', grupo: 'director', nombre: 'D6 carga sin setup (F5-I19)', destructiva: true, ejecutar: () => _pruebaD6() },
    { id: 'pd07', grupo: 'director', nombre: 'D7 cambio de máquina en caliente (F5-I19)', destructiva: true, ejecutar: () => _pruebaD7() },
    { id: 'pd08', grupo: 'director', nombre: 'D8 botón Limpiar de la Carga (F5-I19)', destructiva: true, ejecutar: () => _pruebaD8() },
    { id: 'pd09', grupo: 'director', nombre: 'D9 aplicar propaga datos comunes y confirma (F5-I20)', destructiva: true, ejecutar: () => _pruebaD9() },
    { id: 'pd10', grupo: 'director', nombre: 'D10 ajuste de resolución (F5-I21)', destructiva: true, ejecutar: () => _pruebaD10() },
    { id: 'pd11', grupo: 'director', nombre: 'D11 fondo del GWC en el emulador (A02)', destructiva: true, ejecutar: () => _pruebaD11() },
    { id: 'pd12', grupo: 'director', nombre: 'D12 la pestaña Generador en dos partes (F6-I19)', destructiva: true, ejecutar: () => _pruebaD12() },
    { id: 'pd13', grupo: 'director', nombre: 'D13 generación Mega + Prueba + h con el manifiesto del directorio (F6-I19)', destructiva: true, ejecutar: () => _pruebaD13() },
    { id: 'pd14', grupo: 'director', nombre: 'D14 fondo y portada sin limpiar (F6-I18)', destructiva: true, ejecutar: () => _pruebaD14() }
  ]);
})();

if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module)
  require('./lanzador.js').lanzar('director');
