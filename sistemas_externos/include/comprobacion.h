// comprobacion.h (F6-I15): las pantallas de texto, divididas segun de
// quien dependa lo que comprueban. La prueba de botones es del aparato:
// se hace una vez, al arrancar, y es informativa. La pantalla de arranque
// es del cartucho: por partida, con las comprobaciones, el ajuste y el
// Start. Solo declara; la implementacion vive en nucleo/comprobacion.cpp.
// SE USA EN: los main de juego, pruebas, traza y selector.

#ifndef COMPROBACION_H
#define COMPROBACION_H

#include <Arduino.h>

enum Arranque { JUGAR, SALIR };
                              // lo que devuelve pantallaArranque (hoy siempre
                              // JUGAR: su SALIR llegara con el selector real,
                              // F7-I01); pantallaFin usa el mismo par: A (6)
                              // repite la partida y R (8) es SALIR (F6-I16)

void     pruebaBotones();     // la prueba del aparato, al arrancar: los
                              // botones del gws.h en cualquier orden, y
                              // Start (6) dos veces se sale sin acabar
Arranque pantallaArranque();  // nombre y CRC, resolucion, botones y ajuste
                              // de velocidad; Start (6) devuelve JUGAR; con
                              // un error de comprobacion, Start no hace nada
int8_t   ajusteVigente();     // el ajuste elegido, que se conserva entre
                              // partidas mientras el aparato este encendido

#endif  // COMPROBACION_H
