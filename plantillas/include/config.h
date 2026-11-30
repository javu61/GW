// Configuracion de la prueba del Mega (F6-I02), generada por el Designer (F6-I03).
// Cartucho: Parachute (identificador Parachute).

// ---------- La Secuencia del cartucho (F6-I02: constante) ----------
// Indices de SEGMENTO del GWC, en el orden de la Secuencia.
const uint8_t SECUENCIA[] = { 19, 20, 26, 25, 21 };
const uint8_t SECUENCIA_N = 5;
const uint8_t TICKS = 7;            // iteraciones por paso de la Secuencia
const uint16_t PAUSA_MS = 500;    // pausa entre iteraciones (F6-I02)

// ---------- La pantalla del Mega (F6-I04) ----------
// El shield de la prueba devuelve 0x1601, que la biblioteca no soporta, y se usa
// 0x1602, el de su familia con init (probado en el sketch pantalla_id). Con otro
// shield, pon aqui su ID (0 = usar el que devuelva readID()).
const uint16_t ID_PANTALLA = 0x1602;
const uint8_t ROTACION = 1;        // apaisada (1/3) o vertical (0/2)

// ---------- El tamano de las tablas (F6-I06) ----------
// Ajustado a lo que declara el Bloque 0 de este GWC. Si cambia el cartucho,
// regenera y ajusta estos dos numeros: el andamiaje fijo de 255 gastaria unos
// 3,5 KB de RAM; ajustado al cartucho, menos de 1 KB.
#define GWC_SPRITES_N 52
#define GWC_SEGMENTOS_N 54
