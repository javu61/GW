// comprobacion.h (F6-I14): la pantalla previa al juego.
// Solo declara; la implementacion vive en nucleo/comprobacion.cpp.
// Comprueba el aparato contra el cartucho (CRC, resolucion, botones),
// prueba los botones uno a uno y deja ajustar la velocidad antes de
// lanzar la partida. Sin #if: pide el texto a la capa de plataforma
// (plataforma.h), la entrada al director (la misma cola que el juego)
// y los datos al cartucho (tablas.h).

#ifndef COMPROBACION_H
#define COMPROBACION_H

#include <Arduino.h>

void    compIniciar();    // calcula las comprobaciones contra el cartucho
void    compTick();       // un paso de la pantalla (entrada y dibujo)
bool    compListo();      // true cuando Start lanza el juego
int8_t  compAjuste();     // el ajuste de velocidad elegido (-50..+50)

#endif  // COMPROBACION_H
