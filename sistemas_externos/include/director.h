// director.h (F6-I10): el director, la traduccion de juegoDirector.js
// (F3-I4/F4-I2/F5-I10). El reloj de la partida (el tick sin bloquear el
// loop, F6-I10), la cola de pulsaciones (F3-I2) y el azar (F3-I4).
// Solo declara; la implementacion vive en nucleo/director.cpp.
// SE USA EN: nucleo (estados) y los main de juego, pruebas, traza y
// selector.
//
// El GWC manda (F6-I10): la pausa, la aceleracion y las rutas vienen del
// Bloque 1 del cartucho (configCartucho, en tablas.h); las constantes del
// director son solo el respaldo para cuando el cartucho calla.

#ifndef DIRECTOR_H
#define DIRECTOR_H

#include <Arduino.h>

/**
 * Partida nueva: pausa del cartucho con el ajuste de usuario encima
 * (F6-I14), semilla, contadores y cola limpia. NO toca la pantalla
 * (F6-I15): el CLS lo hace jugar() antes de meIniciar.
 * @param tipo Tipo de partida (0, 1 o 2: Game A/B/R; de momento los tres iguales).
 * @param ajustePct Ajuste de velocidad del usuario, en tanto por ciento.
 */
void     dirIniciar(uint8_t tipo, int8_t ajustePct);

/** El tick si toca (por millis): motores y aceleracion. No bloquea nunca. */
void     dirTick();

/**
 * Recibe el mapa de botonesLeer (bit n = boton n): detecta los bordes de
 * bajada y los encola (FIFO, tapa de 8).
 * @param mapa Estado de los botones.
 */
void     dirPulsar(uint16_t mapa);

/** Indica si hay pulsaciones sin consumir (las consume el motor de estados). */
bool     dirHayPulsacion();

/** El numero fisico del boton mas antiguo de la cola. */
uint8_t  dirDesencolar();

/** Diagnostico: pulsaciones sin consumir. */
uint8_t  dirPendientes();

/**
 * El PRNG (F3-I4): bits altos del generador de 16 bits; vale para max <= 256.
 * @param max Limite superior exclusivo.
 * @return Un valor en [0, max).
 */
uint16_t dirAleatorio(uint16_t max);

/** El motor de rutas lo llama al encender una ruta (F4-I2): sube el maximo. */
uint16_t dirRutaLanzada();

/** El maximo de rutas simultaneas vigente. */
uint16_t dirMaxRutas();

/**
 * La pausa que declara el cartucho, SIN el ajuste de usuario (F6-I14): la
 * pantalla de comprobacion la escala.
 */
uint16_t dirPausaBase();

/** Diagnostico de la prueba (F4-I2): la pausa vigente. */
uint16_t dirPausaVigente();

#endif  // DIRECTOR_H
