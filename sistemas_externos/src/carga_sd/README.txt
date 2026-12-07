carga_sd (F6-I08): la carga del cartucho binario GWC1 desde la SD del
shield (Mega) o de la particion de datos (ESP32). PENDIENTE: sin codigo.
Cuando llegue, implementara cargaTamano()/cargaByte() de carga.h; el
nucleo no cambiara ni una linea (F6-I08).

Particularidad del Mega (F6-I08): el shield comparte pines entre la
pantalla y la SD, no se pueden usar a la vez; el modulo tendra que
pedir el bus y devolverlo. El comun no se entera.
