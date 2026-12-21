// version.h (F6-I26): la version del PROGRAMA, para confirmar por el
// serie (y en la pantalla de arranque) que el aparato lleva lo que
// creemos. El numero de build es MANUAL: se sube aqui cada vez que cambia
// el codigo del sistema externo (no el cartucho). El historial de lo que
// era cada build vive en sistemas_externos/Builds.md. La via del cartucho
// (h / sd / f) NO se escribe: la declara el propio modulo de carga (cargaVia,
// carga.h), asi nunca puede quedar desactualizada.
// SE USA EN: nucleo/comprobacion.cpp (pantalla de arranque) y los main
// (saludo por el serie).

#ifndef VERSION_H
#define VERSION_H

#define GW_BUILD 9
#define GW_PARTITION_SCHEME 1

#endif  // VERSION_H
