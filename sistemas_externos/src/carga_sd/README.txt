carga_sd (F6-I25): la carga del cartucho binario juego.gwc desde la SD del
shield MCUFRIEND. Implementa cargaTamano()/cargaByte() de carga.h y el
aviso cargaPrecachear() (F6-I25): el nucleo no cambia (F6-I08).

- SPI por software de SdFat en los pines del shield (CS=10, MOSI=11,
  MISO=12, SCK=13): el entorno define SPI_DRIVER_SELECT 2 (F6-I25) y
  SDFAT_FILE_TYPE 1 (FAT16/FAT32, sin exFAT en flash).
- Un buffer de un sector (512 bytes) para las lecturas de la carga y del
  fondo; la cache de sprites (Bloque 2) en RAM para el juego: en partida
  la SD no se usa.
- juego.gwc en la raiz, nombre fijo; elegir entre cartuchos es del
  selector (F7-I01).
- Entorno: juego-sd-mega en platformio.ini. La carga desde flash
  (carga_h, juego-mega) sigue siendo el respaldo.
