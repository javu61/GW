#include <Arduino.h>
#include <SD.h>
#include <SPI.h>
#include <stdio.h>
#include <esp_partition.h>
#include <nvs_flash.h>
#include <nvs.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <carga.h>
#include <selector_esp.h>
#include <version.h>

#define ESP_SD_CS 13
#define ESP_RUTA_MAX 256
#define ESP_CACHE_TAM 4096
#define ESP_PRECACHE_MAX (256UL * 1024UL)

static const esp_partition_t* particion = nullptr;
static File archivoSD;
static bool sdIntentado = false;
static bool sdOK = false;
static bool origenFlash = false;
static uint32_t tamanoActivo = 0;
static uint8_t cache[ESP_CACHE_TAM];
static uint32_t cacheInicio = 0xFFFFFFFFUL;
static size_t cacheTam = 0;
static uint8_t* precacheDatos = nullptr;
static uint32_t precacheDir = 0;
static uint32_t precacheTam = 0;
static nvs_handle_t nvsHandle;
static bool nvsAbierto = false;

static void invalidarLectura() {
  cacheInicio = 0xFFFFFFFFUL;
  cacheTam = 0;
  if (precacheDatos) {
    free(precacheDatos);
    precacheDatos = nullptr;
  }
  precacheDir = 0;
  precacheTam = 0;
}

static const esp_partition_t* obtenerParticion() {
  if (!particion) {
    particion = esp_partition_find_first(ESP_PARTITION_TYPE_DATA,
      ESP_PARTITION_SUBTYPE_ANY, "cartucho");
  }
  return particion;
}

static bool sdDisponible() {
  if (!sdIntentado || !sdOK) {
    sdIntentado = true;
    sdOK = SD.begin(ESP_SD_CS);
    if (!sdOK) Serial.println(F("SD ESP32: no se pudo montar"));
  }
  return sdOK;
}

static size_t leerFuente(uint32_t posicion, uint8_t* destino, size_t tam) {
  if (origenFlash) {
    const esp_partition_t* p = obtenerParticion();
    if (!p || posicion + tam > p->size) return 0;
    return esp_partition_read(p, posicion, destino, tam) == ESP_OK ? tam : 0;
  }
  if (!archivoSD || !archivoSD.seek(posicion)) return 0;
  return archivoSD.read(destino, tam);
}

uint32_t cargaTamano() { return tamanoActivo; }
const char* cargaVia() { return origenFlash ? "f" : "sd"; }

uint8_t cargaByte(uint32_t posicion) {
  if (posicion >= tamanoActivo) return 0xFF;
  if (precacheDatos && posicion >= precacheDir &&
      posicion < precacheDir + precacheTam) {
    return precacheDatos[posicion - precacheDir];
  }
  uint32_t inicio = (posicion / ESP_CACHE_TAM) * ESP_CACHE_TAM;
  if (cacheInicio != inicio || cacheTam == 0) {
    cacheInicio = inicio;
    size_t tam = tamanoActivo - inicio;
    if (tam > ESP_CACHE_TAM) tam = ESP_CACHE_TAM;
    cacheTam = leerFuente(inicio, cache, tam);
  }
  size_t indice = posicion - inicio;
  return indice < cacheTam ? cache[indice] : 0xFF;
}

void cargaPrecachear(uint32_t dir, uint32_t tam) {
  if (origenFlash || tam == 0) return;
  if (precacheDatos) {
    free(precacheDatos);
    precacheDatos = nullptr;
  }
  precacheDir = dir;
  precacheTam = 0;
  if (tam > ESP_PRECACHE_MAX) return;
  uint8_t* datos = (uint8_t*)malloc(tam);
  if (!datos) return;
  if (leerFuente(dir, datos, tam) == tam) {
    precacheDatos = datos;
    precacheTam = tam;
  } else {
    free(datos);
  }
}

static bool abrirNVS() {
  if (nvsAbierto) return true;
  esp_err_t err = nvs_flash_init();
  if (err == ESP_ERR_NVS_NO_FREE_PAGES || err == ESP_ERR_NVS_NEW_VERSION_FOUND) {
    if (nvs_flash_erase() != ESP_OK) return false;
    err = nvs_flash_init();
  }
  if (err != ESP_OK) return false;
  err = nvs_open("gw", NVS_READWRITE, &nvsHandle);
  nvsAbierto = err == ESP_OK;
  return nvsAbierto;
}

static bool leerMarca(uint32_t* crc, uint32_t* tam) {
  if (!abrirNVS()) return false;
  return nvs_get_u32(nvsHandle, "cartucho_crc", crc) == ESP_OK &&
    nvs_get_u32(nvsHandle, "cartucho_tam", tam) == ESP_OK;
}

static bool escribirMarca(uint32_t crc, uint32_t tam) {
  if (!abrirNVS()) return false;
  if (nvs_set_u32(nvsHandle, "cartucho_crc", crc) != ESP_OK ||
      nvs_set_u32(nvsHandle, "cartucho_tam", tam) != ESP_OK) return false;
  return nvs_commit(nvsHandle) == ESP_OK;
}

void cargaEspInvalidarMarca() {
  if (!abrirNVS()) return;
  nvs_erase_key(nvsHandle, "cartucho_crc");
  nvs_erase_key(nvsHandle, "cartucho_tam");
  nvs_commit(nvsHandle);
}

bool cargaEspSDDisponible() { return sdDisponible(); }

bool cargaEspInicializar() {
  particion = nullptr;
  origenFlash = false;
  tamanoActivo = 0;
  invalidarLectura();
  return obtenerParticion() != nullptr && abrirNVS();
}

static bool leerParticion(uint32_t offset, void* destino, size_t tam) {
  const esp_partition_t* p = obtenerParticion();
  if (!p || offset + tam > p->size) return false;
  return esp_partition_read(p, offset, destino, tam) == ESP_OK;
}

static bool usarFlash(uint32_t tam) {
  const esp_partition_t* p = obtenerParticion();
  if (!p || tam == 0 || tam > p->size) return false;
  origenFlash = true;
  tamanoActivo = tam;
  invalidarLectura();
  return true;
}

static uint16_t crcByte(uint16_t crc, uint8_t dato) {
  crc ^= (uint16_t)dato << 8;
  for (uint8_t b = 0; b < 8; b++) {
    crc = (crc & 0x8000) ? (uint16_t)((crc << 1) ^ 0x1021) : (uint16_t)(crc << 1);
  }
  return crc;
}

static uint16_t crcFlash(uint32_t tam) {
  uint16_t crc = 0xFFFF;
  for (uint32_t i = 14; i < tam; i++) crc = crcByte(crc, cargaByte(i));
  return crc;
}

static bool parsearCabecera(const uint8_t* h, uint32_t* tam, uint16_t* crc) {
  if (h[0] != 'G' || h[1] != 'W' || h[2] != 'C' || h[3] != '1') return false;
  *crc = 0;
  for (uint8_t i = 0; i < 4; i++) {
    char c = h[5 + i];
    uint8_t v;
    if (c >= '0' && c <= '9') v = c - '0';
    else if (c >= 'A' && c <= 'F') v = c - 'A' + 10;
    else if (c >= 'a' && c <= 'f') v = c - 'a' + 10;
    else return false;
    *crc = (uint16_t)((*crc << 4) | v);
  }
  *tam = (uint32_t)h[10] | ((uint32_t)h[11] << 8) |
    ((uint32_t)h[12] << 16) | ((uint32_t)h[13] << 24);
  return *tam >= 19;
}

static bool crcSD(File& archivo, uint32_t tam, uint16_t* resultado) {
  if (tam < 14 || !archivo.seek(14)) return false;
  uint16_t crc = 0xFFFF;
  uint8_t buffer[512];
  uint32_t pos = 14;
  while (pos < tam) {
    size_t leer = tam - pos;
    if (leer > sizeof(buffer)) leer = sizeof(buffer);
    if (archivo.read(buffer, leer) != leer) return false;
    for (size_t i = 0; i < leer; i++) crc = crcByte(crc, buffer[i]);
    pos += leer;
  }
  *resultado = crc;
  return true;
}

bool cargaEspArrancarFlash() {
  uint8_t h[14];
  uint32_t tam = 0;
  uint16_t crc = 0;
  if (!leerParticion(0, h, sizeof(h)) || !parsearCabecera(h, &tam, &crc) ||
      !usarFlash(tam)) {
    cargaEspInvalidarMarca();
    return false;
  }
  uint32_t crcMarca = 0, tamMarca = 0;
  if (leerMarca(&crcMarca, &tamMarca) && tamMarca == tam && crcMarca == crc) return true;
  uint16_t calculado = crcFlash(tam);
  if (calculado == crc && escribirMarca(calculado, tam)) return true;
  cargaEspInvalidarMarca();
  return false;
}

static bool abrirSD(const char* nombre) {
  if (!sdDisponible()) return false;
  if (archivoSD) archivoSD.close();
  archivoSD = SD.open(nombre, FILE_READ);
  if (!archivoSD) return false;
  origenFlash = false;
  tamanoActivo = archivoSD.size();
  invalidarLectura();
  return true;
}

bool cargaEspCopiarSD(const char* nombre) {
  const esp_partition_t* p = obtenerParticion();
  if (!p || !abrirSD(nombre)) return false;
  uint32_t tam = archivoSD.size();
  uint8_t h[14];
  uint32_t tamDeclarado = 0;
  uint16_t crcDeclarado = 0;
  if (tam < 19 || tam > p->size || archivoSD.read(h, sizeof(h)) != sizeof(h) ||
      !parsearCabecera(h, &tamDeclarado, &crcDeclarado) || tamDeclarado != tam) {
    return false;
  }
  uint16_t crcSDDeclarado = 0;
  if (!crcSD(archivoSD, tam, &crcSDDeclarado) || crcSDDeclarado != crcDeclarado) return false;
  cargaEspInvalidarMarca();
  uint32_t sectores = (tam + 4095) / 4096;
  uint32_t bytesABorrar = sectores * 4096;
  if (bytesABorrar > p->size || esp_partition_erase_range(p, 0, bytesABorrar) != ESP_OK) return false;
  if (!archivoSD.seek(0)) return false;
  uint8_t buffer[ESP_CACHE_TAM];
  uint16_t crc = 0xFFFF;
  uint32_t pos = 0;
  while (pos < tam) {
    size_t tamLectura = tam - pos;
    if (tamLectura > sizeof(buffer)) tamLectura = sizeof(buffer);
    if (archivoSD.read(buffer, tamLectura) != tamLectura) return false;
    for (size_t i = 0; i < tamLectura; i++) {
      uint32_t absoluta = pos + i;
      if (absoluta >= 14) crc = crcByte(crc, buffer[i]);
    }
    size_t tamEscritura = (tamLectura + 3) & ~((size_t)3);
    if (tamEscritura > tamLectura) memset(buffer + tamLectura, 0xFF, tamEscritura - tamLectura);
    if (esp_partition_write(p, pos, buffer, tamEscritura) != ESP_OK) return false;
    pos += tamLectura;
    Serial.print(F("Copia: "));
    Serial.print((pos * 100) / tam);
    Serial.println(F("%"));
  }
  if (crc != crcDeclarado || !usarFlash(tam)) return false;
  if (crcFlash(tam) != crcDeclarado) {
    cargaEspInvalidarMarca();
    return false;
  }
  if (!escribirMarca(crcDeclarado, tam)) {
    cargaEspInvalidarMarca();
    return false;
  }
  return true;
}

static bool formarRuta(const char* directorio, const char* nombre, char* destino, size_t tam) {
  if (!nombre || !*nombre) return false;
  if (nombre[0] == '/') {
    if (strlen(nombre) >= tam) return false;
    strcpy(destino, nombre);
    return true;
  }
  if (strchr(nombre, '/')) {
    if (strlen(nombre) + 2 > tam) return false;
    destino[0] = '/';
    strcpy(destino + 1, nombre);
    return true;
  }
  int escrito;
  if (strcmp(directorio, "/") == 0) escrito = snprintf(destino, tam, "/%s", nombre);
  else escrito = snprintf(destino, tam, "%s/%s", directorio, nombre);
  return escrito > 0 && (size_t)escrito < tam;
}

static bool prepararEntrada(File& entrada, const char* directorio, char* ruta, char* juego) {
  uint8_t buffer[512];
  if (!entrada.seek(0)) return false;
  size_t leidos = entrada.read(buffer, sizeof(buffer));
  uint32_t tamDeclarado = 0;
  uint16_t crcDeclarado = 0;
  bool valido = leidos >= 14 && parsearCabecera(buffer, &tamDeclarado, &crcDeclarado) &&
    entrada.size() == tamDeclarado;
  const esp_partition_t* p = obtenerParticion();
  if (valido && p && tamDeclarado > p->size) valido = false;
  uint16_t crcReal = 0;
  if (valido) valido = crcSD(entrada, tamDeclarado, &crcReal) && crcReal == crcDeclarado;
  if (!valido || !formarRuta(directorio, entrada.name(), ruta, ESP_RUTA_MAX)) return false;
  juego[0] = 0;
  if (leidos >= 19 + 49 && buffer[14] == 0 && buffer[15] == 49 &&
      buffer[16] == 0 && buffer[17] == 0 && buffer[18] == 0) {
    uint8_t j = 0;
    for (uint8_t k = 0; k < 12; k++) {
      char c = buffer[19 + k];
      if (c == 0 || c < 0x20 || c > 0x7E) break;
      juego[j++] = c;
    }
    juego[j] = 0;
  }
  return true;
}

static bool listarDirectorio(const char* directorio, char ficheros[][ESP_RUTA_MAX],
                             char juegos[][13], uint8_t max, uint8_t* n) {
  File raiz = SD.open(directorio);
  if (!raiz) return false;
  File entrada = raiz.openNextFile();
  while (entrada && *n < max) {
    if (!entrada.isDirectory()) {
      const char* nombre = entrada.name();
      size_t len = nombre ? strlen(nombre) : 0;
      if (len >= 4 && strcasecmp(nombre + len - 4, ".gwc") == 0) {
        char ruta[ESP_RUTA_MAX];
        char juego[13];
        if (prepararEntrada(entrada, directorio, ruta, juego)) {
          strcpy(ficheros[*n], ruta);
          strcpy(juegos[*n], juego);
          (*n)++;
        } else {
          Serial.print(F("SD: GWC no valido: "));
          Serial.println(nombre);
        }
      }
    }
    entrada.close();
    entrada = raiz.openNextFile();
  }
  raiz.close();
  return true;
}

uint8_t cargaEspListar(char ficheros[][ESP_RUTA_MAX], char juegos[][13], uint8_t max) {
  if (!sdDisponible() || max == 0) return 0;
  uint8_t n = 0;
  bool abrioCartuchos = listarDirectorio("/cartuchos", ficheros, juegos, max, &n);
  if (!abrioCartuchos || n == 0) {
    if (!listarDirectorio("/", ficheros, juegos, max, &n))
      Serial.println(F("SD ESP32: no se pudo abrir la raiz"));
  }
  return n;
}
