sistemas_externos_binarios: esta carpeta ya no se usa de forma automatica
(F6-I27). Los binarios compilados quedan ahora en el directorio binarios que
se crea junto al .bat que compila: dentro de cada paquete descomprimido, o en
sistemas_externos/binarios en el repo.

Se puede seguir usando esta carpeta como estante manual de .hex: mover a ella
los binarios y pasarla como parametro a elegirYsubir.bat, por ejemplo:
  elegirYsubir.bat ..\sistemas_externos_binarios
