// El juego (F6-I08/I10): el esqueleto real, el que ya no cambiara de forma
// cuando lleguen los motores, solo de contenido. El director manda el
// reloj (dirTick, sin bloquear el loop) y la entrada se atiende entre tick
// y tick (dirPulsar): el contrato del simulador (F6-I10). La pausa, la
// aceleracion y las rutas vienen del cartucho (Bloque 1); el GWC manda.
// El motor de estados ya es el real (F6-I11): el jugador y las rutas.
//
// Antes de jugar, la pantalla de comprobacion (F6-I14): el CRC primero y,
// si el cartucho valida, la resolucion y los botones contra el cartucho,
// la prueba de los botones uno a uno y el ajuste de velocidad. Start en
// la zona de ajuste lanza la partida con dirIniciar(0, compAjuste()).
// El fin de partida vuelve al ajuste por su cuenta: el director queda a
// la escucha del Start (F6-I12) y rearraanca con el ajuste conservado.

#include <Arduino.h>
#include <plataforma.h>
#include <grafico.h>
#include <comprobacion.h>
#include <tablas.h>
#include <director.h>

void setup() {
  Serial.begin(115200);
  pantallaIniciar();                 // primero la pantalla: la comprobacion
                                     // pide sus medidas ya con la rotacion
  bool ok = validarCartucho();       // deja cartuchoValidado (F6-I14)
  if (ok) ok = parsearCartucho();
  if (!ok) Serial.println(F("Cartucho no valido o no interpretable"));
                                     // en pantalla lo dice la comprobacion:
                                     // CRC MAL y no se avanza (F6-I14)
  mgIniciar();
  grafIniciar();
  meIniciar();
  compIniciar();                     // la pantalla previa decide si se juega

  // La serie del PRNG con la semilla estatica: la comparacion con el
  // simulador es el criterio de equivalencia de la pieza (F6-I10).
  // Despues, dirIniciar repone la semilla para la partida.
  Serial.print(F("PRNG aleatorio(10): "));
  for (uint8_t i = 0; i < 10; i++) {
    Serial.print(dirAleatorio(10));
    Serial.print(' ');
  }
  Serial.println();
}

void loop() {
  dirPulsar(botonesLeer());          // la entrada, como siempre
  if (!compListo()) { compTick(); return; }   // la pantalla de comprobacion

  static bool lanzada = false;
  if (!lanzada) {
    grafIniciar();                   // el fondo liso: borra los textos de la comprobacion (F6-I14)
    dirIniciar(0, compAjuste());     // Start en la zona de ajuste (F6-I14)
    lanzada = true;
    Serial.print(F("Pausa del cartucho: "));
    Serial.print(dirPausaVigente());
    Serial.println(F(" ms"));
  }
  dirTick();                         // el reloj: decide si toca, no bloquea

  // La cola la consume el motor de estados en cada tick (paso 1, F6-I11):
  // el contador sera 0 casi siempre; si algo queda sin consumir entre
  // dirPulsar y dirTick, se ve aqui.
  static uint8_t antes = 255;
  uint8_t pendientes = dirPendientes();
  if (pendientes != antes) {
    antes = pendientes;
    Serial.print(F("Pulsaciones en cola: "));
    Serial.println(pendientes);
  }
}
