// Configuracion de la prueba del Mega (F6-I02), generada por el Designer (F6-I03).
// Cartucho: Parachute (identificador Parachute).

// ---------- La Secuencia de la prueba (F6-I07) ----------
// La Secuencia del GWI del Parachute es la escena del fondo (la parte de la
// secuencia de muerte: aletas y tiburon); el descenso del paracaidista se
// define aqui con los indices de SEGMENTO del GWC, de la posicion mas alta
// a la mas baja.
const uint8_t SECUENCIA[] = { 10, 11, 30, 31, 35, 32, 33 };
const uint8_t SECUENCIA_N = 7;
const uint8_t TICKS = 7;            // iteraciones por paso de la Secuencia
const uint16_t PAUSA_MS = 100;      // pausa entre iteraciones (F6-I02)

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
