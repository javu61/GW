// El nucleo comun (F6-I08): la lectura del GWC y el montaje de las tablas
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

// CRC-16/CCITT-FALSE sobre el cuerpo (desde el byte TAM_CABECERA)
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

bool cartuchoValidado = false;   // lo deja validarCartucho, para la
                                 // pantalla de comprobacion (F6-I14)
uint8_t estiloCartucho = 0;      // lo deja parsearCartucho (Bloque 0, F6-I14)
char nombreCartucho[13] = "";    // lo deja parsearCartucho (Bloque 0, F6-I16)

static bool validarCartuchoAhora();

// La cabecera "GWC1", el CRC del cuerpo y el tamano declarado. El
// resultado queda guardado en cartuchoValidado: la pantalla de
// comprobacion lo muestra sin recalcular el CRC (F6-I14).
bool validarCartucho() {
  cartuchoValidado = validarCartuchoAhora();
  return cartuchoValidado;
}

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

// La configuracion del Bloque 1 (F6-I10): los campos 0xFFFF del formato
// (nulos) llegan a configCartucho como 0 (finMecanismo, a 255).
static uint16_t nuloA0(uint16_t v) { return (uint16_t)((v == 0xFFFF) ? 0 : v); }

ConfigCartucho configCartucho = {0, 0, 0, 0, 0, 0, 255, 0};

// Recorre los bloques y rellena las tablas (el Bloque 5, si existiera, se ignora).
bool parsearCartucho() {
  unsigned int dirSprites = 0, dirSegmentos = 0;
  uint32_t posicion = TAM_CABECERA;
  while (posicion + TAM_CABECERA_BLOQUE <= cargaTamano()) {
    uint8_t tipo = byteEn(posicion);
    uint32_t tam = u32En(posicion + 1);
    uint32_t contenido = posicion + TAM_CABECERA_BLOQUE;
    if (contenido + tam > cargaTamano()) return false;
    if (tipo == 1 && tam >= 16) {            // Bloque 1: Configuracion (F6-I10)
      configCartucho.pausaSimulador = nuloA0(u16En(contenido + 0));
      configCartucho.pausaExterna   = nuloA0(u16En(contenido + 2));
      configCartucho.acelCada       = nuloA0(u16En(contenido + 4));
      configCartucho.acelResta      = nuloA0(u16En(contenido + 6));
      configCartucho.acelMinimo     = nuloA0(u16En(contenido + 8));
      configCartucho.rutasCada      = nuloA0(u16En(contenido + 10));
      uint16_t fin = u16En(contenido + 12);
      configCartucho.finMecanismo   = (fin == 0xFFFF) ? 255 : (uint8_t)fin;
      configCartucho.finContador    = nuloA0(u16En(contenido + 14));
    }
    if (tipo == 4 && tam >= 6) {             // Bloque 4: la Secuencia (F6-I12)
      secuenciaCartucho.ticks = byteEn(contenido + 0);
      secuenciaCartucho.n = 0;
      for (uint8_t s = 0; s < 5; s++) {      // hasta cinco indices, 255 = nulo
        uint8_t idx = byteEn(contenido + 1 + s);
        if (idx == 255) break;
        secuenciaCartucho.segmentos[secuenciaCartucho.n++] = idx;
      }
    }
    if (tipo == 0) {                         // Datos Generales
      nombreCartucho[0] = 0;
      uint32_t base = 0;                     // sin nombre: el layout antiguo
      if (tam >= 49) {                       // con nombre (F6-I16): 13 bytes
        base = 13;                           // al inicio del contenido
        uint8_t n = 0;
        for (uint8_t i = 0; i < 12; i++) {   // 12 caracteres y cero final
          char c = (char)byteEn(contenido + i);
          if (c == 0) break;
          if (c >= 0x20 && c <= 0x7E) nombreCartucho[n++] = c;
        }
        nombreCartucho[n] = 0;
      }
      estiloCartucho = byteEn(contenido + base + 0);
      anchoPantalla = u16En(contenido + base + 1);
      altoPantalla = u16En(contenido + base + 3);
      nSprites = byteEn(contenido + base + 5);
      nSegmentos = byteEn(contenido + base + 6);
      colorFondoRGB[0] = byteEn(contenido + base + 8);
      colorFondoRGB[1] = byteEn(contenido + base + 9);
      colorFondoRGB[2] = byteEn(contenido + base + 10);
      dirSprites = u32En(contenido + base + 20);    // direcciones absolutas
      dirSegmentos = u32En(contenido + base + 24);  // (Bloque 0)
    }
    posicion = contenido + tam;
  }
  if (dirSprites == 0 || dirSegmentos == 0) return false;
  if (nSprites > GWC_SPRITES_N || nSegmentos > GWC_SEGMENTOS_N)
    return false;                            // config.h no va con este GWC (F6-I06)
  unsigned int contenidoSprites = dirSprites + TAM_CABECERA_BLOQUE;
  for (uint8_t i = 0; i < nSprites; i++) {   // tabla de direcciones + mascaras
    unsigned int registro = contenidoSprites + u32En(contenidoSprites + 4 * i);
    sprites[i].ancho = u16En(registro);
    sprites[i].alto = u16En(registro + 2);
    sprites[i].registro = registro;
  }
  unsigned int contenidoSegmentos = dirSegmentos + TAM_CABECERA_BLOQUE;
  for (uint8_t i = 0; i < nSegmentos; i++) { // registros fijos de 32 bytes
    unsigned int registro = contenidoSegmentos + 32 * i;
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

// ---------- Estado y marcas (como el simulador) ----------

// Paso 4 del montaje (F6-I06): los estados se inicializan explicitamente.
void mgIniciar() {
  for (uint8_t i = 0; i < nSegmentos; i++) {
    visible[i] = false;
    cambio[i] = false;
  }
}

void mgFijarSegmento(uint8_t i, bool v) { visible[i] = v; cambio[i] = true; }

// El comun no pinta: marca los cambios con grafSegmento y cada placa
// decide como (F6-I08); el vuelco final, con grafPresentar, lo hace
// quien termina la iteracion.
void mgPresentar() {
  for (uint8_t i = 0; i < nSegmentos; i++) {
    if (!cambio[i]) continue;
    grafSegmento(i, visible[i]);
    cambio[i] = false;
  }
}
