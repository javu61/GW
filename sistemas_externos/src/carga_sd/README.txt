carga_sd (F6-I25): la carga del cartucho binario desde la SD del shield
MCUFRIEND. Implementa cargaTamano()/cargaByte() de carga.h y el aviso
cargaPrecachear() (F6-I25): el nucleo no cambia (F6-I08).

- SPI por software de SdFat en los pines del shield (CS=10, MOSI=11,
  MISO=12, SCK=13): el entorno define SPI_DRIVER_SELECT 2 (F6-I25) y
  SDFAT_FILE_TYPE 1 (FAT16/FAT32, sin exFAT en flash).
- Un buffer de un sector (512 bytes) para las lecturas de la carga y del
  fondo; la cache de sprites (Bloque 2) en RAM para el juego: en partida
  la SD no se usa.
- juego.gwc en la raiz por defecto; con el selector (F9-I09) el nombre
  llega por parametro (cargaSdAbrir) y cargaSdListar saca la lista SIN
  validar: por cada .gwc lee solo el principio (cabecera y Bloque 0) para
  el nombre; el CRC se verifica AL CARGAR, con el nucleo.
- La miniatura del GWP companero (F9-I04) para el selector: en streaming,
  cargaSdMiniaturaAbrir + una fila de 160 pixeles RGB565 por llamada, sin
  retener la imagen en RAM.
- Entornos: prueba_selector_mega (el banco del selector, F9-I09) y
  juego-sd-mega (F6-I26). La carga desde flash (carga_h, juego-mega)
  sigue siendo el respaldo.
