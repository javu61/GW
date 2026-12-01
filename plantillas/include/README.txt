plantillas/include: los DATOS del cartucho compartidos por los proyectos (F6-I03).
No son codigo y cambian con cada cartucho: los genera el Designer.

  gwc.h      el GWC completo como const uint8_t GWC[] PROGMEM (la via del .h,
             la recomendada para el Mega, F6-I02)
  config.h   lo que cambia de un cartucho a otro: la Secuencia (indices de
             segmento), TICKS, PAUSA_MS, la rotacion (ROTACION) y el tamano
             de las tablas (GWC_SPRITES_N, GWC_SEGMENTOS_N, F6-I06).
             El ID del shield del Mega ya no vive aqui: esta en la capa de
             plataforma del Mega (F6-I08)

Las CABECERAS de la base comun (F6-I08); solo declaran, la implementacion
va en las bibliotecas de ../comun que cada entorno toma en su lib_deps:

  plataforma.h  lo que el codigo comun pide del entorno (iniciar pantalla,
                tamano, pantallaColor, ramLibre)
  grafico.h     el motor grafico: grafIniciar/grafSegmento/grafPresentar;
                una implementacion por placa (F6-I08)
  carga.h       como llegan los bytes del cartucho (cargaTamano/cargaByte)
  tablas.h      las tablas montadas por el nucleo (F6-I06) y las funciones
                del nucleo y del motor de estados minimo
  gwc.gwc    el mismo GWC en binario (la via del GWC: data/ y uploadfs cuando
             lleguen los proyectos que lo leen)

Los proyectos lo importan desde su platformio.ini con:

  build_flags = -I../include

y el codigo hace #include <gwc.h> y #include <config.h> con nombres fijos,
de modo que cambiar de cartucho es reemplazar estos ficheros y recompilar,
sin tocar ningun proyecto.

Estado inicial: cartucho Parachute, pantalla 320x240, 52 sprites,
54 segmentos, CRC #EE6F# (generado por el Designer).
