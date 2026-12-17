// La prueba de la tarjeta SD (F6-I25): un programa propio del repo, como la
// SE USA EN: solo el entorno diagsd-mega.
// traza (F6-I16), que NO viaja en los ZIP y no forma parte del juego. Sirve
// para responder en un vistazo a las tres preguntas de la via SD cuando algo
// falla:
//   1. Que hay en la tarjeta: lista la raiz con nombres y tamanos.
//   2. Se puede abrir juego.gwc: lo abre y dice su tamano real.
//   3. Es el cartucho que creemos: vuelca los primeros 32 bytes (como
//      caracteres legibles, con un punto en los no imprimibles, y en
//      hexadecimal), calcula el CRC del cuerpo con el mismo algoritmo de la
//      comprobacion (F6-I14) y lo compara con el #HHHH# declarado en la
//      cabecera y con el tamano declarado.
// La tarjeta y el fichero son EXACTAMENTE los de carga_sd.cpp: los mismos
// pines del shield (SPI por software, F6-I25), FAT16/FAT32 y el nombre fijo
// juego.gwc en la raiz. Un fallo aqui (montar, abrir, CRC) es de la tarjeta
// o del contenido; si esto sale bien y el juego falla, el problema esta en
// el programa y no en la SD.
// Se compila y sube con: pio run -e diagsd-mega -t upload

#include <Arduino.h>
#include <SdFat.h>

#define SD_CS_PIN   10        // los pines del shield MCUFRIEND: los del
#define SD_MOSI_PIN 11        // SPI del UNO, que en el Mega son GPIO
#define SD_MISO_PIN 12
#define SD_SCK_PIN  13

static const char NOMBRE_GWC[] = "juego.gwc";

static SoftSpiDriver<SD_MISO_PIN, SD_MOSI_PIN, SD_SCK_PIN> softSpi;
static SdFat sd;
static File archivo;

static const char *hexDigitos = "0123456789ABCDEF";

/**
 * CRC-16/CCITT-FALSE, un byte por llamada: el mismo bucle de crcCuerpo
 * (F6-I14), partido para no repetir el algoritmo dentro de la lectura.
 */
static uint16_t crc16UnByte(uint16_t crc, uint8_t dato) {
  crc ^= (uint16_t)dato << 8;
  for (uint8_t b = 0; b < 8; b++)
    crc = (crc & 0x8000) ? (uint16_t)((crc << 1) ^ 0x1021) : (uint16_t)(crc << 1);
  return crc;
}

/**
 * Imprime un CRC de 16 bits por el serie en cuatro dígitos hexadecimales.
 * @param crc Valor a imprimir.
 */
static void imprimirCRC(uint16_t crc) {
  Serial.print(hexDigitos[(crc >> 12) & 0xF]);
  Serial.print(hexDigitos[(crc >> 8) & 0xF]);
  Serial.print(hexDigitos[(crc >> 4) & 0xF]);
  Serial.print(hexDigitos[crc & 0xF]);
}

/**
 * Programa de diagnóstico: lista la tarjeta, abre juego.gwc y compara su CRC y tamaño con los
 * declarados en la cabecera.
 */
void setup() {
  Serial.begin(115200);
  Serial.println();
  Serial.println(F("Diag SD del Mega (F6-I25): raiz de la tarjeta y juego.gwc."));

  // 1. Montar la tarjeta. Si falla, sd.initErrorPrint dice el punto exacto
  //    (sin tarjeta, sin contacto, sin particion FAT...).
  if (!sd.begin(SdSpiConfig(SD_CS_PIN, DEDICATED_SPI, SD_SCK_MHZ(0), &softSpi))) {
    Serial.println(F("SD: no se pudo montar la tarjeta."));
    sd.initErrorPrint(&Serial);
    Serial.println(F("Revisa que este puesta y formateada en FAT16/FAT32."));
    Serial.println(F("FIN: no se puede seguir sin tarjeta."));
    return;
  }
  Serial.println(F("SD montada."));
  Serial.println(F("-------- Contenido de la raiz --------"));
  sd.ls(&Serial, LS_SIZE);       // nombre y tamano de cada fichero
  Serial.println(F("--------------------------------------"));

  // 2. Abrir el cartucho.
  if (!archivo.open(NOMBRE_GWC, O_RDONLY)) {
    Serial.print(F("SD: NO encuentro "));
    Serial.println(NOMBRE_GWC);
    Serial.println(F("Copia juego.gwc (raiz de la tarjeta) y reinicia."));
    Serial.println(F("FIN: sin cartucho no se puede seguir."));
    return;
  }
  uint32_t tam = (uint32_t)archivo.fileSize();
  Serial.print(NOMBRE_GWC);
  Serial.print(F(" abierto: "));
  Serial.print(tam);
  Serial.println(F(" bytes."));

  // 3. Los primeros 32 bytes, como caracteres y en hexadecimal. La cabecera
  //    del GWC (F6-I06) es "GWC1" + "#HHHH#" + tamano (4, little-endian);
  //    ahi debe leerse GWC1#....
  uint8_t cab[32];
  int leidos = archivo.read(cab, sizeof(cab));
  if (leidos < 14) {
    Serial.println(F("FIN: el fichero es mas corto que una cabecera GWC."));
    return;
  }
  Serial.println(F("-------- Primeros 32 bytes --------"));
  Serial.println(F("Como caracteres (los no imprimibles, un punto):"));
  for (int i = 0; i < leidos; i++) {
    char c = (char)cab[i];
    Serial.print((c >= 0x20 && c <= 0x7E) ? c : '.');
  }
  Serial.println();
  Serial.println(F("En hexadecimal:"));
  for (int i = 0; i < leidos; i++) {
    if (cab[i] < 0x10) Serial.print('0');
    Serial.print(cab[i], HEX);
    Serial.print(' ');
    if ((i % 16) == 15) Serial.println();
  }
  if ((leidos % 16) != 0) Serial.println();
  Serial.print(F("Tamano declarado en la cabecera: "));
  uint32_t declarado = (uint32_t)cab[10] | ((uint32_t)cab[11] << 8) |
                       ((uint32_t)cab[12] << 16) | ((uint32_t)cab[13] << 24);
  Serial.print(declarado);
  Serial.print(tam == declarado ? F(" (coincide)") : F(" (NO coincide con el real)"));
  Serial.println();

  // 4. El CRC del cuerpo, con el mismo algoritmo de validarCartucho (F6-I14):
  //    si sale distinto del declarado, el fichero esta truncado o es otro.
  uint16_t crc = 0xFFFF;
  archivo.seekSet(14);
  uint8_t bloque[64];
  bool falloLectura = false;
  for (uint32_t i = 14; i < tam && !falloLectura; ) {
    uint32_t queda = tam - i;
    int n = archivo.read(bloque, (int)(queda < sizeof(bloque) ? queda : sizeof(bloque)));
    if (n <= 0) { falloLectura = true; break; }
    for (int j = 0; j < n; j++) crc = crc16UnByte(crc, bloque[j]);
    i += (uint32_t)n;
  }
  Serial.print(F("CRC del cuerpo calculado: #"));
  imprimirCRC(crc);
  Serial.print(F("# | declarado en la cabecera: #"));
  for (uint8_t i = 0; i < 4; i++) Serial.print((char)cab[5 + i]);
  Serial.println(F("#"));
  Serial.print(falloLectura ? F("AVISO: la lectura fallo a mitad del fichero.")
                            : F("Lectura completa del fichero sin errores."));
  Serial.println();
  Serial.println(F("FIN"));
}

/**
 * Todo el diagnostico va en setup() y no se repite: la tarjeta no cambia
 * sin apagar. loop() vacio.
 */
void loop() {
}
