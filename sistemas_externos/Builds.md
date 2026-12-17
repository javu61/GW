# Builds del sistema externo

El numero de build vive en `include/version.h` (`GW_BUILD`) y es MANUAL: se
sube cada vez que cambia el codigo del sistema externo (no el cartucho). El
aparato lo muestra al arrancar por el serie (`GW build N via h|sd`) y en la
pantalla de arranque, para confirmar que lleva la version correcta. Este
fichero es el historial de lo que era cada build; no viaja en los ZIP.

| Build | Fecha      | Que era                                                        |
|------:|------------|----------------------------------------------------------------|
| 1     | 2026 12 10 | La version por el serie y en pantalla (F6-I26); via h y via SD |
| 2     | 2026 12 12 | Fase 8: fix de cargaByte (pgm_read_ptr) y el fondo en el ESP32 (F8-I02/I04); los .bat copian el firmware.bin del ESP32 |
| 3     | 2026 12 16 | Fase 9: el selector en el Mega (F9-I07), banco prueba_selector_mega; el retrato del GWP sin buffer propio y con tandas de 40 px; RAM libre por el serie |
| 4     | 2026 12 16 | Fase 9: segunda prueba real del selector — la cache de sprites (1024 B) no se usa en la lista y reventaba el stack; GWC_CACHE_TAM 256 en el banco, paso a paso de la eleccion por el serie, ramVigilar en el retrato |
| 5     | 2026 12 16 | Fase 9: fix del retrato - TAM_GWP esperaba 30739 (solo retrato) y el GWP del PC lleva retrato + portada (184344 exactos); por eso todos decian SIN PORTADA teniendo pareja |
| 6     | 2026 12 16 | Fase 9: diagnostico del retrato por el serie - el emparejamiento del GWP cuenta lo que ve (.gwp en la raiz, pareja buscada, tamano y cabecera en hex) |
| 7     | 2026 12 16 | Fase 9: fix del desbordamiento de TAM_GWP - en el AVR el int es de 16 bits y 320x240x2 se trunca (esperaba 4294955032); aritmetica (uint32_t) en los tamanos del GWP |
| 8     | 2026 12 16 | Fase 9: el retrato del GWP pasa a llamarse miniatura (codigo del banco, PC y LaTeX renombrados: cargaSdMiniatura*, pintarMiniatura, GWP_MINIATURA, TAM_MINIATURA); el serie dice "miniatura de X pintada en N ms" |
| 9     | 2026 12 17 | Fase 9: fix del fin por VIDA - sin iconos de vida declarados la familia esta vacia y la partida terminaba en el primer tick (el mecanismo muerte ya exigia familia); mismo guard en estados.cpp que en el motor del PC |
