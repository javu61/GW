// carga.h (F6-I08): como llegan los datos del cartucho al codigo comun.
// SE USA EN: lo incluyen el nucleo y los main; las implementaciones son
// carga_h (el cartucho en flash), carga_sd (la tarjeta SD) y carga_esp
// (SD y partición en el ESP32).
// Una implementacion por fuente: carga_h (el .h en flash), carga_sd (la SD
// del shield) y carga_esp (SD y particion en el ESP32).
// Solo declara. El fichero gwc.h lo incluye UNICAMENTE el modulo de carga
// (F6-I08): asi el cartucho va una sola vez a la flash.

#ifndef CARGA_H
#define CARGA_H

#include <Arduino.h>

/** Tamano total del GWC en bytes. */
uint32_t cargaTamano();

/**
 * Un byte del cartucho.
 * @param posicion Posicion desde el principio del GWC.
 * @return El byte leido.
 */
uint8_t  cargaByte(uint32_t posicion);

/**
 * Aviso del nucleo al modulo de carga (F6-I25): el bloque [dir, dir+tam) va
 * a leerse MUCHO durante el juego (las mascaras de los sprites del Bloque 2).
 * La carga desde flash (carga_h) no tiene que hacer nada; la carga desde la
 * SD (carga_sd) lo copia a RAM para que el juego no dependa del bus de la
 * tarjeta. El nucleo solo avisa: donde van los bytes lo decide cada carga.
 * @param dir Posicion del bloque en el GWC.
 * @param tam Tamano del bloque en bytes.
 */
void cargaPrecachear(uint32_t dir, uint32_t tam);

/**
 * La via del cartucho (F6-I26): "h" (de la flash, el gwc.h), "sd" (de la
 * tarjeta) o "f" (de la partición del ESP32). La declara cada modulo de carga: version.h no la lleva, asi
 * nunca puede estar desactualizada.
 * @return "h", "sd" o "f".
 */
const char* cargaVia();

// ---------- El selector en la SD (F9-I09, solo carga_sd) ----------
// La lista NO valida: recorre la raiz y por cada .gwc lee SOLO el
// principio (cabecera y Bloque 0) para sacar el nombre del juego; la
// verificacion completa (cabecera, CRC, resolucion, tamano) ocurre AL
// CARGAR, con validarCartucho/parsearCartucho del nucleo.
//
// ficheros: nombres 8.3 de la tarjeta (12 + cero); juegos: los nombres
// del Bloque 0 (12 + cero). Devuelve cuantas entradas validas hay (0 =
// sin tarjeta o sin cartuchos reconocibles).
/**
 * Lista los cartuchos de la tarjeta. NO valida: por cada .gwc lee SOLO el
 * principio (cabecera y Bloque 0) para sacar el nombre del juego.
 * @param ficheros Nombres 8.3 de la tarjeta (12 + cero).
 * @param juegos Nombres del Bloque 0 (12 + cero).
 * @param max Maximo de entradas.
 * @return Cuantas entradas validas hay (0 = sin tarjeta o sin cartuchos reconocibles).
 */
uint8_t cargaSdListar(char ficheros[][14], char juegos[][13], uint8_t max);

/**
 * Elige el fichero a cargar: cierra el anterior, invalida cache y sector
 * y abre el nuevo. El nucleo sigue leyendo por cargaByte sin saber nada.
 * @param fichero Nombre del fichero en la tarjeta.
 * @return true si se pudo abrir.
 */
bool cargaSdAbrir(const char* fichero);

/**
 * Abre la miniatura del GWP companero (F9-I04) para pintarla en streaming
 * sin retenerla en RAM: busca el .gwp del mismo nombre base (segundo
 * intento con el nombre del juego, por si la tarjeta corto el fichero a
 * 8.3), valida solo su formato (GWP+1, bloque 0 de 30720 bytes; SIN CRC) y
 * situa la lectura en el primer pixel.
 * @param fichero Nombre del GWC en la tarjeta.
 * @param juego Nombre del juego del Bloque 0.
 * @return true si hay una miniatura valida.
 */
bool cargaSdMiniaturaAbrir(const char* fichero, const char* juego);

/**
 * Lee la siguiente tanda de pixeles de la miniatura, DIRECTO sobre el
 * destino (sin buffer propio; tandas de 40 px en el banco del Mega).
 * @param destino Donde dejar los pixeles RGB565.
 * @param max Maximo de pixeles a leer.
 * @return Los pixeles leidos; 0 al acabarse.
 */
uint16_t cargaSdMiniaturaFila(uint16_t* destino, uint16_t max);

/** Suelta el fichero de la miniatura. */
void     cargaSdMiniaturaCerrar();

#endif
