// grafico.h (F6-I08): el motor grafico; una implementacion por placa
// (comun/mega con fondo liso, comun/esp con fondo y compositor, F6-I91),
// elegida por el entorno de platformio.ini. Solo declara.
//
// El motor de estados llama siempre igual: marca los cambios con
// grafSegmento y termina la iteracion con grafPresentar (F6-I08).

#ifndef GRAFICO_H
#define GRAFICO_H

#include <Arduino.h>

void grafIniciar();   // dibuja la escena inicial: el color liso (Mega)
                      // o la imagen (ESP32)
void grafSegmento(uint8_t numero, bool encendido);
                      // enciende o apaga UN segmento
void grafPresentar(); // vuelca lo pendiente a la pantalla
                      // (en el Mega no hace nada, F6-I08)

#endif
