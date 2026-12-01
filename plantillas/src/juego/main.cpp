// Plantilla juego (F6-I08): el juego completo. PENDIENTE de los motores
// traducidos (F6-I09 y siguientes): por ahora, un latido que comprueba que
// la estructura compila y arranca en las dos placas.

#include <Arduino.h>
#include <plataforma.h>
#include <grafico.h>

void setup() {
  Serial.begin(115200);
  pantallaIniciar();
  grafIniciar();
  Serial.println(F("Plantilla juego: pendiente de los motores (F6-I09 y siguientes)."));
}

void loop() {
  delay(1000);
  Serial.println(F("latido"));
}
