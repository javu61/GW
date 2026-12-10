// carga.h (F6-I08): como llegan los datos del cartucho al codigo comun.
// Una implementacion por fuente: comun/carga_h (el .h en flash, la actual)
// y comun/carga_sd (la SD del shield o la particion de datos, pendiente).
// Solo declara. El fichero gwc.h lo incluye UNICAMENTE el modulo de carga
// (F6-I08): asi el cartucho va una sola vez a la flash.

#ifndef CARGA_H
#define CARGA_H

#include <Arduino.h>

uint32_t cargaTamano();                   // tamano total del GWC
uint8_t  cargaByte(uint32_t posicion);    // un byte del cartucho

// Aviso del nucleo al modulo de carga (F6-I25): el bloque [dir, dir+tam) va
// a leerse MUCHO durante el juego (las mascaras de los sprites del Bloque 2).
// La carga desde flash (carga_h) no tiene que hacer nada; la carga desde la
// SD (carga_sd) lo copia a RAM para que el juego no dependa del bus de la
// tarjeta. El nucleo solo avisa: donde van los bytes lo decide cada carga.
void cargaPrecachear(uint32_t dir, uint32_t tam);

#endif
