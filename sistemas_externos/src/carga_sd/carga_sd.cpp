// carga_sd.cpp (F6-I25): la carga del cartucho binario desde la SD del
// SE USA EN: juego-sd-mega, pruebas-sd-mega y prueba_selector_mega.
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
// 32 GB vale). El fichero: juego.gwc en la raiz por defecto; con el
// selector real (F9-I09) el nombre llega por parametro (cargaSdAbrir).
//
// El selector (F9-I09, la lista NO valida): cargaSdListar recorre la raiz
// y por cada .gwc lee SOLO el principio (cabecera y Bloque 0, 32 bytes)
// para sacar el nombre del juego; el CRC se verifica AL CARGAR, con la
// validacion ya existente del nucleo. La miniatura del GWP companero
// (F9-I04) se lee en streaming para pintarlo sin retenerlo en RAM:
// cargaSdMiniaturaAbrir situa el fichero en el primer pixel de la miniatura y
// cargaSdMiniaturaFila entrega una fila de 160 pixeles RGB565 por llamada.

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

// La miniatura del GWP (F9-I04): 160x96 en RGB565, byte alto primero.
#define MINIATURA_ANCHO 160
#define MINIATURA_ALTO   96
#define MINIATURA_BYTES  ((uint32_t)MINIATURA_ANCHO * MINIATURA_ALTO * 2)   // 30720
// El GWP de la tarjeta (F9-I04/I10, el anexo A01) lleva DOS bloques: el
// miniatura (bloque 0) y la portada 320x240 (bloque 1), aunque el Mega solo
// pinte el primero. El tamano EXACTO es la validacion del formato: un GWP
// de la mano del PC pesa 14 + 5 + 30720 + 5 + 153600 = 184344.
// OJO: la aritmetica es (uint32_t) en los tamanos; en el AVR el int es de
// 16 bits y 320*240*2 (= 153600) se trunca (TAM_GWP salia 4294955032).
#define PORTADA_ANCHO  320
#define PORTADA_ALTO   240
#define PORTADA_BYTES  ((uint32_t)PORTADA_ANCHO * PORTADA_ALTO * 2)   // 153600
#define TAM_GWP        (14 + 5 + MINIATURA_BYTES + 5 + PORTADA_BYTES)  // 184344

static SoftSpiDriver<SD_MISO_PIN, SD_MOSI_PIN, SD_SCK_PIN> softSpi;
static SdFat sd;
static File archivo;
static File archivoGwp;                 // el GWP companero, solo para la miniatura

static char   nombreActual[14] = "juego.gwc";
static bool   montada = false;          // la tarjeta ya esta montada (o fallo)
static bool   ficheroAbierto = false;
static uint32_t tamCartucho = 0;

static uint8_t  cache[GWC_CACHE_TAM];   // la region precacheada (Bloque 2)
static uint32_t cacheDir = 0;
static uint32_t cacheTam = 0;

static uint8_t  sector[512];            // el buffer del sector en curso
static uint32_t sectorNum = 0xFFFFFFFFUL;
static bool     sectorValido = false;

/**
 * La lista del selector: el estado de la carga queda invalidado (otro
 * cartucho va a entrar); la cache y el sector son de lo que habia.
 */
static void invalidar() {
  cacheDir = 0;
  cacheTam = 0;
  sectorNum = 0xFFFFFFFFUL;
  sectorValido = false;
}

/**
 * Monta la tarjeta la primera vez; si fallo una vez, no repite el aviso.
 */
static bool montar() {
  if (montada) return true;
  if (!sd.begin(SdSpiConfig(SD_CS_PIN, DEDICATED_SPI, SD_SCK_MHZ(0), &softSpi))) {
    Serial.println(F("SD: no se pudo montar la tarjeta"));
    return false;
  }
  montada = true;
  return true;
}

/**
 * Abre la tarjeta y el fichero la primera vez que hacen falta (la carga
 * desde flash no necesita arranque: aqui tampoco, el nucleo no cambia).
 */
static bool abrir() {
  if (ficheroAbierto) return tamCartucho > 0;
  if (!montar()) return false;
  if (!archivo.open(nombreActual, O_RDONLY)) {
    Serial.print(F("SD: no encuentro "));
    Serial.println(nombreActual);
    return false;
  }
  ficheroAbierto = true;
  tamCartucho = (uint32_t)archivo.fileSize();
  Serial.print(F("SD: "));
  Serial.print(nombreActual);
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

// ---------- El selector (F9-I09): la lista NO valida ----------

bool cargaSdAbrir(const char* fichero) {
  if (ficheroAbierto) {                  // el cartucho anterior, fuera
    archivo.close();
    ficheroAbierto = false;
  }
  invalidar();
  tamCartucho = 0;
  strncpy(nombreActual, fichero, sizeof(nombreActual) - 1);
  nombreActual[sizeof(nombreActual) - 1] = 0;
  return abrir();
}

/**
 * El nombre del juego: del Bloque 0 (los primeros 32 bytes del fichero
 * alcanzan: cabecera 14 + bloque 5 + 13 del nombre). Sin CRC: la lista
 * solo mira el principio. Devuelve true si el fichero huele a GWC.
 */
static bool nombreDeInicio(File &f, char juego[13]) {
  uint8_t inicio[32];
  if (!f.seekSet(0)) return false;
  if (f.read(inicio, sizeof(inicio)) != (int)sizeof(inicio)) return false;
  if (inicio[0] != 'G' || inicio[1] != 'W' || inicio[2] != 'C' || inicio[3] != '1')
    return false;
  uint32_t tamBloque = (uint32_t)inicio[15] | ((uint32_t)inicio[16] << 8) |
                       ((uint32_t)inicio[17] << 16) | ((uint32_t)inicio[18] << 24);
  if (inicio[14] != 0 || tamBloque < 13) return false;   // el Bloque 0, el nombre
  uint8_t n = 0;
  for (uint8_t i = 0; i < 12; i++) {
    char c = (char)inicio[19 + i];
    if (c == 0) break;
    if (c >= 0x20 && c <= 0x7E) juego[n++] = c;
  }
  juego[n] = 0;
  return true;
}

/**
 * Termina en .gwc, sin importar mayusculas (la tarjeta es 8.3 o LFN).
 */
static bool terminaGwc(const char* nombre) {
  size_t n = strlen(nombre);
  if (n < 5) return false;               // "x.gwc" como minimo
  const char* cola = nombre + n - 4;
  return cola[0] == '.' && (cola[1] | 0x20) == 'g' &&
         (cola[2] | 0x20) == 'w' && (cola[3] | 0x20) == 'c';
}

uint8_t cargaSdListar(char ficheros[][14], char juegos[][13], uint8_t max) {
  if (!montar()) return 0;
  File dir = sd.open("/");
  if (!dir) return 0;
  uint8_t n = 0;
  File f;
  while (n < max && f.openNext(&dir, O_RDONLY)) {
    char nombre[32];
    f.getName(nombre, sizeof(nombre));
    if (f.isFile() && terminaGwc(nombre)) {
      char juego[13] = "";
      if (nombreDeInicio(f, juego)) {    // solo el nombre: SIN CRC aqui
        strncpy(ficheros[n], nombre, 13);
        ficheros[n][13] = 0;
        memcpy(juegos[n], juego, 13);
        n++;
      }
    }
    f.close();
  }
  dir.close();
  return n;
}

/**
 * El GWP companero (F9-I04): mismo nombre base que el .gwc. La tarjeta es
 * 8.3 o LFN y las mayusculas no estan garantizadas: recorre la raiz
 * comparando sin mayusculas, igual que hace el selector del PC (F9-I05).
 * El emparejamiento cuenta por el serie lo que ve (banco F9-I09): los .gwp
 * de la raiz, la pareja que busca, y si la encuentra, tamano y cabecera del
 * fichero (19 bytes en hex). Si la miniatura no sale, el serie dice por que.
 */
static bool abrirCompanero(const char* base) {
  if (archivoGwp.isOpen()) archivoGwp.close();
  if (!montar()) return false;
  File dir = sd.open("/");
  if (!dir) return false;
  size_t tamBase = strlen(base);
  bool hallado = false;
  char nombreHallado[32];
  File f;
  while (!hallado && f.openNext(&dir, O_RDONLY)) {
    char nombre[32];
    f.getName(nombre, sizeof(nombre));
    size_t n = strlen(nombre);
    if (f.isFile() && n > 4 && nombre[n - 4] == '.' &&
        (nombre[n - 3] | 0x20) == 'g' && (nombre[n - 2] | 0x20) == 'w' &&
        (nombre[n - 1] | 0x20) == 'p') {
      Serial.print(F("GWP: en la raiz, "));
      Serial.println(nombre);           // lo que HAY en la tarjeta
    }
    if (f.isFile() && n == tamBase + 4) {
      bool igual = true;
      for (size_t i = 0; i < tamBase && igual; i++)
        if ((base[i] | 0x20) != (nombre[i] | 0x20)) igual = false;
      if (igual && nombre[tamBase] == '.' &&
          (nombre[tamBase + 1] | 0x20) == 'g' &&
          (nombre[tamBase + 2] | 0x20) == 'w' &&
          (nombre[tamBase + 3] | 0x20) == 'p') {
        strncpy(nombreHallado, nombre, sizeof(nombreHallado) - 1);
        nombreHallado[sizeof(nombreHallado) - 1] = 0;
        hallado = true;                // el nombre exacto de la tarjeta
      }
    }
    f.close();
  }
  dir.close();
  if (!hallado) {
    Serial.print(F("GWP: sin pareja para "));
    Serial.print(base);
    Serial.println(F(".gwp"));
    return false;
  }
  if (!archivoGwp.open(nombreHallado, O_RDONLY)) {
    Serial.print(F("GWP: no se abre "));
    Serial.println(nombreHallado);
    return false;
  }
  // La cabecera del GWP y el bloque de la miniatura: 14 + 5, SIN CRC (la
  // lista no valida; el CRC del companero solo se mira contra lo conocido).
  uint8_t cab[19] = {0};
  uint32_t tam = archivoGwp.fileSize();
  bool cabOk = archivoGwp.read(cab, sizeof(cab)) == (int)sizeof(cab);
  uint32_t tamMiniatura = (uint32_t)cab[15] | ((uint32_t)cab[16] << 8) |
                        ((uint32_t)cab[17] << 16) | ((uint32_t)cab[18] << 24);
  if (tam != TAM_GWP || !cabOk || cab[0] != 'G' || cab[1] != 'W' ||
      cab[2] != 'P' || cab[3] != '1' || cab[14] != 0 ||
      tamMiniatura != MINIATURA_BYTES) {
    Serial.print(F("GWP: "));
    Serial.print(nombreHallado);
    Serial.print(F(" tam "));
    Serial.print(tam);
    Serial.print(F(" (esperado "));
    Serial.print((unsigned long)TAM_GWP);
    Serial.print(F(") cab:"));
    for (uint8_t i = 0; i < sizeof(cab); i++) {
      if (cab[i] < 16) Serial.print('0');
      Serial.print(cab[i], HEX);
    }
    Serial.print(F(" bloque0 "));
    Serial.println(tamMiniatura);
    archivoGwp.close();
    return false;
  }
  if (!archivoGwp.seekSet(14 + 5)) {
    archivoGwp.close();
    return false;
  }
  Serial.print(F("GWP: pareja OK "));
  Serial.println(nombreHallado);
  return true;
}

bool cargaSdMiniaturaAbrir(const char* fichero, const char* juego) {
  // La pareja del PC es por nombre base del FICHERO; si la tarjeta corto
  // el nombre a 8.3, el nombre del juego (Bloque 0) es el segundo intento.
  char base[32];
  strncpy(base, fichero, sizeof(base) - 1);
  base[sizeof(base) - 1] = 0;
  char* punto = strchr(base, '.');
  if (punto) *punto = 0;
  if (abrirCompanero(base)) return true;
  if (juego && juego[0]) return abrirCompanero(juego);
  return false;
}

/**
 * Una tanda de pixeles de la miniatura (hasta 160, RGB565 byte alto primero en
 * el fichero): lee DIRECTO sobre el destino del que pinta y deshace el
 * byte alto en el sitio, sin buffer propio (la RAM del Mega es justa).
 * Devuelve los pixeles leidos; 0 cuando se acaba (y cierra).
 */
uint16_t cargaSdMiniaturaFila(uint16_t* destino, uint16_t max) {
  if (!archivoGwp.isOpen()) return 0;
  int pedir = (int)max * 2;
  int leidos = archivoGwp.read(destino, pedir);
  if (leidos != pedir) {
    archivoGwp.close();
    return 0;
  }
  uint8_t* bruto = (uint8_t*)destino;
  for (uint16_t i = 0; i < max; i++)
    destino[i] = (uint16_t)((bruto[2 * i] << 8) | bruto[2 * i + 1]);
  return max;
}

void cargaSdMiniaturaCerrar() {
  if (archivoGwp.isOpen()) archivoGwp.close();
}
