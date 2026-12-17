// tablas.h (F6-I09): las tablas montadas por la lectura del GWC (F6-I06),
// las funciones del nucleo que las montan y el estado de la partida.
// Definidas una sola vez en comun/nucleo/src/cartucho.cpp; el motor grafico
// de cada placa las lee para pintar (F6-I08). Solo declara.
// SE USA EN: nucleo (cartucho, director, estados, comprobacion), los
// motores graficos de cada placa y los main.

#ifndef TABLAS_H
#define TABLAS_H

#include <Arduino.h>
#include <config.h>

struct Sprite   { uint16_t ancho, alto; unsigned int registro; };

// El registro de 32 bytes del Bloque 3 (F6-I11 + F6-I12): los enlaces son
// indices del propio bloque, con 255 como nulo. Los veinte van en orden fijo:
// siguiente, salvado, muerte, mostrarJunto, izquierda, derecha, arriba,
// abajo, colision, barra_a..g, digito_1..4. Detras, salvadoContador y
// muerteContador (1..4 o nulo), contadorInterno y valorInicial (para las
// familias de iconos, su orden), y del byte de propiedades las tres marcas:
// primero (bit 0), ascendente (bit 1) y presentarCero (bit 2).
// Veintiun bytes por segmento mas que en I11: unos 1134 sobre los
// 54 del Parachute (F6-I12).
struct Segmento {
  uint8_t tipo;
  uint16_t x, y;
  uint8_t sprite;
  uint8_t siguiente, salvado, muerte, mostrarJunto;       // 255 = nulo
  uint8_t izquierda, derecha, arriba, abajo;              // 255 = nulo
  uint8_t colision;                                       // 255 = no decide
  uint8_t barra[7];                                       // barra_a..barra_g
  uint8_t digito[4];                                      // digito_1..4
  uint8_t salvadoContador, muerteContador;                // 1..4 o 255
  uint8_t contadorInterno;                                // 1..4 (contadores, tipo 6)
  uint8_t valorInicial;                                   // y orden de familia (3/4)
  uint8_t ruta;                                           // el numero de ruta
  bool primero;                                           // bit 0 de propiedades
  bool ascendente;                                        // bit 1: la direccion
  bool presentarCero;                                     // bit 2 (presentaciones)
};

// El tamano de las tablas lo decide el cartucho (F6-I06): config.h declara
// GWC_SPRITES_N y GWC_SEGMENTOS_N ajustados a lo que dice su Bloque 0. Si
// faltan, queda el andamiaje fijo de 255 (unos 3,5 KB); ajustado al
// cartucho, menos de 1 KB.
#ifndef GWC_SPRITES_N
#define GWC_SPRITES_N 255
#endif
#ifndef GWC_SEGMENTOS_N
#define GWC_SEGMENTOS_N 255
#endif

extern Sprite sprites[GWC_SPRITES_N];
extern Segmento segmentos[GWC_SEGMENTOS_N];
extern uint8_t nSprites, nSegmentos;
extern uint16_t anchoPantalla, altoPantalla;
extern uint8_t colorFondoRGB[3];    // el RGB del Bloque 0, sin convertir:
                                    // a RGB565 lo convierte cada placa
                                    // (pantallaColor, F6-I08)
extern bool visible[GWC_SEGMENTOS_N];
extern bool cambio[GWC_SEGMENTOS_N];

// La Secuencia del Bloque 4 (F6-I12): la animacion periodica del cartucho,
// un registro de 6 bytes (ticks + hasta cinco indices, 255 = nulo).
struct SecuenciaCartucho {
  uint8_t ticks;                                          // cadencia (0 = sin ella)
  uint8_t n;                                              // los segmentos validos
  uint8_t segmentos[5];
};
extern SecuenciaCartucho secuenciaCartucho;

// El fondo del Bloque 5 (formato F6-I18/I20, lectura F6-I22): la imagen
// NO se copia a RAM; queda en la flash del cartucho y el motor grafico
// la pinta desde alli (dirDatos, F6-I22). La paleta (solo en los
// formatos 2 y 3) SI se copia: viaja en RGB565 con el byte alto primero
// (F6-I18) y se deja montada en words de 16 bits, listas para la pantalla.
struct FondoCartucho {
  bool presente;          // false si el GWC no lleva Bloque 5
  uint8_t formato;        // 1 = RGB565 crudo, 2 = paleta de 8 bits,
                          // 3 = paleta de 4 bits (F6-I18)
  uint32_t dirDatos;      // direccion absoluta de la imagen en la flash
  uint32_t tamDatos;      // bytes de la imagen, sin paleta ni cabecera
  uint16_t numColores;    // 1..16 (formato 3) o 1..256 (formato 2)
  uint16_t paleta[256];   // RGB565 montado; en formato 1 no se usa
};
extern FondoCartucho fondoCartucho;

// La configuracion del Bloque 1 del GWC (F6-I10): lo que declara el
// cartucho manda. Los campos 0xFFFF del formato (nulos) llegan aqui como
// 0; los respaldos los pone cada consumidor (el director, F6-I10).
struct ConfigCartucho {
  uint16_t pausaSimulador;                    // 0 = no declarada (respaldo 500 ms)
  uint16_t pausaExterna;                      // 0 = no declarada (el ESP, F6-I91)
  uint16_t acelCada, acelResta, acelMinimo;   // 0 = sin aceleracion (F4-I2)
  uint16_t rutasCada;                         // 0 = regla historica (max 1, F4-I2)
  uint8_t  finMecanismo;                      // 255 = sin fin declarado (I11)
  uint16_t finContador;                       // 0 = sin contador de fin
};
extern ConfigCartucho configCartucho;

/**
 * Lee un byte del GWC (helper del nucleo, apoyado en carga.h).
 * @param i Posicion desde el principio del GWC.
 */
uint8_t  byteEn(uint32_t i);

/** Lee un entero de 16 bits (little-endian) del GWC en la posicion i. */
uint16_t u16En(uint32_t i);

/** Lee un entero de 32 bits (little-endian) del GWC en la posicion i. */
uint32_t u32En(uint32_t i);

/**
 * Valida el cartucho: cabecera "GWC1", tamano declarado y CRC del cuerpo.
 * El resultado queda en cartuchoValidado.
 * @return true si es valido.
 */
bool validarCartucho();

/**
 * Recorre los bloques del GWC y rellena las tablas (config, sprites,
 * segmentos, secuencia y fondo).
 * @return false si falta un bloque o no se interpreta.
 */
bool parsearCartucho();

extern bool cartuchoValidado;   // el resultado de validarCartucho (F6-I14):
                                // cabecera, CRC del cuerpo y tamano; la
                                // pantalla de comprobacion lo muestra
extern uint8_t estiloCartucho;  // el estilo del Bloque 0: los botones de
                                // juego que pide el cartucho (F6-I14)
extern char nombreCartucho[13]; // el nombre del juego: 13 bytes al inicio
                                // del Bloque 0 del GWC (F6-I16), 12
                                // caracteres ASCII y el cero final

/** Pone todos los estados de los segmentos a falso (F6-I06). */
void mgIniciar();

/**
 * Fija el estado de un segmento, como el simulador.
 * @param i Indice del segmento.
 * @param v true para encenderlo.
 */
void mgFijarSegmento(uint8_t i, bool v);

/** Llama a grafSegmento por cada cambio pendiente (F6-I09). */
void mgPresentar();

/** Inicia el motor de estados (F6-I11/I12): busca al jugador y lo enciende. */
void meIniciar();

/** Un paso del juego, en el orden del simulador (F5-I15, F6-I12). */
void meTick();

/** Indica si la partida ha terminado (F6-I12): el director detiene el reloj. */
bool meTerminada();

#endif
