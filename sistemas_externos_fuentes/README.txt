sistemas_externos_fuentes: aqui se descomprimen los paquetes ZIP que
genera el Designer (pestaña Generador) para compilarlos tal cual con
PlatformIO (pio run -e <entorno> -t upload). El repositorio no guarda
su contenido: es material de trabajo por cartucho.

Al compilar con compilar.bat o compilar-cargar.bat, el .hex queda en el
directorio binarios del propio paquete (y el data/gwc.gwc como juego.gwc
si la via es la SD). Para subir un binario ya compilado sin fuentes:
sistemas_externos/elegirYsubir.bat (F6-I27).
