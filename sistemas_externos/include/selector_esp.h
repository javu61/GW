#ifndef SELECTOR_ESP_H
#define SELECTOR_ESP_H

#include <Arduino.h>

bool cargaEspInicializar();
bool cargaEspSDDisponible();
bool cargaEspArrancarFlash();
bool cargaEspCopiarSD(const char* nombre);
uint8_t cargaEspListar(char ficheros[][256], char juegos[][13], uint8_t max);
void cargaEspInvalidarMarca();

#endif
