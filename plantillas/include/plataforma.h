// plataforma.h (F6-I08): lo que el codigo comun pide del entorno.
// Solo declara: la implementacion vive en comun/mega o comun/esp, y la
// elige el entorno de platformio.ini (las bibliotecas de ../comun).
// El objeto de la pantalla no sale de la capa de plataforma (F6-I08):
// lo que el comun quiere dibujar lo pide al motor grafico (grafico.h).

#ifndef PLATAFORMA_H
#define PLATAFORMA_H

#include <Arduino.h>

void     pantallaIniciar();   // cada placa la suya (ID, SPI, pines)
uint16_t pantallaAncho();
uint16_t pantallaAlto();
uint16_t pantallaColor(uint8_t r, uint8_t g, uint8_t b);  // a RGB565
void     pantallaTexto(int16_t x, int16_t y, const char *t, uint16_t color);
                                  // texto de la pantalla de comprobacion
                                  // (F6-I14); la fuente propia del selector
                                  // de F7-I01 sustituira a la base
uint32_t ramLibre();          // la medida de RAM libre, de cada placa (F6-I09)
uint16_t botonesLeer();       // los botones del aparato (F6-I10): un bit por
                              // numero fisico del GWS (bit n = boton n);
                              // los pines vienen del gws.h
uint16_t botonesDefinidos();  // mapa de bits: bit n = boton n en el gws.h
uint8_t  botonPuerto(uint8_t n);    // el pin del boton n (0 = sin definir)
const char *botonTexto(uint8_t n);  // el nombre corto del boton (del GWS)

#endif
