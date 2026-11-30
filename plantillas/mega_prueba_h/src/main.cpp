// Prueba del Mega (F6-I02): fondo liso (ColorFondo), segmentos pintados como
// tiras horizontales de la mascara y la Secuencia del cartucho como constante.
// Plantilla mega_prueba del Generador (F6-I03): los DATOS del cartucho no van
// aqui, viajan en include/gwc.h (el GWC en PROGMEM) e include/config.h (la
// Secuencia, los ticks, la pausa y la pantalla), que genera el Designer.
// Bibliotecas: Adafruit_GFX y MCUFRIEND_kbv (el shield TFT del Mega, F6-I01).
// La lectura del GWC y el montaje de las tablas: F6-I06 (y su algoritmo).

#include <Arduino.h>
#include <Adafruit_GFX.h>
#include <MCUFRIEND_kbv.h>

#include <gwc.h>
#include <config.h>

MCUFRIEND_kbv tft;

// ---------- Colores (RGB565) ----------
const uint16_t NEGRO = 0x0000;
uint16_t colorFondo = 0xFFFF;

// ---------- Lectura del GWC en la flash del Mega (PROGMEM) ----------
uint8_t byteEn(unsigned int i) { return pgm_read_byte(&GWC[i]); }
uint16_t u16En(unsigned int i) { return byteEn(i) | ((uint16_t)byteEn(i + 1) << 8); }
uint32_t u32En(unsigned int i) { return u16En(i) | ((uint32_t)u16En(i + 2) << 16); }

const unsigned int TAM_CABECERA = 14;         // "GWC1" + CRC "#HHHH#" + tamanio
const unsigned int TAM_CABECERA_BLOQUE = 5;   // tipo (1) + tamano del contenido (4)

// CRC-16/CCITT-FALSE sobre el cuerpo (desde el byte TAM_CABECERA)
uint16_t crcCuerpo() {
  uint16_t crc = 0xFFFF;
  for (unsigned int i = TAM_CABECERA; i < GWC_TAM; i++) {
    crc ^= (uint16_t)byteEn(i) << 8;
    for (uint8_t b = 0; b < 8; b++)
      crc = (crc & 0x8000) ? (uint16_t)((crc << 1) ^ 0x1021) : (uint16_t)(crc << 1);
  }
  return crc;
}

// ---------- El GWC parseado (solo va a RAM lo imprescindible, F6-I06) ----------
struct Sprite   { uint16_t ancho, alto; unsigned int registro; };
struct Segmento { uint8_t tipo; uint16_t x, y; uint8_t sprite; };

// El tamano de las tablas lo decide el cartucho (F6-I06): config.h declara
// GWC_SPRITES_N y GWC_SEGMENTOS_N ajustados a lo que dice su Bloque 0. Si
// faltan, queda el andamiaje fijo de 255 (unos 3,5 KB); ajustado al cartucho,
// menos de 1 KB.
#ifndef GWC_SPRITES_N
#define GWC_SPRITES_N 255
#endif
#ifndef GWC_SEGMENTOS_N
#define GWC_SEGMENTOS_N 255
#endif
Sprite sprites[GWC_SPRITES_N];
Segmento segmentos[GWC_SEGMENTOS_N];
uint8_t nSprites = 0, nSegmentos = 0;
uint16_t anchoPantalla = 320, altoPantalla = 240;

// La cabecera "GWC1", el CRC del cuerpo y el tamano declarado.
bool validarCartucho() {
  if (GWC_TAM < TAM_CABECERA + TAM_CABECERA_BLOQUE) return false;
  if (byteEn(0) != 'G' || byteEn(1) != 'W' || byteEn(2) != 'C' || byteEn(3) != '1') return false;
  const char *hex = "0123456789ABCDEF";
  uint16_t crc = crcCuerpo();
  for (uint8_t i = 0; i < 4; i++) {          // los 4 digitos de "#HHHH#"
    if ((char)byteEn(5 + i) != hex[(crc >> (12 - 4 * i)) & 0xF]) return false;
  }
  return u32En(10) == GWC_TAM;
}

// Recorre los bloques y rellena las tablas (el Bloque 5, si existiera, se ignora).
bool parsearCartucho() {
  uint8_t r = 255, g = 255, b = 255;
  unsigned int dirSprites = 0, dirSegmentos = 0;
  unsigned int posicion = TAM_CABECERA;
  while (posicion + TAM_CABECERA_BLOQUE <= GWC_TAM) {
    uint8_t tipo = byteEn(posicion);
    uint32_t tam = u32En(posicion + 1);
    unsigned int contenido = posicion + TAM_CABECERA_BLOQUE;
    if (contenido + tam > GWC_TAM) return false;
    if (tipo == 0) {                         // Datos Generales
      anchoPantalla = u16En(contenido + 1);
      altoPantalla = u16En(contenido + 3);
      nSprites = byteEn(contenido + 5);
      nSegmentos = byteEn(contenido + 6);
      r = byteEn(contenido + 8); g = byteEn(contenido + 9); b = byteEn(contenido + 10);
      dirSprites = u32En(contenido + 20);    // direcciones absolutas (Bloque 0)
      dirSegmentos = u32En(contenido + 24);
    }
    posicion = contenido + tam;
  }
  colorFondo = tft.color565(r, g, b);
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
  }
  return true;
}

// ---------- Motor grafico de fondo liso (F6-I02) ----------
void pantallaTira(int16_t x, int16_t y, int16_t longitud, uint16_t color) {
  tft.fillRect(x, y, longitud, 1, color);
}

void pintarFondo() { tft.fillScreen(colorFondo); }

// Pinta (o borra) un segmento: recorre la mascara de su sprite por filas y
// pinta cada tira de unos consecutivos con UNA sola orden (F6-I02).
void pintarSegmento(uint8_t i, uint16_t color) {
  if (i >= nSegmentos) return;
  uint8_t s = segmentos[i].sprite;
  if (s >= nSprites) return;
  unsigned int registro = sprites[s].registro;
  uint16_t ancho = u16En(registro), alto = u16En(registro + 2);
  unsigned int datos = registro + 4;
  uint16_t filaBytes = (ancho + 7) / 8;
  int16_t x0 = segmentos[i].x, y0 = segmentos[i].y;
  for (uint16_t fy = 0; fy < alto; fy++) {
    int16_t run = -1;
    for (uint16_t fx = 0; fx <= ancho; fx++) {
      bool uno = false;
      if (fx < ancho) {
        uno = byteEn(datos + (unsigned int)fy * filaBytes + fx / 8) & (0x80 >> (fx & 7));
      }
      if (uno && run < 0) run = fx;
      else if (!uno && run >= 0) {
        pantallaTira(x0 + run, y0 + fy, fx - run, color);
        run = -1;
      }
    }
  }
}

// ---------- Estado y marcas (como el simulador) ----------
bool visible[GWC_SEGMENTOS_N];
bool cambio[GWC_SEGMENTOS_N];

// Paso 4 del montaje (F6-I06): los estados se inicializan explicitamente.
void mgIniciar() {
  for (uint8_t i = 0; i < nSegmentos; i++) {
    visible[i] = false;
    cambio[i] = false;
  }
}

void mgFijarSegmento(uint8_t i, bool v) { visible[i] = v; cambio[i] = true; }

void mgPresentar() {
  for (uint8_t i = 0; i < nSegmentos; i++) {
    if (!cambio[i]) continue;
    pintarSegmento(i, visible[i] ? NEGRO : colorFondo);
    cambio[i] = false;
  }
}

// ---------- Motor de juego minimo (andamiaje de F6-I02) ----------
uint8_t cursor = 0;
uint8_t esperando = 0;

void meIniciar() {
  pintarFondo();
  cursor = 0;
  esperando = 0;
  if (SECUENCIA_N == 0) {
    Serial.println(F("Sin Secuencia en el cartucho: no hay recorrido."));
    return;
  }
  mgFijarSegmento(SECUENCIA[0], true);
  mgPresentar();
}

void meTick() {
  if (SECUENCIA_N < 2) return;
  if (++esperando < TICKS) return;           // TICKS iteraciones por paso
  esperando = 0;
  mgFijarSegmento(SECUENCIA[cursor], false);
  cursor = (cursor + 1) % SECUENCIA_N;       // al llegar al final, vuelve a empezar
  mgFijarSegmento(SECUENCIA[cursor], true);
}

// ---------- Director: bucle, medidas y pausa (F6-I02) ----------
unsigned long minimo = 0, acumulado = 0, maximo = 0;
unsigned long iteraciones = 0;
unsigned long ramMinima = ~0L;               // minimo historico de RAM (F6-I06)

unsigned long freeRam() {
  extern int __heap_start, *__brkval;
  int v;
  return (unsigned long)&v - (__brkval ? (unsigned long)__brkval : (unsigned long)&__heap_start);
}

void setup() {
  Serial.begin(115200);
  uint16_t id = (ID_PANTALLA != 0) ? ID_PANTALLA : tft.readID();   // config.h
  if (id == 0xD3D3 || id == 0xD3D0) id = 0x9486;  // solo escritura: ID fijo
  tft.begin(id);
  tft.setRotation(ROTACION);                 // config.h: apaisada (320x240) o vertical
  if (!validarCartucho()) {
    Serial.println(F("GWC no valido: revisa include/gwc.h"));
    while (1) {}
  }
  if (!parsearCartucho()) {
    Serial.println(F("GWC no se interpreta"));
    while (1) {}
  }
  Serial.print(F("Cartucho: "));
  Serial.print(nSprites);
  Serial.print(F(" sprites, "));
  Serial.print(nSegmentos);
  Serial.print(F(" segmentos, pantalla "));
  Serial.print(anchoPantalla);
  Serial.print(F("x"));
  Serial.println(altoPantalla);
  mgIniciar();                               // F6-I06: estados a falso
  Serial.print(F("RAM libre tras montar las tablas: "));
  Serial.println(freeRam());
  minimo = ~0L;
  meIniciar();
}

void loop() {
  unsigned long t0 = micros();
  meTick();
  mgPresentar();
  unsigned long t = micros() - t0;
  if (t < minimo) minimo = t;
  acumulado += t;
  if (t > maximo) maximo = t;
  {
    unsigned long ram = freeRam();
    if (ram < ramMinima) ramMinima = ram;    // el minimo historico no se reinicia
  }
  iteraciones++;
  if (iteraciones % 20 == 0) {               // resumen cada 20 iteraciones (F6-I02)
    Serial.print(F("iter "));
    Serial.print(iteraciones);
    Serial.print(F("  us min/med/max: "));
    Serial.print(minimo);
    Serial.print(F("/"));
    Serial.print(acumulado / 20);
    Serial.print(F("/"));
    Serial.print(maximo);
    Serial.print(F("  RAM libre: "));
    Serial.print(freeRam());
    Serial.print(F(" (min historico: "));
    Serial.print(ramMinima);
    Serial.println(F(")"));
    acumulado = 0;
    minimo = ~0L;
    maximo = 0;
  }
  delay(PAUSA_MS);
}
