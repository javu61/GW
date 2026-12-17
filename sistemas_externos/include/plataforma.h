// plataforma.h (F6-I08): lo que el codigo comun pide del entorno.
// Solo declara: la implementacion vive en comun/mega o comun/esp, y la
// elige el entorno de platformio.ini (las bibliotecas de ../comun).
// El objeto de la pantalla no sale de la capa de plataforma (F6-I08):
// lo que el comun quiere dibujar lo pide al motor grafico (grafico.h).
// SE USA EN: todo el nucleo, carga_sd, comprobacion y los main; las
// implementaciones son mega/ y esp/.

#ifndef PLATAFORMA_H
#define PLATAFORMA_H

#include <Arduino.h>

// El tamano del texto de las pantallas del nucleo (F6-I15): la fuente base
// de Adafruit_GFX solo admite multiplicadores enteros; 2 = el doble (12x16
// por caracter). En la pantalla de 2.5" el 1 se queda corto.
#ifndef PANTALLA_TAM_TEXTO
#define PANTALLA_TAM_TEXTO 2
#endif

/** Inicia la pantalla: cada placa la suya (ID, SPI, pines). */
void     pantallaIniciar();

/** Ancho de la pantalla en pixeles. */
uint16_t pantallaAncho();

/** Alto de la pantalla en pixeles. */
uint16_t pantallaAlto();

/**
 * Convierte un color RGB a RGB565.
 * @param r Rojo (0-255).
 * @param g Verde (0-255).
 * @param b Azul (0-255).
 * @return El color en RGB565.
 */
uint16_t pantallaColor(uint8_t r, uint8_t g, uint8_t b);

/**
 * Texto de las pantallas del nucleo (F6-I14, I15), a la escala
 * PANTALLA_TAM_TEXTO. La fuente propia del selector (F7-I01) sustituira a la base.
 * @param x Columna.
 * @param y Fila.
 * @param t Texto terminado en cero.
 * @param color Color RGB565.
 */
void     pantallaTexto(int16_t x, int16_t y, const char *t, uint16_t color);

/**
 * Un rectangulo liso: el resalte de la lista del selector y los fondos (F9-I09).
 * @param x Columna.
 * @param y Fila.
 * @param ancho Ancho.
 * @param alto Alto.
 * @param color Color RGB565.
 */
void     pantallaRect(int16_t x, int16_t y, int16_t ancho, int16_t alto,
                      uint16_t color);

/**
 * RGB565 crudo a la pantalla, en bloque: la miniatura del GWP pintada en
 * streaming (setAddrWindow + pushColors/writePixels, F9-I09).
 * @param x Columna.
 * @param y Fila.
 * @param ancho Ancho del bloque.
 * @param alto Alto del bloque.
 * @param colores Los pixeles RGB565.
 */
void     pantallaPixeles(int16_t x, int16_t y, int16_t ancho, int16_t alto,
                         const uint16_t *colores);

/** La medida de RAM libre, de cada placa (F6-I09). */
uint32_t ramLibre();

/**
 * Los botones del aparato (F6-I10): un bit por numero fisico del GWS
 * (bit n = boton n); los pines vienen del gws.h.
 * @return El mapa de botones pulsados.
 */
uint16_t botonesLeer();

/** Mapa de bits: bit n = boton n definido en el gws.h. */
uint16_t botonesDefinidos();

/**
 * El pin de un boton.
 * @param n Numero fisico del boton.
 * @return El pin (0 = sin definir).
 */
uint8_t  botonPuerto(uint8_t n);

/**
 * El nombre corto de un boton (del GWS).
 * @param n Numero fisico del boton.
 */
const char *botonTexto(uint8_t n);

#endif
