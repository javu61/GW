#include <Arduino.h>
#include <stdio.h>
#include <string.h>
#include <carga.h>
#include <selector_esp.h>
#include <version.h>
#include <plataforma.h>
#include <grafico.h>
#include <comprobacion.h>
#include <tablas.h>
#include <director.h>

#define LISTA_MAX 8

static char ficheros[LISTA_MAX][256];
static char juegos[LISTA_MAX][13];
static uint8_t nFicheros = 0;
static int8_t marcado = -1;
static uint16_t colTexto, colResalte;
static bool partidaActiva = false;

static bool pantallaFin() {
  pantallaTexto((int16_t)((pantallaAncho() - 3 * 6 * PANTALLA_TAM_TEXTO) / 2),
                (int16_t)(pantallaAlto() - 8 * PANTALLA_TAM_TEXTO - 8),
                "FIN", colTexto);
  for (;;) {
    dirPulsar(botonesLeer());
    while (dirHayPulsacion()) {
      uint8_t b = dirDesencolar();
      if (b == 8) return true;
      if (b == 6) return false;
    }
    yield();
  }
}

static void jugar() {
  Serial.println(F("Comienza el juego"));
  dirIniciar(0, ajusteVigente());
  grafIniciar();
  meIniciar();
  mgPresentar();
  grafPresentar();
  Serial.print(F("Pausa del cartucho: "));
  Serial.print(dirPausaVigente());
  Serial.println(F(" ms"));
  while (!meTerminada()) {
    dirPulsar(botonesLeer());
    dirTick();
    yield();
  }
}

static void juego() {
  for (;;) {
    if (pantallaArranque() == SALIR) return;
    jugar();
    if (pantallaFin()) return;
  }
}

static const char* nombreDe(uint8_t i) {
  if (juegos[i][0]) return juegos[i];
  const char* nombre = ficheros[i];
  const char* barra = strrchr(nombre, '/');
  return barra ? barra + 1 : nombre;
}

static void pintarLista() {
  pantallaRect(0, 0, (int16_t)pantallaAncho(), (int16_t)pantallaAlto(), 0);
  pantallaTexto(4, 8, "SELECTOR", colTexto);
  for (uint8_t i = 0; i < nFicheros; i++) {
    int16_t y = (int16_t)(36 + i * 20);
    if ((int8_t)i == marcado) {
      pantallaRect(4, (int16_t)(y - 2), 210, 18, colResalte);
      pantallaTexto(6, y, nombreDe(i), pantallaColor(0, 0, 0));
    } else {
      pantallaTexto(6, y, nombreDe(i), colTexto);
    }
  }
  char version[20];
  snprintf(version, sizeof(version), "Part v%d", GW_PARTITION_SCHEME);
  pantallaTexto(4, 220, version, colTexto);
}

static void aviso(const char* linea1, const char* linea2) {
  pantallaRect(0, 0, (int16_t)pantallaAncho(), (int16_t)pantallaAlto(), 0);
  pantallaTexto(8, 24, linea1, colTexto);
  if (linea2) pantallaTexto(8, 48, linea2, colTexto);
  Serial.print(F("Selector: "));
  Serial.println(linea1);
  while (!dirHayPulsacion()) {
    dirPulsar(botonesLeer());
    yield();
  }
  while (dirHayPulsacion()) dirDesencolar();
}

static void explorar() {
  nFicheros = cargaEspListar(ficheros, juegos, LISTA_MAX);
  marcado = nFicheros > 0 ? 0 : -1;
  Serial.print(F("Selector: "));
  Serial.print(nFicheros);
  Serial.println(F(" cartuchos"));
  if (nFicheros == 0) {
    if (cargaEspSDDisponible()) aviso("SD sin GWC validos", "Revisa /cartuchos o la raiz");
    else aviso("Sin tarjeta y sin juego cargado", "Pon una SD o sube un juego");
    return;
  }
  pintarLista();
}

static bool elegirCartucho() {
  explorar();
  for (;;) {
    dirPulsar(botonesLeer());
    while (dirHayPulsacion()) {
      uint8_t b = dirDesencolar();
      if (nFicheros == 0) {
        if (b == 8) explorar();
        break;
      }
      if (b == 0 || b == 4) {
        if (b == 0) marcado = (int8_t)((marcado + nFicheros - 1) % nFicheros);
        else marcado = (int8_t)((marcado + 1) % nFicheros);
        pintarLista();
      } else if (b == 8) {
        explorar();
        break;
      } else if (b == 6) {
        if (!cargaEspCopiarSD(ficheros[marcado])) {
          aviso("No se pudo copiar", ficheros[marcado]);
          explorar();
          break;
        }
        bool ok = validarCartucho();
        if (ok) ok = parsearCartucho();
        if (!ok) {
          cargaEspInvalidarMarca();
          aviso("Cartucho no valido", ficheros[marcado]);
          explorar();
          break;
        }
        return true;
      }
    }
    yield();
  }
  return false;
}

void setup() {
  Serial.begin(115200);
  pantallaIniciar();
  colTexto = pantallaColor(255, 255, 255);
  colResalte = pantallaColor(255, 255, 255);
  Serial.print(F("GW build "));
  Serial.print(GW_BUILD);
  Serial.println();
  Serial.print(F("Particiones v"));
  Serial.println(GW_PARTITION_SCHEME);
  Serial.println(F("Prueba teclas"));
  pruebaBotones();
  if (!cargaEspInicializar()) Serial.println(F("ESP32: particion o NVS no disponibles"));
  bool sdOK = cargaEspSDDisponible();
  nFicheros = sdOK ? cargaEspListar(ficheros, juegos, LISTA_MAX) : 0;
  if (nFicheros == 0) {
    if (cargaEspArrancarFlash() && validarCartucho() && parsearCartucho()) {
      cartuchoValidado = true;
      partidaActiva = true;
      Serial.println(F("Arranque desde la particion"));
    } else {
      cargaEspInvalidarMarca();
      if (sdOK) aviso("SD sin GWC validos", "Revisa /cartuchos o la raiz");
      else aviso("Sin tarjeta y sin juego cargado", "Pon una SD o sube un juego");
    }
  }
}

void loop() {
  if (partidaActiva) {
    juego();
    partidaActiva = false;
  }
  if (!partidaActiva && elegirCartucho()) partidaActiva = true;
}
