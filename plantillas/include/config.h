// Configuracion de la prueba del Mega (F6-I02), generada por el Designer (F6-I03).
// Cartucho: Parachute (identificador Parachute).
// Guard de inclusion: varias unidades lo incluyen via tablas.h (F6-I09).
#ifndef CONFIG_H
#define CONFIG_H

// ---------- La Secuencia de la prueba (F6-I07) ----------
// La Secuencia del GWI del Parachute es la escena del fondo (la parte de la
// secuencia de muerte: aletas y tiburon); el descenso del paracaidista se
// define aqui con los indices de SEGMENTO del GWC, de la posicion mas alta
// a la mas baja.
const uint8_t SECUENCIA[] = { 10, 11, 30, 31, 35, 32, 33 };
const uint8_t SECUENCIA_N = 7;
const uint8_t TICKS = 7;            // iteraciones por paso de la Secuencia
const uint16_t PAUSA_MS = 100;      // pausa entre iteraciones (F6-I02)

// ---------- La pantalla (F6-I04, F6-I08) ----------
// La ROTACION es de las dos placas (apaisada (1/3) o vertical (0/2)). El ID
// del shield del Mega (0x1602) ya no vive aqui: se muda a la capa de
// plataforma del Mega (comun/mega, F6-I08), que es cosa del shield, no del juego.
const uint8_t ROTACION = 1;

// ---------- El tamano de las tablas (F6-I06) ----------
// Ajustado a lo que declara el Bloque 0 de este GWC. Si cambia el cartucho,
// regenera y ajusta estos dos numeros: el andamiaje fijo de 255 gastaria unos
// 3,5 KB de RAM; ajustado al cartucho, menos de 1 KB.
#define GWC_SPRITES_N 52
#define GWC_SEGMENTOS_N 54

#endif  // CONFIG_H
