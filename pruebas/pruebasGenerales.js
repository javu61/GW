// pruebas/pruebasGenerales.js — Pruebas generales: GWC (CRC, lector) y ColorFondo
// ================================================================================================
// PROPÓSITO
//   Comprobaciones del formato GWC y del ColorFondo que no dependen de un cartucho concreto
//   (F5-I14). Las dos primeras montan su propio cartucho de laboratorio y no tocan nada; la
//   tercera carga cartuchos para ver la ficha y el pintado, y por eso sustituye el cartucho cargado.
//
// PRUEBAS (grupo «generales»)
//   G1 CRC y lector del GWC   Se genera y se lee; el CRC frente al cálculo independiente (vector
//                             «123456789» = 0x29B1) y detección de bytes intercambiados; errores
//                             claros del lector ante datos fuera de rango (con el CRC reparado, para
//                             que lo único que falle sea la validación).
//   G2 ColorFondo en el GWC   Fondo por defecto, viaje del ColorFondo, huella en el Código GWC, bit
//                             «combinar» en el Bloque 0 y tamaños de los Bloques 0 y 1.
//   G3 ColorFondo (ficha GWB) Destructiva: la ficha entrega el ColorFondo (el blanco no viaja) y un
//                             GWB sin img_f lo guarda y pinta el fondo con él.
//   G4 Bloque 5 Fondo (F6-I18) El fondo de img_f viaja YA escalado a la pantalla declarada,
//                             en los formatos 1/2/3 (sin ancho ni alto: los manda el Bloque 0;
//                             paleta con el byte ALTO primero, 2 px por byte en 4 bits);
//                             sin fondo, el bloque no existe; el alfa y los colores de más
//                             son error bloqueante; el factor de escalado es declarada/img_f.
//
// FUNCIONES
//   _pruebaCrcYLector         Prueba «G1 CRC y lector del GWC».
//   _pruebaColorFondo         Prueba «G2 ColorFondo en el GWC».
//   _pruebaColorFondoFicha    Prueba «G3 ColorFondo (ficha y GWB)».
//   _pruebaFondoGWC           Prueba «G4 Bloque 5 Fondo (F6-I18)».
//
// USO
//   Pestaña «Pruebas» (generadorGW.html por servidor local con GW_DEBUG) o, en consola:
//     pruebas\Lanzar.bat generales
// ================================================================================================
'use strict';

(function () {
  if (typeof Pruebas === 'undefined') return;     // en Node solo cuenta el lanzador del final

  function _pruebaCrcYLector() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const { json: j, sprites, pantalla: pant } = Pruebas.util.cartuchoLaboratorio();

    const g0 = baseCartucho.generarGWC(j, sprites, pant);
    ok('G1: GWC genera y se lee', baseCartucho.leerGWC(g0.bytes).segmentos.length === 3);

    const b = g0.bytes.slice();
    let i1 = -1, i2 = -1;
    for (let i = 14; i < b.length && i2 < 0; i++)
      for (let k = i + 1; k < b.length; k++) if (b[i] !== b[k]) { i1 = i; i2 = k; break; }
    const t = b[i1]; b[i1] = b[i2]; b[i2] = t;
    let msg = ''; try { baseCartucho.leerGWC(b); } catch (e) { msg = e.message; }
    ok('G1: CRC detecta bytes intercambiados (la suma aditiva no)', /CRC/.test(msg), msg);

    ok('G1: fondo por defecto blanco', baseCartucho.leerGWC(g0.bytes).fondo === '#FFFFFF');
    ok('G1: CRC del test = CRC del módulo', g0.codigo === Pruebas.util.codigoCRC(g0.bytes), g0.codigo);
    ok('G1: vector 123456789 = 0x29B1',
      Pruebas.util.crc16(new TextEncoder().encode('123456789')) === 0x29B1);

    const reparar = (bytes) => {
      const txt = Pruebas.util.codigoCRC(bytes);
      for (let k = 0; k < 6; k++) bytes[4 + k] = txt.charCodeAt(k);
      return bytes;
    };
    const falla = (nombre, mut, re) => {
      const c = g0.bytes.slice(); mut(c); reparar(c);
      let m = ''; try { baseCartucho.leerGWC(c); } catch (e) { m = e.message; }
      ok(nombre, re.test(m), m || '(no falló)');
    };
    const dv = new DataView(g0.bytes.buffer);
    const dir = (n) => dv.getUint32(14 + 5 + 13 + 12 + n * 4, true);   // F6-I16: +13 del nombre
    const regSeg0 = dir(3) + 5;
    falla('G1: sprite fuera de rango', c => { c[regSeg0 + 5] = 9; }, /sprite 9/);
    falla('G1: enlace fuera de rango', c => { c[regSeg0 + 6] = 50; }, /segmento 50/);
    const secIni = dir(4) + 5;
    falla('G1: Secuencia con segmento fuera de rango', c => { c[secIni + 1] = 77; },
      /Secuencia usa el segmento 77/);
    const cfgIni = dir(1) + 5;
    falla('G1: mecanismo de fin desconocido', c => { c[cfgIni + 12] = 9; c[cfgIni + 13] = 0; },
      /fin desconocido/);
    falla('G1: tabla de sprites que no cabe', c => { c[14 + 5 + 13 + 5] = 250; }, /sprite|segmento/);
    return out;
  }


  function _pruebaColorFondo() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const { json: j, sprites, pantalla: pant } = Pruebas.util.cartuchoLaboratorio();

    const g0 = baseCartucho.generarGWC(j, sprites, pant);
    const g1 = baseCartucho.generarGWC(Object.assign({}, j, { ColorFondo: '#336699' }),
      sprites, pant);
    const l1 = baseCartucho.leerGWC(g1.bytes);
    ok('G2: ColorFondo viaja al GWC', l1.fondo === '#336699', l1.fondo);
    ok('G2: ColorFondo cambia el código del GWC', g0.codigo !== g1.codigo,
      g0.codigo + ' / ' + g1.codigo);
    // F5-I14 (P06): el bit «combinar» viaja en el Bloque 0; F6-I16: el
    // Bloque 0 mide 49 (los 13 bytes del nombre delante) y el Bloque 1, 16.
    const gc = baseCartucho.generarGWC(Object.assign({}, j, { combinar: true }), sprites, pant);
    ok('G2: combinar viaja en el Bloque 0',
      baseCartucho.leerGWC(gc.bytes).combinar === true && baseCartucho.leerGWC(g0.bytes).combinar === false);
    const dv = new DataView(g0.bytes.buffer);
    ok('G2: Bloque 0 de 49 bytes (con nombre) y Bloque 1 de 16 bytes',
      dv.getUint32(14 + 1, true) === 49 && dv.getUint32(14 + 5 + 49 + 1, true) === 16);
    return out;
  }


  async function _pruebaColorFondoFicha(opc) {
    const U = Pruebas.util;
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    // La ficha entrega el ColorFondo; el blanco no viaja.
    baseFicha.poblar({ colorFondo: '#336699' });
    const ficha = { e: baseFicha.estado().colorFondo, d: baseFicha.datosCartucho().colorFondo };
    ok('G3: la ficha entrega ColorFondo', ficha.e === '#336699' && ficha.d === '#336699', JSON.stringify(ficha));
    baseFicha.poblar({ colorFondo: '#ffffff' });
    ok('G3: blanco no viaja', baseFicha.estado().colorFondo === null);

    // Un GWB sin img_f y con ColorFondo: el canvas se pinta de ese color.
    await U.cargarEn('ficheroCartucho', [U.fichero('setup2.json', await U.traerBytes('pruebas/cartuchos/setup2.json'))], 500);
    const c = document.createElement('canvas'); c.width = 40; c.height = 30;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 40, 30);
    const png = await new Promise(r => c.toBlob(r, 'image/png'));
    const json = { tipo: 'GWB', version: 1, nombre: 'cf', estilo: '2', ColorFondo: '#336699',
      imagenes: { img_s: 'img_s.png' }, botones: [] };
    const zip = new JSZip();
    zip.file('cartucho_GWB.json', JSON.stringify(json));
    zip.file('img_s.png', await png.arrayBuffer());
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    await U.cargarEn('ficheroCartucho', [U.fichero('cf.zip', bytes)], 1500);
    const pintado = { cf: baseDirector.colorFondo(), ficha: baseFicha.estado().colorFondo };
    ok('G3: GWB sin img_f guarda el ColorFondo', pintado.cf === '#336699' && pintado.ficha === '#336699', JSON.stringify(pintado));
    return out;
  }

  function _pruebaFondoGWC() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const { json: j, sprites, pantalla: pant } = Pruebas.util.cartuchoLaboratorio();
    const dirFondo = (gwc) => new DataView(gwc.bytes.buffer).getUint32(14 + 5 + 13 + 12 + 5 * 4, true);   // F6-I16: +13 del nombre
    const rgb565 = (r, g, b) => (((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3));

    // 1) Sin fondo: el Bloque 5 no existe y su dirección del Bloque 0 va a nulo.
    const g0 = baseCartucho.generarGWC(j, sprites, pant);
    ok('G4: sin fondo, el Bloque 5 no existe (dirección a nulo)',
      dirFondo(g0) === 0xFFFFFFFF && g0.bloques.fondo === 0 &&
      baseCartucho.leerGWC(g0.bytes).fondoImagen === null, dirFondo(g0));

    // 2) Con fondo blanco y negro del tamaño declarado: paleta de 4 bits
    //    (formato 3), dos colores, byte ALTO primero y 2 píxeles por byte.
    const fondo = document.createElement('canvas');
    fondo.width = 320; fondo.height = 240;
    const gg = fondo.getContext('2d');
    gg.fillStyle = '#FFFFFF'; gg.fillRect(0, 0, 320, 240);
    gg.fillStyle = '#000'; gg.fillRect(10, 10, 40, 20);
    const g1 = baseCartucho.generarGWC(j, sprites, pant, fondo);
    const f1 = baseCartucho.leerGWC(g1.bytes).fondoImagen;
    ok('G4: con fondo B/N, el Bloque 5 viaja en formato 3 a la resolución declarada',
      dirFondo(g1) !== 0xFFFFFFFF && !!f1 && f1.formato === 3 &&
      f1.ancho === 320 && f1.alto === 240 && f1.numColores === 2,
      f1 ? ('formato ' + f1.formato + ', ' + f1.ancho + 'x' + f1.alto + ', ' +
        f1.numColores + ' colores') : '(sin fondo)');
    const p1 = f1 && Array.from(f1.paleta);
    ok('G4: la paleta viaja en RGB565 con el byte ALTO primero (FFFF, 0000)',
      p1 && p1.length === 4 && p1[0] === 0xFF && p1[1] === 0xFF &&
      p1[2] === 0x00 && p1[3] === 0x00, JSON.stringify(p1 || []));
    const esperado1 = f1 ? 5 + 5 + 2 + f1.numColores * 2 + f1.datos.length : 0;
    ok('G4: el tamaño del bloque es 5 (cabecera) + 5 (formato) + paleta + datos (2 px por byte)',
      !!f1 && g1.bloques.fondo === esperado1 && f1.datos.length === Math.ceil(320 * 240 / 2) &&
      f1.total === g1.bloques.fondo,
      g1.bloques.fondo + ' vs ' + esperado1);
    ok('G4: el fondo entra bajo el CRC y en la estadística',
      g1.codigo !== g0.codigo && g1.bytes.length > g0.bytes.length &&
      baseCartucho.estadistica(g1).includes('Fondo ' + g1.bloques.fondo),
      baseCartucho.estadistica(g1));
    ok('G4: la estadística cierra con el color más habitual (#RRGGBB) en lugar del código GWC',
      /color más habitual #[0-9A-F]{6}\./.test(baseCartucho.estadistica(g1)) &&
      baseCartucho.estadistica(g1).indexOf('código GWC') < 0,
      baseCartucho.estadistica(g1));
    ok('G4: sin fondo, la estadística mantiene el código GWC',
      /código GWC #[0-9A-F]{4}#\./.test(baseCartucho.estadistica(g0)),
      baseCartucho.estadistica(g0));

    // 3) Fondo en tamaño ORIGINAL distinto de la declarada (un GWB descompuesto):
    //    el generador lo escala A la declarada antes de empaquetar el Bloque 5
    //    (la fuente del escalado es la propia img_f, nunca img_s).
    const fondo2 = document.createElement('canvas');
    fondo2.width = 160; fondo2.height = 120;
    const gg2 = fondo2.getContext('2d');
    gg2.fillStyle = '#FFFFFF'; gg2.fillRect(0, 0, 160, 120);
    gg2.fillStyle = '#000'; gg2.fillRect(10, 10, 20, 10);
    const f2 = baseCartucho.leerGWC(baseCartucho.generarGWC(j, sprites, pant, fondo2).bytes).fondoImagen;
    ok('G4: fondo más pequeño que la declarada se escala A la declarada',
      !!f2 && f2.formato === 3 && f2.ancho === 320 && f2.alto === 240,
      f2 ? (f2.ancho + 'x' + f2.alto) : '(sin fondo)');

    // 4) Fondo con más de 256 colores EXACTOS: RGB565 crudo (formato 1, sin
    //    paleta), 2 bytes por píxel con el byte ALTO primero y numColores a 0.
    const fondo3 = document.createElement('canvas');
    fondo3.width = 320; fondo3.height = 240;
    const dd3 = fondo3.getContext('2d').createImageData(320, 240);
    for (let i = 0; i < 300; i++) {
      const x = i % 20, y = Math.floor(i / 20);
      const p = (y * 320 + x) * 4;
      dd3.data[p] = (i % 32) * 8;
      dd3.data[p + 1] = Math.floor(i / 32) * 4;
      dd3.data[p + 2] = 0;
      dd3.data[p + 3] = 255;
    }
    // El resto del canvas, opaco (negro, que ya es uno de los 300 colores):
    // con el alfa bloqueante (F6-I18), un canvas a medias ya no se genera.
    for (let i = 3; i < dd3.data.length; i += 4) dd3.data[i] = 255;
    fondo3.getContext('2d').putImageData(dd3, 0, 0);
    const f3 = baseCartucho.leerGWC(baseCartucho.generarGWC(j, sprites, pant, fondo3).bytes).fondoImagen;
    ok('G4: fondo con 300 colores viaja en RGB565 crudo (formato 1, sin paleta)',
      !!f3 && f3.formato === 1 && f3.numColores === 0 && f3.paleta.length === 0 &&
      f3.datos.length === 320 * 240 * 2,
      f3 ? ('formato ' + f3.formato + ', ' + f3.numColores + ' colores, ' +
        f3.datos.length + ' bytes de datos') : '(sin fondo)');
    let bien3 = true;
    for (let i = 0; i < 300 && bien3; i++) {
      const x = i % 20, y = Math.floor(i / 20);
      const p = (y * 320 + x) * 2;
      const v = (f3.datos[p] << 8) | f3.datos[p + 1];
      const esperado = rgb565((i % 32) * 8, Math.floor(i / 32) * 4, 0);
      if (v !== esperado) bien3 = false;
    }
    ok('G4: los 300 colores viajan como RGB565 byte ALTO primero', bien3, '');

    // 5) Formato FORZADO (F6-I18): el B/N con formatoFondo 1 viaja en RGB565
    //    crudo aunque una paleta fuera más pequeña.
    const g4 = baseCartucho.generarGWC(j, sprites, pant, fondo, 1);
    const f4 = baseCartucho.leerGWC(g4.bytes).fondoImagen;
    ok('G4: formatoFondo 1 fuerza RGB565 crudo aunque la paleta fuera más pequeña',
      !!f4 && f4.formato === 1 && f4.numColores === 0 &&
      f4.datos.length === 320 * 240 * 2,
      f4 ? ('formato ' + f4.formato) : '(sin fondo)');

    // 6) 300 colores con el formato 3 FORZADO: error BLOQUEANTE con el
    //    número de colores, el formato, el tope y el color más habitual.
    let msg6 = '';
    try { baseCartucho.generarGWC(j, sprites, pant, fondo3, 3); } catch (e) { msg6 = e.message; }
    ok('G4: 300 colores con formato 3 es error bloqueante (con el color dominante)',
      /300 colores/.test(msg6) && /admite como máximo 16/.test(msg6) && /#[0-9A-F]{6}/.test(msg6), msg6);

    // 7) El formato 10 (PNG tal cual) NUNCA lo genera el Designer.
    let msg7 = '';
    try { baseCartucho.generarGWC(j, sprites, pant, fondo, 10); } catch (e) { msg7 = e.message; }
    ok('G4: el formato 10 (PNG) no lo genera el Designer', /no es válido/.test(msg7), msg7);

    // 8) Canal alfa: error BLOQUEANTE (el canvas premultiplica y altera la paleta).
    const fondo5 = document.createElement('canvas');
    fondo5.width = 320; fondo5.height = 240;
    const dd5 = fondo5.getContext('2d').createImageData(320, 240);
    for (let i = 0; i < dd5.data.length; i += 4) {
      dd5.data[i] = 255; dd5.data[i + 1] = 255; dd5.data[i + 2] = 255;
      dd5.data[i + 3] = (i === 0) ? 128 : 255;
    }
    fondo5.getContext('2d').putImageData(dd5, 0, 0);
    let msg8 = '';
    try { baseCartucho.generarGWC(j, sprites, pant, fondo5); } catch (e) { msg8 = e.message; }
    ok('G4: fondo con canal alfa es error bloqueante',
      /canal alfa/.test(msg8) && /opaco/.test(msg8), msg8);
    return out;
  }

  function _pruebaLimitesDestino() {
    const out = [];
    const ok = (n, c, x) => out.push([n, !!c, x === undefined ? '' : String(x)]);
    const capacidad = baseDescomponer.TAM_PARTICION_ESP32;
    const exacto = baseDescomponer.limiteESP32(capacidad);
    ok('G5: el GWC que ocupa exactamente la partición ESP32 cabe',
      exacto.cabe && exacto.exceso === 0 && baseDescomponer.avisoLimiteESP32(capacidad) === null,
      JSON.stringify(exacto));
    const exceso = baseDescomponer.limiteESP32(capacidad + 1);
    ok('G5: el exceso de un byte avisa del límite ESP32',
      !exceso.cabe && exceso.exceso === 1 &&
      /partición ESP32/.test(baseDescomponer.avisoLimiteESP32(capacidad + 1) || ''),
      JSON.stringify(exceso));
    const menor = baseDescomponer.limiteESP32(capacidad - 1);
    ok('G5: un GWC menor que la partición también cabe',
      menor.cabe && menor.exceso === 0 && baseDescomponer.avisoLimiteESP32(capacidad - 1) === null,
      JSON.stringify(menor));
    return out;
  }

  Pruebas.registrar([
    { id: 'crcLector', grupo: 'generales', nombre: 'G1 CRC y lector del GWC', ejecutar: () => _pruebaCrcYLector() },
    { id: 'colorFondo', grupo: 'generales', nombre: 'G2 ColorFondo en el GWC', ejecutar: () => _pruebaColorFondo() },
    { id: 'colorFondoFicha', grupo: 'generales', nombre: 'G3 ColorFondo (ficha y GWB)', destructiva: true,
      ejecutar: (o) => _pruebaColorFondoFicha(o) },
    { id: 'fondoGWC', grupo: 'generales', nombre: 'G4 Bloque 5 Fondo (F6-I18)', ejecutar: () => _pruebaFondoGWC() },
    { id: 'limitesDestino', grupo: 'generales', nombre: 'G5 Límites por destino (F10-I03)', ejecutar: () => _pruebaLimitesDestino() }
  ]);
})();

if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module)
  require('./lanzador.js').lanzar('generales');
