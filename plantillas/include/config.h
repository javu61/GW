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

// ---------- El nombre del cartucho (F6-I16) ----------
// Ya no vive aqui: viaja en el GWC, 13 bytes al inicio del Bloque 0, y el
// nucleo lo deja en nombreCartucho (tablas.h). La pantalla de comprobacion
// lo muestra tras el CRC (F6-I14).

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
