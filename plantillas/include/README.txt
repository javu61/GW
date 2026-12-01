plantillas/include: los DATOS compartidos por los entornos del proyecto (F6-I03).
No son codigo y cambian con cada cartucho: los genera el Designer.

  gwc.h      el GWC completo como const uint8_t GWC[] PROGMEM (la via del .h,
             la recomendada para el Mega, F6-I02). Lo incluye UNICAMENTE el
             modulo de carga (F6-I08)
  gws.h      el setup del aparato (F6-I10): lo propio de cada placa por su
             lado (pines de botones, ID del shield, rotacion, pines SPI).
             Lo incluyen UNICAMENTE los ficheros de plataforma. PENDIENTE en
             el JS: que el boton Generar lo emita (F6-I10; hoy va a mano)
  config.h   lo del banco de medidas: PAUSA_MS y el tamano de las tablas
             (GWC_SPRITES_N, GWC_SEGMENTOS_N, F6-I06), y el nombre del
             cartucho (CARTUCHO_NOMBRE, F6-I14). El andamiaje de la
             Secuencia ya no vive aqui: el recorrido viene del Bloque 3 del
             cartucho, por enlaces (F6-I11). La ROTACION y el ID del shield
             tampoco: son de la maquina y van al gws.h (F6-I10)

Las CABECERAS de la base comun (F6-I08); solo declaran, la implementacion
va en las carpetas de src/ que cada entorno toma con build_src_filter:

  plataforma.h  lo que el codigo comun pide del entorno (iniciar pantalla,
                tamano, pantallaColor, ramLibre; botonesLeer desde F6-I10;
                pantallaTexto, botonesDefinidos, botonPuerto y botonTexto
                desde F6-I14)
  grafico.h     el motor grafico: grafIniciar/grafSegmento/grafPresentar;
                una implementacion por placa (F6-I08)
  carga.h       como llegan los bytes del cartucho (cargaTamano/cargaByte)
  tablas.h      las tablas montadas por el nucleo (F6-I06) y las funciones
                del nucleo y del motor de estados (F6-I11)
  director.h    el director: reloj, cola de pulsaciones, PRNG y rutas
                (F6-I10)
  comprobacion.h  la pantalla previa al juego (F6-I14): CRC, resolucion y
                botones contra el cartucho, prueba de botones y ajuste de
                velocidad
  gwc.gwc    el mismo GWC en binario (la via del GWC: data/ y uploadfs cuando
             lleguen los proyectos que lo leen)

Los entornos del projecto unico lo importan con:

  build_flags = -Iinclude

y el codigo hace #include <gwc.h>, #include <gws.h> y #include <config.h>
con nombres fijos, de modo que cambiar de cartucho o de aparato es
reemplazar estos ficheros y recompilar, sin tocar el codigo.

Estado inicial: cartucho Parachute, pantalla 320x240, 52 sprites,
54 segmentos, CRC #0A83# (el del Designer, #EE6F#, con el fondo retocado
a azul cielo para la prueba del Mega, F6-I09).

C:\Users\josea\AppData\Local\Temp\cccWf9Gz.ltrans0.ltrans.o: In function `main':
<artificial>:(.text.startup+0x77e): undefined reference to `estiloCartucho'
<artificial>:(.text.startup+0xd7c): undefined reference to `estiloCartucho'
collect2.exe: error: ld returned 1 exit status
*** [.pio\build\juego-mega\firmware.elf] Error 1