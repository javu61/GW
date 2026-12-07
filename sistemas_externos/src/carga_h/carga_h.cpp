// El modulo de carga desde la flash (F6-I08): el .h que genera el Designer.
// Este es el UNICO fichero de todo el sistema que incluye gwc.h (F6-I08):
// asi el cartucho va una sola vez a la flash y las cabeceras comunes no lo
// necesitan. En el ESP32 PROGMEM y pgm_read_byte son no-op y funciona igual.

#include <Arduino.h>
#include <avr/pgmspace.h>
#include <gwc.h>
#include <carga.h>

uint32_t cargaTamano() { return GWC_TAM; }

uint8_t cargaByte(uint32_t posicion) { return pgm_read_byte(&GWC[posicion]); }
