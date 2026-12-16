// plataforma.h (F6-I08): lo que el codigo comun pide del entorno.
// Solo declara: la implementacion vive en comun/mega o comun/esp, y la
// elige el entorno de platformio.ini (las bibliotecas de ../comun).
// El objeto de la pantalla no sale de la capa de plataforma (F6-I08):
// lo que el comun quiere dibujar lo pide al motor grafico (grafico.h).
// SE USA EN: todo el nucleo, carga_sd, comprobacion y los main; las
// implementaciones son mega/ y esp/.

#ifndef PLATAFORMA_H
#define PLATAFORMA_H

#include <Arduino.h>

// El tamano del texto de las pantallas del nucleo (F6-I15): la fuente base
// de Adafruit_GFX solo admite multiplicadores enteros; 2 = el doble (12x16
// por caracter). En la pantalla de 2.5" el 1 se queda corto.
#ifndef PANTALLA_TAM_TEXTO
#define PANTALLA_TAM_TEXTO 2
#endif

void     pantallaIniciar();   // cada placa la suya (ID, SPI, pines)
uint16_t pantallaAncho();
uint16_t pantallaAlto();
uint16_t pantallaColor(uint8_t r, uint8_t g, uint8_t b);  // a RGB565
void     pantallaTexto(int16_t x, int16_t y, const char *t, uint16_t color);
                                  // texto de las pantallas del nucleo (F6-I14,
                                  // I15), a la escala PANTALLA_TAM_TEXTO; la
                                  // fuente propia del selector de F7-I01
                                  // sustituira a la base
void     pantallaRect(int16_t x, int16_t y, int16_t ancho, int16_t alto,
                      uint16_t color);
                                  // un rectangulo liso: el resalte de la lista
                                  // del selector y los fondos (F9-I09)
void     pantallaPixeles(int16_t x, int16_t y, int16_t ancho, int16_t alto,
                         const uint16_t *colores);
                                  // RGB565 crudo a la pantalla, en bloque: el
                                  // miniatura del GWP pintado en streaming
                                  // (setAddrWindow + pushColors/writePixels,
                                  // F9-I09)
uint32_t ramLibre();          // la medida de RAM libre, de cada placa (F6-I09)
uint16_t botonesLeer();       // los botones del aparato (F6-I10): un bit por
                              // numero fisico del GWS (bit n = boton n);
                              // los pines vienen del gws.h
uint16_t botonesDefinidos();  // mapa de bits: bit n = boton n en el gws.h
uint8_t  botonPuerto(uint8_t n);    // el pin del boton n (0 = sin definir)
const char *botonTexto(uint8_t n);  // el nombre corto del boton (del GWS)

#endif
