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

#endif
