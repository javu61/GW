// pruebas/pruebasSelector.js — Suite S8: EL SELECTOR DE CARTUCHOS (F9-I07)
// ================================================================================================
// PROPÓSITO
//   Atacan el módulo designer/baseSelector.js con la capaSd simulada por el arnés (ficheros
//   File en memoria, como ya hace el Generador) y la capaFlash como el Uint8Array de la
//   partición. Necesitan una máquina cargada (la resolución y el estilo de la máquina mandan en
//   la validación, F5-I13) y los cartuchos de ejemplo del proyecto (pruebas/cartuchos), que
//   leen por URL: generadorGW.html debe abrirse por un servidor local.
//
// PRUEBAS (grupo «selector», F9-I07)
//   Q1  La lista: filtrado (no .gwc, ocultos, tamaño cero), ordenación alfabética y SOLO
//       NOMBRES desde el Bloque 0 (sin validez ni motivo, F9-I07). Los defectos se detectan
//       AL ELEGIR (validación completa): truncado (tamaño), CRC incorrecto, versión,
//       resolución distinta, más botones que el aparato, mayor que la partición; un rechazo
//       no toca la partición.
//   Q2  La copia y la marca: elegir copia a la partición POR BLOQUES, verifica y escribe la
//       marca (CRC + tamaño); los bytes de la partición son los del fichero; elegir el mismo
//       VUELVE A COPIAR (sin el atajo de «ya está», F9-I07); elegir otro copia.
//   Q3  El corte simulado y la recuperación: la copia abortada a mitad DEJA LA PARTICIÓN SIN
//       MARCA (al arrancar se entra en el selector, nunca en un cartucho a medias); recopiar
//       después deja la partición idéntica al fichero, sin residuos.
//   Q4  Jugar desde la partición: el cartucho montado es el mismo que el del fichero (mismo
//       Código GWC, mismos sprites) y la partida arranca; el flujo Encender juega con la marca.
//   Q6  Limpiar la flash y el simulador independiente: el botón deja la partición a 0xFF y
//       SIN marca (Encender abre el selector, nunca juega un fantasma); la pestaña Simulador
//       nunca se deshabilita y, sin Setup, monta la máquina por defecto (estilo 5, 320×240).
//   Q7  Los dos estados del simulador (F9-I08): con el editor ABIERTO se comporta como antes
//       (barra del aparato y panel SD escondidos, el trío lanza 0/1/2, Select no abre el
//       selector, sin setup el Simulador se deshabilita); con el editor CERRADO vuelve el
//       modo completo (flash + SD) y Encender abre el selector.
//   Q8  Cargar particion.bin (F9-I08): la flash se REEMPLAZA entera y la marca se RECONSTRUYE
//       del contenido (la NVS simulada viaja con la flash): Encender con un cartucho válido
//       juega DIRECTO; con contenido no válido, sin marca y al selector.
//   Q9  Las tres máquinas del simulador completo (F9-I08): los botones 2/4/5 de la barra
//       cambian la máquina SIN editor (reinician: cartucho y flash fuera, la SD se conserva,
//       el selector delante) y la activa queda marcada.
//   Q10 Las portadas GWP (F9-I05): la SD empareja los .gwp con los .gwc POR NOMBRE BASE
//       (sin mayúsculas; los huérfanos se ignoran); leerGWP valida el formato (tamaño fijo,
//       bloques) y el CRC contra el del GWC conocido; elegir con GWP pareja sigue copiando
//       SOLO el GWC; la miniatura del marcado se carga (y sin pareja, cae al texto).
//   Q5  Los botones: el trío responde por sus nombres nuevos (Start/Stop/Select, F9-I03);
//       Select detiene la partida y abre el selector; dentro, IZQ (0) sube y DER (4) baja
//       en la lista, Start (6) elige, Select cierra y el Stop (7) ya no mueve la lista
//       (PA1, F9-I11). El trío conserva las teclas del setup (Z/X/C en setup2).
//
// Pestaña «Pruebas» (generadorGW.html por servidor local con GW_DEBUG) o, en consola:
//   pruebas\Lanzar.bat selector
// ================================================================================================
'use strict';

(function () {
  if (typeof Pruebas === 'undefined') return;     // en Node solo cuenta el lanzador del final

  const U = Pruebas.util;

  // ---------------- Arnés ----------------

  /** La máquina de las pruebas: setup2 (estilo 2, 320×240). */
  async function _cargarSetup() {
    await U.cargarEn('ficheroCartucho',
      [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 600);
  }

  /** El cartucho bueno de las pruebas (estilo 2, 320×240, como la máquina).
   * Se GENERA en la prueba y no el fichero de pruebas/cartuchos (que es del
   * formato viejo, Bloque 0 sin nombre): el contrato GWC1 lleva siempre el
   * nombre en el Bloque 0 (F9-I07). */
  async function _bueno() {
    const { json: j0, sprites, pantalla: pant } = U.cartuchoLaboratorio();
    const j = Object.assign({}, j0, { estilo: '2', nombre: 'paracaidas' });
    return baseCartucho.generarGWC(j, sprites, pant).bytes;
  }

  /** Un segundo cartucho bueno, de laboratorio (estilo 2, 320×240). */
  function _bueno2() {
    const { json: j, sprites, pantalla: pant } = U.cartuchoLaboratorio();
    const j2 = Object.assign({}, j, { estilo: '2', resolucion: { ancho: 320, alto: 240 } });
    return baseCartucho.generarGWC(j2, sprites, pant).bytes;
  }

  /** El estado que la prueba deja atrás: sin marca, sin tarjeta, sin selector. */
  function _limpiarSelector() {
    if (typeof baseSelector === 'undefined') return;
    baseSelector.fijarCorteSimulado(false);
    if (baseSelector.estaActivo()) baseSelector.cerrar();
  }

  /** Pone la tarjeta con los ficheros dados y la explora. */
  async function _montarSD(files) {
    baseSelector.montarCarpeta(files);
    return await baseSelector.explorar();
  }

  /** Detiene la partida si está en marcha (deja el director en paz). */
  async function _pararPartida() {
    if (typeof juegoDirector !== 'undefined' && juegoDirector.enMarcha && juegoDirector.enMarcha()) {
      juegoDirector.setStop();
      await U.esperar(1200);
    }
  }

  // ---------------- Q1: la lista (solo nombres desde el Bloque 0) ----------------

  async function _pruebaQ1() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    await _cargarSetup();

    const bueno = await _bueno();
    const crcMal = bueno.slice(); crcMal[crcMal.length - 1] ^= 0xFF;   // el CRC declarado ya no vale (el último byte solo toca el cuerpo)
    const truncado = bueno.slice(0, bueno.length - 10);
    const otraVersion = bueno.slice(); otraVersion[3] = 50;    // '2'
    const { json: j, sprites, pantalla: pant } = U.cartuchoLaboratorio();
    const gwcLab = baseCartucho.generarGWC(j, sprites, pant).bytes;   // estilo 4: más botones que la máquina
    const jRes = Object.assign({}, j, { resolucion: { ancho: 400, alto: 300 } });
    const gwcRes = baseCartucho.generarGWC(jRes, sprites,
      { ancho: 400, alto: 300, fuente: { ancho: 400, alto: 300 } }).bytes;   // resolución distinta
    const grande = new Uint8Array(baseSelector.tamParticion() + 1);

    const lista = await _montarSD([
      U.fichero('b.gwc', bueno),
      U.fichero('a_crc.gwc', crcMal),
      U.fichero('c_truncado.gwc', truncado),
      U.fichero('d_version.gwc', otraVersion),
      U.fichero('e_botones.gwc', gwcLab),
      U.fichero('f_resolucion.gwc', gwcRes),
      U.fichero('g_grande.gwc', grande),
      U.fichero('nota.txt', new TextEncoder().encode('no es un cartucho')),
      U.fichero('.oculto.gwc', bueno),
      U.fichero('cero.gwc', new Uint8Array(0))
    ]);

    const nombres = lista.map(e => e.nombre);
    ok('Q1: la lista solo trae los .gwc visibles y no vacíos (alfabética)',
      U.igual(nombres, ['a_crc.gwc', 'b.gwc', 'c_truncado.gwc', 'd_version.gwc',
        'e_botones.gwc', 'f_resolucion.gwc', 'g_grande.gwc']), JSON.stringify(nombres));

    // La lista ya NO trae validez ni motivo (F9-I07): solo {nombre, titulo, tam}.
    ok('Q1: las entradas solo traen nombre, titulo y tam',
      lista.every(e => e.valido === undefined && e.motivo === undefined && e.crc === undefined &&
        typeof e.titulo === 'string' && e.titulo.length > 0 && e.tam > 0), JSON.stringify(lista[0]));
    ok('Q1: el titulo sale del Bloque 0 (nombre del juego)',
      lista[1].titulo === 'paracaidas', lista[1].titulo);

    // Los defectos se detectan AL ELEGIR: la validación completa corre ahí
    const casos = [[0, 'CRC'], [2, 'tamaño'], [3, 'versión'], [4, 'botones'],
      [5, 'resolución'], [6, 'tamaño']];
    for (const par of casos) {
      const r = await baseSelector.elegir(par[0], { jugar: false });
      ok('Q1: elegir ' + nombres[par[0]] + ' avisa ' + par[1],
        r.ok === false && r.motivo === par[1], JSON.stringify(r));
    }
    ok('Q1: los rechazos no tocan la partición', baseSelector.marcaActual().valida === false);
    return out;
  }

  // ---------------- Q2: la copia, la marca y la verificación ----------------

  async function _pruebaQ2() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    await _cargarSetup();

    const bueno = await _bueno();
    const bueno2 = _bueno2();
    await _montarSD([U.fichero('a_paracaidas.gwc', bueno), U.fichero('b_laboratorio.gwc', bueno2)]);

    const r1 = await baseSelector.elegir(0, { jugar: false });
    const marca1 = baseSelector.marcaActual();
    ok('Q2: elegir copia y escribe la marca', r1.ok === true && r1.copiado === true &&
      marca1.valida === true, JSON.stringify({ r1: r1, marca: marca1 }));
    ok('Q2: la marca lleva el CRC y el tamaño del fichero',
      marca1.crc === U.crc16(bueno.subarray(14)) && marca1.tam === bueno.length, JSON.stringify(marca1));
    ok('Q2: la partición queda con los bytes del fichero',
      U.igual(Array.from(baseSelector.bytesParticion()), Array.from(bueno)), '');

    const r2 = await baseSelector.elegir(0, { jugar: false });
    ok('Q2: elegir el mismo de nuevo vuelve a copiar (sin el atajo de ya cargado, F9-I07)',
      r2.ok === true && r2.copiado === true && r2.motivo === null, JSON.stringify(r2));

    const r3 = await baseSelector.elegir(1, { jugar: false });
    const marca3 = baseSelector.marcaActual();
    ok('Q2: elegir otro copia (cambia la marca)', r3.ok === true && r3.copiado === true &&
      marca3.tam === bueno2.length && marca3.crc === U.crc16(bueno2.subarray(14)),
      JSON.stringify({ r3: r3, marca: marca3 }));
    ok('Q2: la partición queda con los bytes del nuevo',
      U.igual(Array.from(baseSelector.bytesParticion().subarray(0, bueno2.length)),
        Array.from(bueno2)), '');
    return out;
  }

  // ---------------- Q3: el corte simulado y la recuperación ----------------

  async function _pruebaQ3() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    await _cargarSetup();

    const bueno = await _bueno();
    const bueno2 = _bueno2();
    await _montarSD([U.fichero('a_paracaidas.gwc', bueno), U.fichero('b_laboratorio.gwc', bueno2)]);
    await baseSelector.elegir(0, { jugar: false });     // una copia buena, con su marca
    ok('Q3 (previo): la marca está escrita', baseSelector.marcaActual().valida === true);

    baseSelector.fijarCorteSimulado(true);
    const r = await baseSelector.elegir(1, { jugar: false });
    const marca = baseSelector.marcaActual();
    ok('Q3: el corte aborta la copia a mitad', r.ok === false && r.motivo === 'corte simulado',
      JSON.stringify(r));
    ok('Q3: tras el corte NO hay marca (al arrancar se entra en el selector)',
      marca.valida === false, JSON.stringify(marca));
    ok('Q3: tras el corte la partición no contiene el cartucho entero',
      !U.igual(Array.from(baseSelector.bytesParticion().subarray(0, bueno2.length)),
        Array.from(bueno2)), '');

    // Encender sin marca: se entra en el selector
    const jugo = await baseSelector.encender();
    ok('Q3: Encender sin marca abre el selector (no juega)', jugo === false &&
      baseSelector.estaActivo() === true, 'jugo=' + jugo + ' activo=' + baseSelector.estaActivo());

    // La recuperación: recopiar deja la partición exacta, sin residuos
    baseSelector.fijarCorteSimulado(false);
    const r2 = await baseSelector.elegir(1, { jugar: false });
    ok('Q3: recopiar tras el corte funciona', r2.ok === true && r2.copiado === true, JSON.stringify(r2));
    ok('Q3: la partición recuperada es idéntica al fichero (sin residuos)',
      U.igual(Array.from(baseSelector.bytesParticion().subarray(0, bueno2.length)),
        Array.from(bueno2)), '');
    const marca2 = baseSelector.marcaActual();
    ok('Q3: la marca recuperada es válida', marca2.valida === true &&
      marca2.crc === U.crc16(bueno2.subarray(14)), JSON.stringify(marca2));
    return out;
  }

  // ---------------- Q4: jugar desde la partición ----------------

  async function _pruebaQ4() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    await _cargarSetup();

    const bueno = await _bueno();
    await _montarSD([U.fichero('paracaidas.gwc', bueno)]);

    const jugo = await baseSelector.elegir(0, { jugar: true });   // F9-I07: elegir devuelve {ok, motivo, copiado}
    await U.esperar(300);
    const enMarcha = juegoDirector.enMarcha && juegoDirector.enMarcha();
    ok('Q4: elegir con jugar arranca la partida', jugo && jugo.ok === true && enMarcha === true,
      'jugo=' + JSON.stringify(jugo) + ' enMarcha=' + enMarcha);
    const datos = baseDirector.datosCartucho();
    ok('Q4: el cartucho montado es un GWC', datos && datos.tipo === 'GWC', JSON.stringify(datos || {}));
    ok('Q4: el Código GWC del montado desde la partición es el del fichero',
      datos.codigoGWC === U.codigoCRC(bueno), datos.codigoGWC + ' vs ' + U.codigoCRC(bueno));
    const leido = baseCartucho.leerGWC(bueno);
    ok('Q4: los sprites del montado son los del fichero',
      datos.sprites.length === leido.sprites.length && datos.segmentos.length === leido.segmentos.length, '');

    // Encender con marca: juega directamente con lo que hay en la flash
    await _pararPartida();
    const jugo2 = await baseSelector.encender();
    await U.esperar(300);
    ok('Q4: Encender con marca válida juega desde la partición',
      jugo2 === true && juegoDirector.enMarcha && juegoDirector.enMarcha(), 'jugo2=' + jugo2);
    await _pararPartida();
    return out;
  }

  // ---------------- Q5: los botones Start Stop Select ----------------

  async function _pruebaQ5() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    await _cargarSetup();

    // El GWC por su camino normal (input del diseñador): el trío queda
    // en modo sistema con sus nombres nuevos (F9-I03).
    await U.cargarEn('ficheroCartucho',
      [U.fichero('paracaidas.gwc', await _bueno())], 1500);
    const etiqueta = (numero) => {
      const el = document.querySelector('.botonFisico[data-numero="' + numero + '"] .etiqueta');
      return el ? el.textContent : null;
    };
    ok('Q5: el 6 se llama Start', etiqueta('6') === 'Start', etiqueta('6'));
    ok('Q5: el 7 se llama Stop', etiqueta('7') === 'Stop', etiqueta('7'));
    ok('Q5: el 8 se llama Select', etiqueta('8') === 'Select', etiqueta('8'));
    const teclas = ['6', '7', '8'].map(n => {
      const el = document.querySelector('.botonFisico[data-numero="' + n + '"]');
      return el ? el.dataset.tecla : null;
    });
    ok('Q5: el trío conserva las teclas del setup (Z/X/C, sin cambiar)',
      U.igual(teclas, ['z', 'x', 'c']), JSON.stringify(teclas));

    // La tarjeta, detrás: Start (6) lanza, Select detiene y abre, Stop
    // cicla, Start elige, Select cierra (F9-I06).
    const bueno2 = _bueno2();
    await _montarSD([U.fichero('paracaidas.gwc', await _bueno()),
      U.fichero('laboratorio.gwc', bueno2)]);

    baseDirector.pulsarBoton('6');                       // Start: lanzar
    await U.esperar(300);
    ok('Q5: Start lanza la partida', juegoDirector.enMarcha && juegoDirector.enMarcha(), '');

    baseDirector.pulsarBoton('8');                       // Select: parar y abrir
    await U.esperar(1200);
    ok('Q5: Select detiene la partida y abre el selector',
      !juegoDirector.enMarcha() && baseSelector.estaActivo(), '');
    const i0 = baseSelector.indiceActual();
    baseDirector.pulsarBoton('4');                       // DER: baja en la lista (PA1, F9-I11)
    ok('Q5: el 4 baja en la lista', baseSelector.indiceActual() === (i0 + 1) % 2,
      i0 + ' -> ' + baseSelector.indiceActual());
    baseDirector.pulsarBoton('0');                       // IZQ: sube en la lista (PA1, F9-I11)
    ok('Q5: el 0 sube en la lista', baseSelector.indiceActual() === i0,
      baseSelector.indiceActual());
    baseDirector.pulsarBoton('7');                       // Stop: YA no mueve la lista (PA1)
    ok('Q5: el 7 deja de mover la lista', baseSelector.indiceActual() === i0,
      baseSelector.indiceActual());

    baseDirector.pulsarBoton('6');                       // Start: elegir y jugar
    await U.esperar(1200);
    ok('Q5: Start dentro del selector elige y juega',
      !baseSelector.estaActivo() && juegoDirector.enMarcha(), '');

    baseDirector.pulsarBoton('8');                       // Select: parar y abrir
    await U.esperar(1200);
    baseDirector.pulsarBoton('8');                       // Select: cerrar
    ok('Q5: Select cierra el selector sin cambiar nada',
      !baseSelector.estaActivo(), 'activo=' + baseSelector.estaActivo());
    await _pararPartida();
    return out;
  }

  // ---------------- Q6: limpiar la flash y el simulador independiente ----------------

  async function _pruebaQ6() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    await _cargarSetup();

    // Punto de partida: un cartucho en la flash, con su marca.
    await _montarSD([U.fichero('paracaidas.gwc', await _bueno())]);
    await baseSelector.elegir(0);
    await U.esperar(300);
    await _pararPartida();
    ok('Q6: hay marca tras elegir', baseSelector.marcaActual().valida === true, '');

    // LIMPIAR LA FLASH: la partición a 0xFF y sin marca (con GW_DEBUG no
    // se pide confirmación, criterio D8).
    ok('Q6: limpiarFlash limpia', baseSelector.limpiarFlash() === true, '');
    const m = baseSelector.marcaActual();
    ok('Q6: sin marca tras limpiar', m.valida === false && m.tam === 0, JSON.stringify(m));
    const bytes = baseSelector.bytesParticion();
    let todoFF = true;
    for (let i = 0; i < bytes.length; i++) if (bytes[i] !== 0xFF) { todoFF = false; break; }
    ok('Q6: la partición queda a 0xFF', todoFF, '');
    ok('Q6: el indicador dice Flash: vacía',
      document.getElementById('infoFlash').textContent === 'Flash: vacía',
      document.getElementById('infoFlash').textContent);

    // Encender sin marca: abre el selector, nunca juega un cartucho fantasma.
    await baseSelector.encender();
    await U.esperar(200);
    ok('Q6: Encender sin marca abre el selector', baseSelector.estaActivo(), '');

    // El simulador es INDEPENDIENTE: la pestaña nunca se deshabilita y,
    // sin Setup, entra con la máquina por defecto (estilo 5, 320×240).
    ok('Q6: la pestaña Simulador nunca se deshabilita',
      document.getElementById('pesSimulador').disabled === false, '');
    document.getElementById('btnLimpiarCarga').click();      // sin setup ni cartucho
    await U.esperar(300);
    document.getElementById('pesSimulador').click();
    await U.esperar(300);
    const maq = document.getElementById('maquina');
    ok('Q6: sin Setup el simulador monta la máquina por defecto',
      maq && !maq.classList.contains('oculto'), '');
    const info = document.getElementById('infoMaquina').textContent;
    ok('Q6: la máquina por defecto es estilo 5 y 320×240',
      info.indexOf('Botones: 5') >= 0 && info.indexOf('320×240') >= 0, info);
    baseSelector.cerrar();
    return out;
  }

  // ---------------- Q7: el simulador con dos estados (editor abierto/cerrado) ----------------

  async function _pruebaQ7() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    if (typeof baseSelector.limpiarFlash === 'function') baseSelector.limpiarFlash();
    // Cerrar el editor por si una prueba anterior lo dejó abierto.
    const btn = document.getElementById('btnEditor');
    if (btn.textContent === 'Cerrar editor') { btn.click(); await U.esperar(200); }

    // ABRIR EL EDITOR: modo editor (como antes): barra del aparato y
    // panel de la SD escondidos, simulador limpio, delante la Carga.
    btn.click();
    await U.esperar(300);
    ok('Q7: abrir el editor pone el modo editor',
      document.body.classList.contains('editorAbierto'), '');
    ok('Q7: la barra del aparato se esconde en modo editor',
      document.getElementById('barraSimulador').offsetParent === null, '');
    ok('Q7: el panel de la SD se esconde en modo editor',
      document.getElementById('panelSD').offsetParent === null, '');
    ok('Q7: sin setup, el Simulador se deshabilita en modo editor',
      document.getElementById('pesSimulador').disabled === true, '');

    // El trío lanza como antes (F5-I10): Select NO abre el selector.
    baseDirector.pulsarBoton('8');
    await U.esperar(200);
    ok('Q7: Select en modo editor NO abre el selector', !baseSelector.estaActivo(), '');

    // Cargar por el editor (GWS + GWC) y jugar: en partida, Select no para.
    await _cargarSetup();
    await U.cargarEn('ficheroCartucho',
      [U.fichero('paracaidas.gwc', await _bueno())], 1500);
    ok('Q7: con setup, el Simulador se habilita en modo editor',
      document.getElementById('pesSimulador').disabled === false, '');
    baseDirector.pulsarBoton('6');                       // Start: lanzar
    await U.esperar(300);
    ok('Q7: Start lanza en modo editor', juegoDirector.enMarcha && juegoDirector.enMarcha(), '');
    baseDirector.pulsarBoton('8');                       // Select en partida: nada
    await U.esperar(300);
    ok('Q7: Select en partida no para ni abre el selector en modo editor',
      juegoDirector.enMarcha() && !baseSelector.estaActivo(), '');
    baseDirector.pulsarBoton('7');                       // Stop: para
    await U.esperar(1200);
    ok('Q7: Stop para la partida en modo editor', !juegoDirector.enMarcha(), '');

    // CERRAR EL EDITOR: modo completo: barra del aparato y SD de vuelta;
    // Encender sin marca abre el selector.
    btn.click();
    await U.esperar(300);
    ok('Q7: cerrar el editor vuelve al modo completo',
      !document.body.classList.contains('editorAbierto'), '');
    ok('Q7: la barra del aparato vuelve a verse',
      document.getElementById('barraSimulador').offsetParent !== null, '');
    await baseSelector.encender();
    await U.esperar(200);
    ok('Q7: Encender en modo completo abre el selector (sin marca)',
      baseSelector.estaActivo(), '');
    baseSelector.cerrar();
    return out;
  }

  // ---------------- Q8: cargar particion.bin (la marca viaja con la flash) ----------------

  async function _pruebaQ8() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    baseSelector.limpiarFlash();
    const btn = document.getElementById('btnEditor');
    if (btn.textContent === 'Cerrar editor') { btn.click(); await U.esperar(200); }
    await _cargarSetup();

    // Punto de partida: un cartucho en la flash (marca válida) y su volcado.
    await _montarSD([U.fichero('paracaidas.gwc', await _bueno())]);
    await baseSelector.elegir(0, { jugar: false });
    await U.esperar(300);
    ok('Q8: hay marca tras elegir', baseSelector.marcaActual().valida === true, '');
    const volcado = baseSelector.bytesParticion().slice();

    // CARGAR particion.bin: reemplaza la flash entera y RECONSTRUYE la
    // marca del contenido (F9-I08).
    baseSelector.limpiarFlash();
    ok('Q8: flash limpia antes de cargar (sin marca)',
      baseSelector.marcaActual().valida === false, '');
    const r = await baseSelector.cargarParticion(
      new File([volcado], 'particion.bin', { type: 'application/octet-stream' }));
    await U.esperar(200);
    const m = baseSelector.marcaActual();
    ok('Q8: cargarParticion reconstruye la marca del contenido',
      r.ok === true && m.valida === true && m.tam === volcado.length, JSON.stringify({ r, m }));
    const info = document.getElementById('infoFlash').textContent;
    ok('Q8: el indicador muestra el cartucho cargado',
      info.indexOf('Flash: ') === 0 && info.indexOf('vacía') < 0, info);

    // Con la marca reconstruida, Encender juega DIRECTO (no abre el selector).
    await baseSelector.encender();
    await U.esperar(300);
    ok('Q8: Encender tras cargar juega directo',
      juegoDirector.enMarcha && juegoDirector.enMarcha() && !baseSelector.estaActivo(), '');
    await _pararPartida();

    // Y un contenido que no es un GWC válido: sin marca y al selector.
    const rm = await baseSelector.cargarParticion(
      new File([new Uint8Array(64).fill(0xAB)], 'particion.bin', { type: 'application/octet-stream' }));
    ok('Q8: contenido no válido deja marca vacía',
      rm.ok === true && baseSelector.marcaActual().valida === false, JSON.stringify(rm));
    await baseSelector.encender();
    await U.esperar(200);
    ok('Q8: Encender con la flash inválida abre el selector', baseSelector.estaActivo(), '');
    baseSelector.cerrar();
    return out;
  }

  // ---------------- Q9: las tres máquinas del simulador completo ----------------

  async function _pruebaQ9() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    baseSelector.limpiarFlash();
    const btn = document.getElementById('btnEditor');
    if (btn.textContent === 'Cerrar editor') { btn.click(); await U.esperar(200); }
    document.getElementById('pesSimulador').click();
    await U.esperar(300);

    // La máquina activa (por defecto o la que traiga) se re-fija a 5.
    document.getElementById('btnEstilo5').click();
    await U.esperar(300);
    const info = () => document.getElementById('infoMaquina').textContent;
    ok('Q9: la máquina de 5 botones está activa y marcada',
      info().indexOf('Botones: 5') >= 0 &&
      document.getElementById('btnEstilo5').classList.contains('estiloActivo'), info());

    // La SD con un cartucho: tiene que SOBREVIVIR a los cambios de máquina.
    await _montarSD([U.fichero('paracaidas.gwc', await _bueno())]);
    await U.esperar(200);
    ok('Q9: la SD montada con un cartucho',
      baseSelector.sdMontada() && baseSelector.lista().length === 1, '');

    // Cambiar a 4: la máquina cambia, la flash se limpia y el selector
    // queda delante; la SD se conserva.
    document.getElementById('btnEstilo4').click();
    await U.esperar(300);
    ok('Q9: cambiar a 4 reinicia la máquina (Botones: 4) y la marca',
      info().indexOf('Botones: 4') >= 0 &&
      document.getElementById('btnEstilo4').classList.contains('estiloActivo') &&
      baseSelector.marcaActual().valida === false, info());
    ok('Q9: tras cambiar, el selector está delante', baseSelector.estaActivo(), '');
    ok('Q9: la SD se conserva al cambiar de máquina',
      baseSelector.sdMontada() && baseSelector.lista().length === 1, '');

    // Y a 2: igual, con la máquina nueva marcada.
    document.getElementById('btnEstilo2').click();
    await U.esperar(300);
    ok('Q9: cambiar a 2 reinicia la máquina (Botones: 2) y la marca',
      info().indexOf('Botones: 2') >= 0 &&
      document.getElementById('btnEstilo2').classList.contains('estiloActivo') &&
      baseSelector.marcaActual().valida === false, info());
    ok('Q9: el selector sigue delante con la máquina de 2', baseSelector.estaActivo(), '');
    baseSelector.cerrar();
    return out;
  }

  // ---------------- Q10: las portadas GWP ----------------

  /** Monta un GWP del formato v1 (anexo A01-GWP): cabecera espejo con el
   * CRC que se le pida y los dos bloques fijos con su relleno. */
  function _gwp(crcDeclarado, rellenoMiniatura, rellenoPortada) {
    const g = new Uint8Array(184344);
    g.set([0x47, 0x57, 0x50, 0x31]);                    // 'GWP' + '1'
    const codigo = baseSelector.codigoDeCRC(crcDeclarado);
    for (let k = 0; k < 6; k++) g[4 + k] = codigo.charCodeAt(k);
    new DataView(g.buffer).setUint32(10, g.length, true);
    g[14] = 0;                                          // bloque 0: miniatura
    new DataView(g.buffer).setUint32(15, 30720, true);
    g.fill(rellenoMiniatura, 19, 19 + 30720);
    const p1 = 19 + 30720;                              // bloque 1: portada
    g[p1] = 1;
    new DataView(g.buffer).setUint32(p1 + 1, 153600, true);
    g.fill(rellenoPortada, p1 + 5, p1 + 5 + 153600);
    return g;
  }

  async function _pruebaQ10() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    _limpiarSelector();
    await _cargarSetup();

    const bueno = await _bueno();
    const crcBueno = baseSelector.crc16(bueno.subarray(14)) >>> 0;
    const bueno2 = _bueno2();
    const crc2 = baseSelector.crc16(bueno2.subarray(14)) >>> 0;
    const gwpBueno = _gwp(crcBueno, 0xA5, 0x3C);        // la pareja de paracaidas
    const gwpCorrupto = _gwp(crc2, 0xA5, 0x3C);
    gwpCorrupto[0] = 0x58;                              // 'X': formato roto
    const gwpHuerfano = _gwp(crc2, 0xA5, 0x3C);         // sin GWC con su nombre

    const lista = await _montarSD([
      U.fichero('paracaidas.GWC', bueno),
      U.fichero('segundo.gwc', bueno2),
      U.fichero('Paracaidas.GWP', gwpBueno),            // mayúsculas y minúsculas mezcladas
      U.fichero('segundo.GWP', gwpCorrupto),            // pareja de segundo, pero corrupto
      U.fichero('huerfano.GWP', gwpHuerfano)            // sin GWC: ignorado
    ]);

    // El emparejamiento es POR NOMBRE BASE (sin mayúsculas): el GWP
    // corrupto de segundo EMPAREJA por nombre y falla al LEER; los GWP
    // huérfanos ni eso (nunca dan error).
    ok('Q10: los GWP con GWC de su nombre emparejan (el corrupto falla al leer)',
      U.igual(baseSelector.portadas(), ['paracaidas', 'segundo']), JSON.stringify(baseSelector.portadas()));
    ok('Q10: los GWP no entran en la lista de cartuchos',
      U.igual(lista.map(e => e.nombre), ['paracaidas.GWC', 'segundo.gwc']),
      JSON.stringify(lista.map(e => e.nombre)));

    // La lectura: formato + tamaños fijos + CRC del GWC compañero
    const r = await baseSelector.leerGWP('paracaidas.GWC', crcBueno);
    ok('Q10: leerGWP con el CRC del compañero vale',
      r.ok === true && r.miniatura.length === 30720 && r.portada.length === 153600, JSON.stringify(r.ok));
    ok('Q10: los bloques llegan con su contenido',
      r.ok && r.miniatura[0] === 0xA5 && r.miniatura[1] === 0xA5 && r.portada[0] === 0x3C, '');
    const rMal = await baseSelector.leerGWP('paracaidas.GWC', (crcBueno ^ 0xFFFF) & 0xFFFF);
    ok('Q10: el GWP con otro CRC no vale (la llave es el CRC del GWC)',
      rMal.ok === false && rMal.motivo === 'el GWP no vale (formato o CRC)', rMal.motivo);
    const rCorrupto = await baseSelector.leerGWP('segundo.gwc', crc2);
    ok('Q10: el GWP corrupto no vale', rCorrupto.ok === false, rCorrupto.motivo);
    const rHuerfano = await baseSelector.leerGWP('huerfano.gwc', crc2);
    ok('Q10: un GWP sin GWC no empareja', rHuerfano.ok === false, rHuerfano.motivo);

    // Elegir NO cambia por las portadas: la copia sigue llevando SOLO el GWC.
    const e1 = await baseSelector.elegir(0, { jugar: false });
    ok('Q10: elegir con GWP pareja copia y marca como siempre',
      e1.ok === true && e1.copiado === true && baseSelector.marcaActual().valida === true, JSON.stringify(e1));
    ok('Q10: la partición sigue siendo SOLO el GWC',
      baseSelector.bytesParticion().length === bueno.length, String(baseSelector.bytesParticion().length));
    // La miniatura del marcado (el CRC se verifica contra la marca, ya conocida)
    baseSelector.seleccionar(0);
    await baseSelector.cargarMiniatura();
    const miniatura = baseSelector.miniaturaActual();
    ok('Q10: la miniatura del marcado se carga del GWP',
      miniatura.nombre === 'paracaidas.GWC' && miniatura.bytes && miniatura.bytes.length === 30720,
      JSON.stringify({ nombre: miniatura.nombre, bytes: miniatura.bytes && miniatura.bytes.length }));

    // Sin pareja válida: el segundo cae al texto (bytes null, sin error)
    const e2 = await baseSelector.elegir(1, { jugar: false });
    ok('Q10: elegir sin GWP válido sigue funcionando',
      e2.ok === true && e2.copiado === true, JSON.stringify(e2));
    baseSelector.seleccionar(1);
    await baseSelector.cargarMiniatura();
    const miniatura2 = baseSelector.miniaturaActual();
    ok('Q10: sin GWP válido la miniatura cae al texto (null, sin error)',
      miniatura2.nombre === 'segundo.gwc' && miniatura2.bytes === null,
      JSON.stringify({ nombre: miniatura2.nombre, bytes: miniatura2.bytes }));
    return out;
  }

  // ---------------- Registro ----------------

  Pruebas.registrar([
    { id: 'selLista', grupo: 'selector', nombre: 'Q1 la lista y sus motivos', destructiva: true, ejecutar: () => _pruebaQ1() },
    { id: 'selCopia', grupo: 'selector', nombre: 'Q2 la copia y la marca', destructiva: true, ejecutar: () => _pruebaQ2() },
    { id: 'selCorte', grupo: 'selector', nombre: 'Q3 el corte simulado', destructiva: true, ejecutar: () => _pruebaQ3() },
    { id: 'selJugar', grupo: 'selector', nombre: 'Q4 jugar desde la particion', destructiva: true, ejecutar: () => _pruebaQ4() },
    { id: 'selBotones', grupo: 'selector', nombre: 'Q5 los botones del selector', destructiva: true, ejecutar: () => _pruebaQ5() },
    { id: 'selLimpiar', grupo: 'selector', nombre: 'Q6 limpiar la flash y el simulador independiente', destructiva: true, ejecutar: () => _pruebaQ6() },
    { id: 'selEstados', grupo: 'selector', nombre: 'Q7 los dos estados del simulador', destructiva: true, ejecutar: () => _pruebaQ7() },
    { id: 'selParticion', grupo: 'selector', nombre: 'Q8 cargar particion.bin', destructiva: true, ejecutar: () => _pruebaQ8() },
    { id: 'selEstilos', grupo: 'selector', nombre: 'Q9 las tres máquinas del simulador', destructiva: true, ejecutar: () => _pruebaQ9() },
    { id: 'selPortadas', grupo: 'selector', nombre: 'Q10 las portadas GWP', destructiva: true, ejecutar: () => _pruebaQ10() }
  ]);
})();

if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module)
  require('./lanzador.js').lanzar('selector');
