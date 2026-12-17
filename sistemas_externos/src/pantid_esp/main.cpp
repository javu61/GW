// La prueba de la pantalla del ESP32 (F8-I01): el primer programa del
// SE USA EN: solo el entorno pantid-esp32.
// proyecto en tocar el aparato ESP32. Repite las comprobaciones de la
// prueba del Mega (F7-I01): identifica la placa por el serie, recorre las
// cuatro rotaciones con una imagen asimetrica (letra F, marco, un cuadro
// de color en cada esquina y el numero de rotacion, que delata espejos,
// giros y el orden de los colores), rellena con los colores basicos y
// mide la velocidad de las tres operaciones del motor grafico de fondo
// liso (fillScreen, drawFastHLine y fillRect), para comparar con la tabla
// del Mega.
//
// El aparato: el ESP32 DevKitC con el modulo de 2.8" ILI9341 por SPI, con
// las conexiones del A04: el VSPI de hardware (SCK=18, MOSI=23, MISO=19,
// los pines de fabrica), CS=5, DC=2 (pin de strapping: aviso del A04) y
// RESET=4. La retroiluminacion (BLK) va fija a 3,3 V: sin pin de control.
//
// Es SOLO del repositorio: el entorno pantid-esp32 (platformio.ini) compila
// unicamente esta carpeta y los demas entornos la excluyen por sus
// filtros; no viaja en los ZIP de los paquetes.
//
// El bucle repite la prueba entera: el monitor serie se abre despues de
// subir, y asi la salida aparece sin reprogramar.

#include <Arduino.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>

// Las conexiones del A04 (los GPIO, no los pines fisicos de la placa).
#define PANTALLA_SCK  18  // VSPI de fabrica
#define PANTALLA_MISO 19  // VSPI de fabrica (cableado: permite leer el ID)
#define PANTALLA_MOSI 23  // VSPI de fabrica
#define PANTALLA_CS   5
#define PANTALLA_DC   2   // pin de strapping: aviso del A04
#define PANTALLA_RES  4

Adafruit_ILI9341 tft(&SPI, PANTALLA_DC, PANTALLA_CS, PANTALLA_RES);

/**
 * Una imagen que no admite confusion: si sale en espejo, girada o con los
 * colores cambiados, se ve al momento. La letra F (que delata espejos),
 * el marco, un cuadro de color en cada esquina (rojo arriba a la
 * izquierda, verde arriba a la derecha, azul abajo a la izquierda y
 * blanco abajo a la derecha) y el numero de rotacion en el centro.
 */
void pantallaAsimetrica(uint8_t rotacion) {
  tft.fillScreen(0x0000);                          // negro
  tft.drawRect(0, 0, tft.width(), tft.height(), 0xFFFF);
  tft.drawRect(2, 2, tft.width() - 4, tft.height() - 4, 0xFFFF);
  // La letra F: vertical, horizontales arriba y en medio.
  tft.fillRect(30, 40, 4, 24, 0xFFFF);
  tft.fillRect(34, 40, 10, 4, 0xFFFF);
  tft.fillRect(34, 50, 7, 4, 0xFFFF);
  // Un cuadro de color en cada esquina (8x8).
  tft.fillRect(4, 4, 8, 8, 0xF800);                       // rojo
  tft.fillRect(tft.width() - 12, 4, 8, 8, 0x07E0);        // verde
  tft.fillRect(4, tft.height() - 12, 8, 8, 0x001F);       // azul
  tft.fillRect(tft.width() - 12, tft.height() - 12, 8, 8, 0xFFFF); // blanco
  // El numero de rotacion, grande, en el centro.
  tft.setTextColor(0xFFFF);
  tft.setTextSize(4);
  tft.setCursor(tft.width() / 2 - 12, tft.height() / 2 - 14);
  tft.print(rotacion);
}

/**
 * La velocidad de las tres operaciones del motor grafico de fondo liso
 * (F7-I05), en la rotacion apaisada (320 de ancho), como en el capitulo.
 */
void medirVelocidad() {
  tft.setRotation(1);
  uint32_t t0 = micros();
  tft.fillScreen(0x0000);
  uint32_t t1 = micros() - t0;
  Serial.print(F("Pantalla completa (fillScreen): "));
  Serial.print(t1);
  Serial.println(F(" us"));
  t0 = micros();
  tft.drawFastHLine(0, tft.height() / 2, 320, 0xFFFF);
  t1 = micros() - t0;
  Serial.print(F("Una linea de 320 pixeles (drawFastHLine): "));
  Serial.print(t1);
  Serial.println(F(" us"));
  t0 = micros();
  tft.fillRect(150, tft.height() / 2 - 15, 20, 30, 0xF800);
  t1 = micros() - t0;
  Serial.print(F("Un rectangulo de 20x30 (fillRect): "));
  Serial.print(t1);
  Serial.println(F(" us"));
}

/**
 * Identifica la placa por el serie, inicia la pantalla por SPI y lee el identificador del
 * controlador.
 */
void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println();
  Serial.println(F("=== La prueba de la pantalla del ESP32 (F8-I01) ==="));
  Serial.print(F("Chip: "));
  Serial.print(ESP.getChipModel());
  Serial.print(F(", rev "));
  Serial.print(ESP.getChipRevision());
  Serial.print(F(", nucleos: "));
  Serial.println(ESP.getChipCores());
  Serial.print(F("Flash: "));
  Serial.print(ESP.getFlashChipSize() / 1048576);
  Serial.println(F(" MB."));
  // Los pines del A04, explicitos aunque el VSPI sea el de fabrica.
  SPI.begin(PANTALLA_SCK, PANTALLA_MISO, PANTALLA_MOSI, PANTALLA_CS);
  tft.begin();
  // El identificador del controlador, por si el modulo no es el que se
  // cree (el MISO esta cableado, asi que la lectura es posible).
  Serial.print(F("ID del controlador: 0x"));
  Serial.print(tft.readcommand8(ILI9341_RDID1), HEX);
  Serial.print(tft.readcommand8(ILI9341_RDID2), HEX);
  Serial.print(tft.readcommand8(ILI9341_RDID3), HEX);
  Serial.print(tft.readcommand8(ILI9341_RDID4), HEX);
  Serial.println();
}

/**
 * Recorre las cuatro rotaciones con una imagen asimétrica, rellena con los colores básicos y mide
 * la velocidad del motor gráfico de fondo liso.
 */
void loop() {
  // Las cuatro rotaciones, dos segundos cada una.
  for (uint8_t r = 0; r < 4; r++) {
    tft.setRotation(r);
    pantallaAsimetrica(r);
    Serial.print(F("Rotacion "));
    Serial.print(r);
    Serial.print(F(": "));
    Serial.print(tft.width());
    Serial.print(F(" x "));
    Serial.println(tft.height());
    delay(2000);
  }
  // Los colores basicos, un segundo cada uno.
  tft.setRotation(1);
  const uint16_t colores[] = {0xF800, 0x07E0, 0x001F, 0x0000, 0xFFFF};
  for (uint8_t c = 0; c < 5; c++) {
    tft.fillScreen(colores[c]);
    switch (c) {
      case 0: Serial.println(F("Relleno: ROJO")); break;
      case 1: Serial.println(F("Relleno: VERDE")); break;
      case 2: Serial.println(F("Relleno: AZUL")); break;
      case 3: Serial.println(F("Relleno: NEGRO")); break;
      default: Serial.println(F("Relleno: BLANCO")); break;
    }
    delay(1000);
  }
  // La velocidad de las tres operaciones del motor grafico.
  Serial.println(F("Velocidad (rotacion apaisada, 320x240):"));
  medirVelocidad();
  delay(3000);
}
