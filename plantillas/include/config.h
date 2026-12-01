// Configuracion de la prueba del Mega (F6-I02), generada por el Designer (F6-I03).
// Cartucho: Parachute (identificador Parachute).
// Guard de inclusion: varias unidades lo incluyen via tablas.h (F6-I09).
#ifndef CONFIG_H
#define CONFIG_H

// ---------- El banco de medidas (F6-I02, F6-I07) ----------
// El andamiaje de la Secuencia ya no vive aqui: con el motor de estados real
// (F6-I11) el recorrido viene del Bloque 3 del cartucho, por enlaces; las
// constantes del programa solo serian respaldo, y el GWC manda. Queda la
// pausa del banco, que no es del juego: la del cartucho la lee el director
// del Bloque 1 (F6-I10).
const uint16_t PAUSA_MS = 100;      // pausa entre iteraciones del banco (F6-I02)

// ---------- El nombre del cartucho (F6-I14) ----------
// Lo muestra la pantalla de comprobacion, tras el CRC (F6-I14). El GWC no
// trae campo para el nombre (se olvidó incluirlo al fijar el formato, A02): de
// momento va fijo aqui, como los tamanos de las tablas. PENDIENTE incluir
// el nombre del juego en el formato del GWC y que el boton Generar lo
// emita con el identificador del GWI (F6-I03).
const char CARTUCHO_NOMBRE[] = "Parachute";

// ---------- La pantalla (F6-I04, F6-I08) ----------
// La ROTACION y el ID del shield ya no viven aqui: son de la maquina y
// viajan en el gws.h, el setup del aparato (F6-I10).

// ---------- El tamano de las tablas (F6-I06) ----------
// Ajustado a lo que declara el Bloque 0 de este GWC. Si cambia el cartucho,
// regenera y ajusta estos dos numeros: el andamiaje fijo de 255 gastaria unos
// 3,5 KB de RAM; ajustado al cartucho, menos de 1 KB.
#define GWC_SPRITES_N 52
#define GWC_SEGMENTOS_N 54

#endif  // CONFIG_H
