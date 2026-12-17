// El modulo de carga desde la flash (F6-I08): el .h que genera el Designer.
// SE USA EN: los entornos con cartucho en flash (pruebas y juego en las
// dos placas, y las dos trazas).
// Este es el UNICO fichero de todo el sistema que incluye gwc.h (F6-I08):
// asi el cartucho va una sola vez a la flash y las cabeceras comunes no lo
// necesitan. En el ESP32 PROGMEM es memoria mapeada: pgm_read_byte y sus
// hermanas son lecturas normales y funcionan igual, PERO los punteros son de
// 32 bits (en el Mega, de 16): la tabla se lee con pgm_read_ptr, que en cada
// placa devuelve el puntero de su tamano sin ningun #if (F8-I04).
// El gwc.h va TROCEADO (F6-I23): el compilador AVR rechaza un objeto PROGMEM
// grande (error "variable GWC is too large"), asi que los bytes van en los
// arrays GWC_0..GWC_N-1 de GWC_TROZO bytes (16384, potencia de 2) y la tabla
// GWC_TROZO_DIR reune sus direcciones. cargaByte() compone la memoria
// continua: la division entre GWC_TROZO elige el trozo (un desplazamiento,
// por ser potencia de 2) y el resto da la posicion dentro del trozo; el
// puntero se lee con pgm_read_ptr porque la tabla vive en PROGMEM (16 bits
// por puntero en el Mega, 32 en el ESP32: pgm_read_word corto el ESP32, F8-I04). El
// esquema de trozos existe SIEMPRE, aunque el cartucho ocupe uno solo.

#include <Arduino.h>
#if defined(__AVR__)                 // en el ESP32 la cabecera es <pgmspace.h>
#include <avr/pgmspace.h>
#else
#include <pgmspace.h>
#endif
#include <gwc.h>
#include <carga.h>

uint32_t cargaTamano() { return GWC_TAM; }

const char* cargaVia() { return "h"; }   // la version, por el serie (F6-I26)

uint8_t cargaByte(uint32_t posicion) {
  const uint8_t* trozo =
    (const uint8_t*)pgm_read_ptr(&GWC_TROZO_DIR[posicion / GWC_TROZO]);
  return pgm_read_byte(trozo + (posicion % GWC_TROZO));
}

/**
 * El aviso del nucleo (F6-I25) aqui no hace nada: el cartucho ya vive en la
 * flash del propio Mega y leerlo de nuevo cuesta lo mismo que leer la cache.
 */
void cargaPrecachear(uint32_t dir, uint32_t tam) {
  (void)dir; (void)tam;
}
