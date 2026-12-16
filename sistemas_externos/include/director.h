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

void     dirIniciar(uint8_t tipo, int8_t ajustePct);
                                      // partida nueva (tipo 0,1,2: Game A/B/R,
                                      // de momento los tres igual): pausa del
                                      // cartucho con el ajuste de usuario encima
                                      // (F6-I14), semilla, contadores, cola limpia;
                                      // SIN tocar la pantalla (F6-I15): el CLS lo
                                      // hace jugar() antes de meIniciar
void     dirTick();                   // el tick si toca (millis): motores y
                                      // aceleracion; no bloquea nunca
void     dirPulsar(uint16_t mapa);    // el mapa de botonesLeer (bit n = boton n):
                                      // bordes de bajada y encola (FIFO, tapa 8)
bool     dirHayPulsacion();           // las consume el motor de estados (paso 1)
uint8_t  dirDesencolar();             // el numero fisico mas antiguo
uint8_t  dirPendientes();             // diagnostico: pulsaciones sin consumir
uint16_t dirAleatorio(uint16_t max);  // el PRNG (F3-I4): bits altos, max <= 256
uint16_t dirRutaLanzada();            // el motor de rutas lo llama al encender
                                      // una ruta (F4-I2): sube el maximo
uint16_t dirMaxRutas();               // el maximo de simultaneas vigente
uint16_t dirPausaBase();              // la pausa que declara el cartucho, SIN
                                      // el ajuste de usuario (F6-I14): la
                                      // pantalla de comprobacion la escala
uint16_t dirPausaVigente();           // diagnostico de la prueba (F4-I2)

#endif  // DIRECTOR_H
