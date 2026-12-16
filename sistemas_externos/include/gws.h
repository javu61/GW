// gws.h (F6-I10): el setup del aparato, generado desde el GWS.
// Mientras el JS del Designer esta aparcado, este fichero va escrito a
// mano con el formato que emitira el boton Generar (PENDIENTE en el JS:
// la ficha del GWS recojera los pines por aparato y el Generador emitira
// este fichero con el juego).
// SE USA EN: las capas de plataforma (plataforma_mega.cpp y
// plataforma_esp.cpp): pines de pantalla y botones.
//
// Lo incluyen UNICAMENTE los ficheros de plataforma (simetria con gwc.h,
// que solo incluye el modulo de carga, F6-I08): el cableado es de la
// placa, no del juego, y el nucleo comun no sabe que este fichero existe.
// Variables por su nombre: el GWS es el setup del aparato, no un cartucho
// compacto, y no necesita el formato de bytes del gwc.h.
//
// Un solo GWS para todos los aparatos posibles: lo propio de cada uno va
// por su lado, con su apellido; cada fichero de plataforma referencia los
// suyos y no hace falta ningun #if. Si un aparato no aparece aqui, sus
// ficheros de plataforma aportan el respaldo (#ifndef), como los tamanos
// de las tablas en config.h.
//
// GWS: Parachute (aparato de destino: Mega).

#ifndef GWS_H
#define GWS_H

// ---------- El aparato de destino (F6-I10) ----------
#define APARATO_MEGA       1
#define APARATO_ESP32      2
#define APARATO_DESTINO    APARATO_MEGA    // este GWS sirve al Mega

// ---------- Lo propio del Mega (PROVISIONAL: pines de banco) ----------
// Botones: numero fisico del GWS -> pin de la placa. A fijar con el
// cableado real del panel de botones.
#define BOTON_0_MEGA       22    // IZQ (cursor-izquierda)
#define BOTON_4_MEGA       23    // DER (cursor-derecha)
#define BOTON_6_MEGA       24    // Start (tecla 1)
#define BOTON_7_MEGA       25    // tecla 2
#define BOTON_8_MEGA       26    // tecla 3
#define PANTALLA_ID_MEGA   0x1602  // el shield (0 = readID(); F6-I05)
#define ROTACION_MEGA      1       // apaisada (F6-I04)

// ---------- Los nombres de los botones (del GWS, iguales en todos) ----------
// Los usa la pantalla de comprobacion (F6-I14). Son del GWS, no de la
// placa: por eso no llevan apellido de aparato.
#define BOTON_0_NOMBRE     "izquierda"
#define BOTON_4_NOMBRE     "derecha"
#define BOTON_6_NOMBRE     "Start"
#define BOTON_7_NOMBRE     "Stop"    // F9-I03: nombres nuevos del trio (antes T2/T3)
#define BOTON_8_NOMBRE     "Select"  // F9-I03

// ---------- Lo propio del ESP32 (PROVISIONAL) ----------
// Pantalla ILI9341 SPI 2.8" (A04): SCL->GPIO18, SDA->GPIO23, MISO->GPIO19.
#define BOTON_0_ESP32      32    // IZQ
#define BOTON_4_ESP32      33    // DER
#define BOTON_6_ESP32      25    // Start
#define BOTON_7_ESP32      26
#define BOTON_8_ESP32      27
#define PANTALLA_CS_ESP32  5     // CS->GPIO5
#define PANTALLA_DC_ESP32  2     // DC->GPIO2
#define PANTALLA_RES_ESP32 4     // RES->GPIO4
#define ROTACION_ESP32     1

#endif  // GWS_H
