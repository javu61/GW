// El nucleo comun (F6-I08): la lectura del GWC y el montaje de las tablas
// SE USA EN: todos los entornos que llevan nucleo (pruebas, juego y traza
// en ambas placas, y los de la via SD).
// (F6-I06) y el estado de los segmentos, como el simulador. No sabe en que
// placa corre: pide los bytes al modulo de carga (carga.h) y pinta a traves
// del motor grafico (grafico.h), elegidos por el entorno de platformio.ini.
// El color de fondo se guarda en RGB sin convertir: a RGB565 lo convierte
// cada placa (pantallaColor), porque color565 no esta garantizado en
// Adafruit_GFX (F6-I08).

#include <Arduino.h>
#include <carga.h>
#include <grafico.h>
#include <tablas.h>

const unsigned int TAM_CABECERA = 14;         // "GWC1" + CRC "#HHHH#" + tamanio
const unsigned int TAM_CABECERA_BLOQUE = 5;   // tipo (1) + tamano del contenido (4)

uint8_t byteEn(uint32_t i) { return cargaByte(i); }
uint16_t u16En(uint32_t i) { return byteEn(i) | ((uint16_t)byteEn(i + 1) << 8); }
uint32_t u32En(uint32_t i) { return u16En(i) | ((uint32_t)u16En(i + 2) << 16); }

/**
 * CRC-16/CCITT-FALSE sobre el cuerpo (desde el byte TAM_CABECERA)
 */
uint16_t crcCuerpo() {
  uint16_t crc = 0xFFFF;
  for (uint32_t i = TAM_CABECERA; i < cargaTamano(); i++) {
    crc ^= (uint16_t)byteEn(i) << 8;
    for (uint8_t b = 0; b < 8; b++)
      crc = (crc & 0x8000) ? (uint16_t)((crc << 1) ^ 0x1021) : (uint16_t)(crc << 1);
  }
  return crc;
}

// ---------- Las tablas (definidas aqui, unico punto, F6-I09) ----------
Sprite sprites[GWC_SPRITES_N];
Segmento segmentos[GWC_SEGMENTOS_N];
uint8_t nSprites = 0, nSegmentos = 0;
uint16_t anchoPantalla = 320, altoPantalla = 240;
uint8_t colorFondoRGB[3] = {255, 255, 255};
bool visible[GWC_SEGMENTOS_N];
bool cambio[GWC_SEGMENTOS_N];
SecuenciaCartucho secuenciaCartucho = {0, 0, {255, 255, 255, 255, 255}};
FondoCartucho fondoCartucho = {false, 0, 0, 0, 0, {0}};

bool cartuchoValidado = false;   // lo deja validarCartucho, para la
                                 // pantalla de comprobacion (F6-I14)
uint8_t estiloCartucho = 0;      // lo deja parsearCartucho (Bloque 0, F6-I14)
char nombreCartucho[13] = "";    // lo deja parsearCartucho (Bloque 0, F6-I16)

static bool validarCartuchoAhora();

/**
 * La cabecera "GWC1", el CRC del cuerpo y el tamano declarado. El
 * resultado queda guardado en cartuchoValidado: la pantalla de
 * comprobacion lo muestra sin recalcular el CRC (F6-I14).
 */
bool validarCartucho() {
  cartuchoValidado = validarCartuchoAhora();
  return cartuchoValidado;
}

/**
 * Valida el cartucho de verdad: tamaño mínimo, cabecera «GWC1», tamaño declarado y CRC del cuerpo.
 * @return true si el cartucho es válido.
 */
static bool validarCartuchoAhora() {
  if (cargaTamano() < TAM_CABECERA + TAM_CABECERA_BLOQUE) return false;
  if (byteEn(0) != 'G' || byteEn(1) != 'W' || byteEn(2) != 'C' || byteEn(3) != '1') return false;
  const char *hex = "0123456789ABCDEF";
  uint16_t crc = crcCuerpo();
  for (uint8_t i = 0; i < 4; i++) {          // los 4 digitos de "#HHHH#"
    if ((char)byteEn(5 + i) != hex[(crc >> (12 - 4 * i)) & 0xF]) return false;
  }
  return u32En(10) == cargaTamano();
}

/**
 * La configuracion del Bloque 1 (F6-I10): los campos 0xFFFF del formato
 * (nulos) llegan a configCartucho como 0 (finMecanismo, a 255).
 */
static uint16_t nuloA0(uint16_t v) { return (uint16_t)((v == 0xFFFF) ? 0 : v); }

// tiempoBase, aceleracion (3), rutas, fin (2): el campo reservado no va en la struct
ConfigCartucho configCartucho = {0, 0, 0, 0, 0, 255, 0};

// ---------- La lectura por bloques (F6-I17) ----------
//
// parsearCartucho recorre los bloques y llama a una funcion por tipo. Cada
// funcion comprueba lo PRIMERO el tamano de su bloque y devuelve false si no
// es el esperado o si no ha podido leerlo; un false hace fallar la carga.
// Los tipos que no se conocen se saltan. Si cambia el formato de un
// bloque, cambia la version del GWC ("GWC1" de la cabecera, que valida
// validarCartucho).

const uint32_t TAM_BLOQUE0 = 49;     // nombre (13) + 36
const uint32_t TAM_BLOQUE1 = 16;     // 8 valores uint16
const uint32_t TAM_BLOQUE4 = 6;      // ticks + 5 indices
const uint32_t TAM_REGISTRO_SEGMENTO = 32;

/**
 * Bloque 0: Datos Generales. Deja el nombre, el estilo, la pantalla, el
 * fondo y los conteos, y las direcciones de los bloques 2 y 3.
 */
static bool procesarBloque_0(uint32_t tam, uint32_t contenido,
                            uint32_t &dirSprites, uint32_t &dirSegmentos) {
  if (tam != TAM_BLOQUE0) return false;
  uint8_t n = 0;
  for (uint8_t i = 0; i < 12; i++) {         // 12 caracteres y cero final
    char c = (char)byteEn(contenido + i);
    if (c == 0) break;
    if (c >= 0x20 && c <= 0x7E) nombreCartucho[n++] = c;
  }
  nombreCartucho[n] = 0;
  estiloCartucho = byteEn(contenido + 13);
  anchoPantalla = u16En(contenido + 14);
  altoPantalla = u16En(contenido + 16);
  nSprites = byteEn(contenido + 18);
  nSegmentos = byteEn(contenido + 19);
  colorFondoRGB[0] = byteEn(contenido + 21);
  colorFondoRGB[1] = byteEn(contenido + 22);
  colorFondoRGB[2] = byteEn(contenido + 23);
  dirSprites = u32En(contenido + 33);        // direcciones absolutas
  dirSegmentos = u32En(contenido + 37);
  if (nSprites > GWC_SPRITES_N || nSegmentos > GWC_SEGMENTOS_N)
    return false;                            // config.h no va con este GWC (F6-I06)
  return true;
}

/**
 * Bloque 1: Configuracion (F6-I10).
 */
static bool procesarBloque_1(uint32_t tam, uint32_t contenido) {
  if (tam != TAM_BLOQUE1) return false;
  configCartucho.tiempoBase    = nuloA0(u16En(contenido + 0));
  // campo de contenido +2 RESERVADO (F8-I08): no se lee ni se guarda
  configCartucho.acelCada       = nuloA0(u16En(contenido + 4));
  configCartucho.acelResta      = nuloA0(u16En(contenido + 6));
  configCartucho.acelMinimo     = nuloA0(u16En(contenido + 8));
  configCartucho.rutasCada      = nuloA0(u16En(contenido + 10));
  uint16_t fin = u16En(contenido + 12);
  configCartucho.finMecanismo   = (fin == 0xFFFF) ? 255 : (uint8_t)fin;
  configCartucho.finContador    = nuloA0(u16En(contenido + 14));
  return true;
}

/**
 * Bloque 2: los sprites (tabla de direcciones + mascaras). Necesita los
 * conteos del Bloque 0, que siempre va el primero.
 */
static bool procesarBloque_2(uint32_t tam, uint32_t contenido) {
  if (tam < 4UL * nSprites) return false;
  for (uint8_t i = 0; i < nSprites; i++) {
    uint32_t desplazamiento = u32En(contenido + 4UL * i);
    if (desplazamiento + 4 > tam) return false;
    uint32_t registro = contenido + desplazamiento;
    uint16_t ancho = u16En(registro);
    uint16_t alto = u16En(registro + 2);
    uint32_t mascara = (uint32_t)((ancho + 7) / 8) * alto;
    if (desplazamiento + 4 + mascara > tam) return false;
    sprites[i].ancho = ancho;
    sprites[i].alto = alto;
    sprites[i].registro = registro;
  }
  // F6-I25: las mascaras se leen en cada pintado del juego; el modulo de
  // carga decide si copiarlas a RAM (la SD) o nada (la flash).
  cargaPrecachear(contenido, tam);
  return true;
}

/**
 * Bloque 3: los segmentos, registros fijos de 32 bytes.
 */
static bool procesarBloque_3(uint32_t tam, uint32_t contenido) {
  if (tam != TAM_REGISTRO_SEGMENTO * nSegmentos) return false;
  for (uint8_t i = 0; i < nSegmentos; i++) {
    unsigned int registro = contenido + TAM_REGISTRO_SEGMENTO * i;
    segmentos[i].tipo = byteEn(registro);
    segmentos[i].x = u16En(registro + 1);
    segmentos[i].y = u16En(registro + 3);
    segmentos[i].sprite = byteEn(registro + 5);
    // Los veinte enlaces en su orden fijo (F6-I11 + F6-I12); el nulo del
    // formato, 255. Los contadores y propiedades, con sus consumidores.
    uint8_t prop = byteEn(registro + 28);
    segmentos[i].siguiente = byteEn(registro + 6);
    segmentos[i].salvado = byteEn(registro + 7);
    segmentos[i].muerte = byteEn(registro + 8);
    segmentos[i].mostrarJunto = byteEn(registro + 9);
    segmentos[i].izquierda = byteEn(registro + 10);
    segmentos[i].derecha = byteEn(registro + 11);
    segmentos[i].arriba = byteEn(registro + 12);
    segmentos[i].abajo = byteEn(registro + 13);
    segmentos[i].colision = byteEn(registro + 14);
    for (uint8_t b = 0; b < 7; b++)          // barra_a..barra_g (@15..21)
      segmentos[i].barra[b] = byteEn(registro + 15 + b);
    for (uint8_t d = 0; d < 4; d++)          // digito_1..4 (@22..25)
      segmentos[i].digito[d] = byteEn(registro + 22 + d);
    segmentos[i].salvadoContador = byteEn(registro + 26);
    segmentos[i].muerteContador = byteEn(registro + 27);
    segmentos[i].primero = (prop & 0x01) != 0;      // bit 0: la marca
    segmentos[i].ascendente = (prop & 0x02) != 0;   // bit 1: la direccion
    segmentos[i].presentarCero = (prop & 0x04) != 0; // bit 2 (presentaciones)
    segmentos[i].contadorInterno = byteEn(registro + 29);
    segmentos[i].valorInicial = byteEn(registro + 30);
    segmentos[i].ruta = byteEn(registro + 31);
  }
  return true;
}

/**
 * Bloque 4: la Secuencia (F6-I12).
 */
static bool procesarBloque_4(uint32_t tam, uint32_t contenido) {
  if (tam != TAM_BLOQUE4) return false;
  secuenciaCartucho.ticks = byteEn(contenido + 0);
  secuenciaCartucho.n = 0;
  for (uint8_t s = 0; s < 5; s++) {          // hasta cinco indices, 255 = nulo
    uint8_t idx = byteEn(contenido + 1 + s);
    if (idx == 255) break;
    secuenciaCartucho.segmentos[secuenciaCartucho.n++] = idx;
  }
  return true;
}

/**
 * Bloque 5: el fondo (formato F6-I18/I20, lectura F6-I22). Contenido:
 * formato (1) + tamano de los datos (4, u32 little-endiano) + [Colores (2)
 * + Paleta (2 x n), solo en los formatos 2 y 3] + Imagen. Sin ancho ni
 * alto: los manda el Bloque 0. La imagen NO se copia: queda en la flash
 * del cartucho y el motor grafico la pinta desde alli (dirDatos). La
 * paleta SI se copia a RAM: son 2 x numColores bytes. El formato 10 (PNG)
 * solo existe en el simulador: aqui es un error, el cartucho hay que
 * regenerarlo.
 */
static bool procesarBloque_5(uint32_t tam, uint32_t contenido) {
  if (tam < 5) return false;
  uint8_t formato = byteEn(contenido);
  uint32_t tamDatos = u32En(contenido + 1);
  uint32_t tamPaleta = 0;
  if (formato == 2 || formato == 3) {
    if (tam < 7) return false;
    uint16_t n = u16En(contenido + 5);
    if (n == 0 || n > 256 || (formato == 3 && n > 16)) return false;
    tamPaleta = 2UL + 2UL * n;
    for (uint16_t c = 0; c < n; c++) {       // byte ALTO primero (F6-I18)
      fondoCartucho.paleta[c] =
        ((uint16_t)byteEn(contenido + 7 + 2UL * c) << 8) |
        byteEn(contenido + 8 + 2UL * c);
    }
    fondoCartucho.numColores = n;
  } else if (formato != 1) {
    return false;                            // 10 = PNG solo simulador
  }
  // El tamano de los datos lo manda la pantalla del Bloque 0, no el bloque:
  // el mismo contrato que el lector del Designer (F6-I21).
  uint32_t pixeles = (uint32_t)anchoPantalla * altoPantalla;
  uint32_t esperados = (formato == 1) ? 2UL * pixeles
                     : (formato == 2) ? pixeles
                     : (pixeles + 1) / 2;    // 4 bits: 2 pixeles por byte
  if (tamDatos != esperados) return false;
  if (tam != 5 + tamPaleta + tamDatos) return false;
  fondoCartucho.formato = formato;
  fondoCartucho.tamDatos = tamDatos;
  fondoCartucho.dirDatos = contenido + 5 + tamPaleta;
  fondoCartucho.presente = true;
  return true;
}

/**
 * Recorre los bloques y rellena las tablas. Devuelve false si falta un
 * bloque obligatorio, si alguno no tiene el tamano esperado o si las
 * direcciones del Bloque 0 no coinciden con donde estan los bloques.
 */
bool parsearCartucho() {
  uint32_t dirSprites = 0, dirSegmentos = 0;           // las que declara el Bloque 0
  uint32_t posSprites = 0, posSegmentos = 0;           // donde estan de verdad
  uint32_t tamSprites = 0, tamSegmentos = 0;
  uint32_t posFondo = 0, tamFondo = 0;                 // el Bloque 5, si viene
  bool hayBloque0 = false;
  nombreCartucho[0] = 0;
  fondoCartucho.presente = false;                      // por si se re-parsea
  uint32_t posicion = TAM_CABECERA;
  while (posicion + TAM_CABECERA_BLOQUE <= cargaTamano()) {
    uint8_t tipo = byteEn(posicion);
    uint32_t tam = u32En(posicion + 1);
    uint32_t contenido = posicion + TAM_CABECERA_BLOQUE;

    if (contenido + tam > cargaTamano()) return false;
    switch (tipo) {
      case 0:
        if (!procesarBloque_0(tam, contenido, dirSprites, dirSegmentos)) return false;
        hayBloque0 = true;
        break;
      case 1:
        if (!procesarBloque_1(tam, contenido)) return false;
        break;
      case 2:                                // se lee despues: necesita el Bloque 0
        posSprites = posicion;
        tamSprites = tam;
        break;
      case 3:                                // se lee despues: necesita el Bloque 0
        posSegmentos = posicion;
        tamSegmentos = tam;
        break;
      case 4:
        if (!procesarBloque_4(tam, contenido)) return false;
        break;
      case 5:                                // se lee despues: necesita la
        posFondo = posicion;                 // pantalla del Bloque 0 (F6-I22)
        tamFondo = tam;
        break;
      default:                               // los tipos desconocidos
        break;
    }
    posicion = contenido + tam;
  }
  if (!hayBloque0 || posSprites == 0 || posSegmentos == 0) return false;
  if (dirSprites != posSprites || dirSegmentos != posSegmentos) return false;
  if (!procesarBloque_2(tamSprites, posSprites + TAM_CABECERA_BLOQUE)) return false;
  if (!procesarBloque_3(tamSegmentos, posSegmentos + TAM_CABECERA_BLOQUE)) return false;
  if (posFondo != 0 &&
      !procesarBloque_5(tamFondo, posFondo + TAM_CABECERA_BLOQUE)) return false;

  return true;
}

// ---------- Estado y marcas (como el simulador) ----------

/**
 * Paso 4 del montaje (F6-I06): los estados se inicializan explicitamente.
 */
void mgIniciar() {
  for (uint8_t i = 0; i < nSegmentos; i++) {
    visible[i] = false;
    cambio[i] = false;
  }
}

void mgFijarSegmento(uint8_t i, bool v) { visible[i] = v; cambio[i] = true; }

/**
 * El comun no pinta: marca los cambios con grafSegmento y cada placa
 * decide como (F6-I08); el vuelco final, con grafPresentar, lo hace
 * quien termina la iteracion.
 */
void mgPresentar() {
  for (uint8_t i = 0; i < nSegmentos; i++) {
    if (!cambio[i]) continue;
    grafSegmento(i, visible[i]);
    cambio[i] = false;
  }
}