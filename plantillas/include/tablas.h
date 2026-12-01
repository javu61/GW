// tablas.h (F6-I09): las tablas montadas por la lectura del GWC (F6-I06),
// las funciones del nucleo que las montan y el estado minimo de la prueba.
// Definidas una sola vez en comun/nucleo/src/cartucho.cpp; el motor grafico
// de cada placa las lee para pintar (F6-I08). Solo declara.

#ifndef TABLAS_H
#define TABLAS_H

#include <Arduino.h>
#include <config.h>

struct Sprite   { uint16_t ancho, alto; unsigned int registro; };
struct Segmento { uint8_t tipo; uint16_t x, y; uint8_t sprite; };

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

uint8_t  byteEn(uint32_t i);    // los helpers de lectura del GWC, definidos
uint16_t u16En(uint32_t i);     // en el nucleo y apoyados en carga.h
uint32_t u32En(uint32_t i);

bool validarCartucho();
bool parsearCartucho();

void mgIniciar();                               // estados a falso (F6-I06)
void mgFijarSegmento(uint8_t i, bool v);        // como el simulador
void mgPresentar();                             // llama a grafSegmento
                                                // por cada cambio (F6-I09)

void meIniciar();                               // motor de estados minimo
void meTick();                                  // (F6-I02, andamiaje)

#endif
