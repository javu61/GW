// carga_sd.cpp (F6-I25): la carga del cartucho binario desde la SD del
// shield (juego.gwc en la raiz). Implementa el MISMO contrato de carga.h
// que carga_h: el nucleo no cambia (F6-I08). El shield MCUFRIEND trae la
// SD cableada a los pines del SPI del UNO (CS=10, MOSI=11, MISO=12,
// SCK=13); en el Mega esos pines no son el SPI hardware (50-53), asi que
// se usa el SPI por software de SdFat: el entorno define SPI_DRIVER_SELECT
// 2 en platformio.ini y el driver es el SoftSpiDriver de SdFat (los pines
// van aqui, que es donde se sabe que shield esta puesto).
//
// Dos niveles de memoria para que el juego no dependa del bus de la SD:
//  - Un buffer de UN sector (512 bytes): cargaByte sirve desde el y solo
//    lee de la tarjeta al cambiar de sector. Las lecturas de la carga y
//    del fondo (secuenciales) viajan a 512 bytes por acceso.
//  - La cache de sprites: el nucleo avisa con cargaPrecachear (F6-I25)
//    de la region que se lee en cada pintado (el Bloque 2) y se copia a
//    RAM. En juego la SD no se usa para nada: pintar y leer nunca se
//    pisan, que es la condicion que ya apuntaba la I08.
//
// La tarjeta: FAT16/FAT32 (el entorno define SDFAT_FILE_TYPE 1 para no
// llevar exFAT a la flash; una tarjeta grande formateada como FAT32 de
// 32 GB vale). El fichero: juego.gwc en la raiz, nombre fijo; elegir entre
// varios cartuchos es del selector (F7-I01).

#include <Arduino.h>
#include <SdFat.h>
#include <carga.h>

#define SD_CS_PIN   10        // los pines del shield MCUFRIEND: los del
#define SD_MOSI_PIN 11        // SPI del UNO, que en el Mega son GPIO
#define SD_MISO_PIN 12
#define SD_SCK_PIN  13

static const char NOMBRE_GWC[] = "juego.gwc";

// El tope de la cache de sprites: se puede subir por entorno (build_flag).
// El Parachute pide unos 900 bytes; un cartucho con sprites mas grandes
// avisa por el serie y sigue (lento), nunca falla la carga.
#ifndef GWC_CACHE_TAM
#define GWC_CACHE_TAM 2048
#endif

static SoftSpiDriver<SD_MISO_PIN, SD_MOSI_PIN, SD_SCK_PIN> softSpi;
static SdFat sd;
static File archivo;

static bool   sdLista = false;          // el intento ya se hizo
static uint32_t tamCartucho = 0;

static uint8_t  cache[GWC_CACHE_TAM];   // la region precacheada (Bloque 2)
static uint32_t cacheDir = 0;
static uint32_t cacheTam = 0;

static uint8_t  sector[512];            // el buffer del sector en curso
static uint32_t sectorNum = 0xFFFFFFFFUL;
static bool     sectorValido = false;

// Abre la tarjeta y el fichero la primera vez que hacen falta (la carga
// desde flash no necesita arranque: aqui tampoco, el nucleo no cambia).
static bool abrir() {
  if (sdLista) return tamCartucho > 0;
  sdLista = true;
  if (!sd.begin(SdSpiConfig(SD_CS_PIN, DEDICATED_SPI, SD_SCK_MHZ(0), &softSpi))) {
    Serial.println(F("SD: no se pudo montar la tarjeta"));
    return false;
  }
  if (!archivo.open(NOMBRE_GWC, O_RDONLY)) {
    Serial.print(F("SD: no encuentro "));
    Serial.println(NOMBRE_GWC);
    return false;
  }
  tamCartucho = (uint32_t)archivo.fileSize();
  Serial.print(F("SD: "));
  Serial.print(NOMBRE_GWC);
  Serial.print(F(", "));
  Serial.print(tamCartucho);
  Serial.println(F(" bytes"));
  return true;
}

const char* cargaVia() { return "sd"; }  // la version, por el serie (F6-I26)

uint32_t cargaTamano() {
  if (!abrir()) return 0;
  return tamCartucho;
}

uint8_t cargaByte(uint32_t posicion) {
  if (cacheTam != 0 &&
      posicion >= cacheDir && posicion - cacheDir < cacheTam)
    return cache[posicion - cacheDir];   // las mascaras, de RAM
  if (!abrir()) return 0xFF;
  uint32_t n = posicion >> 9;
  if (n != sectorNum || !sectorValido) {
    if (!archivo.seekSet((uint64_t)n << 9)) {
      sectorValido = false;
      return 0xFF;
    }
    int leidos = archivo.read(sector, 512);
    if (leidos < 0) {
      sectorValido = false;
      return 0xFF;
    }
    if (leidos < 512)                    // el ultimo sector, corto
      memset(sector + leidos, 0xFF, (size_t)(512 - leidos));
    sectorNum = n;
    sectorValido = true;
  }
  return sector[posicion & 511];
}

void cargaPrecachear(uint32_t dir, uint32_t tam) {
  if (tam > GWC_CACHE_TAM) {
    Serial.print(F("SD: los sprites no caben en la cache ("));
    Serial.print(tam);
    Serial.print(F(" > "));
    Serial.print(GWC_CACHE_TAM);
    Serial.println(F("); el juego ira lento. Sube GWC_CACHE_TAM."));
    cacheTam = 0;
    return;
  }
  for (uint32_t i = 0; i < tam; i++) cache[i] = cargaByte(dir + i);
  cacheDir = dir;
  cacheTam = tam;
  Serial.print(F("SD: cache de sprites en RAM ("));
  Serial.print(tam);
  Serial.println(F(" bytes)"));
}
