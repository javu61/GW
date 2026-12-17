// grafico.h (F6-I08): el motor grafico; una implementacion por placa
// (comun/mega con fondo liso, comun/esp con fondo y compositor, F6-I91),
// elegida por el entorno de platformio.ini. Solo declara.
// SE USA EN: nucleo (cartucho, director, comprobacion) y los main; la
// implementacion la trae cada placa (mega/ o esp/).
//
// El motor de estados llama siempre igual: marca los cambios con
// grafSegmento y termina la iteracion con grafPresentar (F6-I08).

#ifndef GRAFICO_H
#define GRAFICO_H

#include <Arduino.h>

/**
 * Dibuja la escena inicial: el fondo liso o la imagen del Bloque 5 (Mega,
 * F6-I22); la imagen y el compositor (ESP32, F6-I91).
 */
void grafIniciar();

/**
 * Enciende o apaga UN segmento.
 * @param numero Indice del segmento.
 * @param encendido true para encenderlo.
 */
void grafSegmento(uint8_t numero, bool encendido);

/** Vuelca lo pendiente a la pantalla (en el Mega no hace nada, F6-I08). */
void grafPresentar();

#endif
