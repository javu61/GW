// El banco de pruebas del selector real en el Mega (F9-I09), entorno
// SE USA EN: solo el entorno prueba_selector_mega.
// prueba_selector_mega: la lista de la SD SIN validar (solo el nombre del
// principio de cada fichero, la regla del capitulo: el CRC se verifica AL
// CARGAR), la eleccion con los botones, la carga por carga_sd y el juego
// entero detras. Es la copia de juego/main.cpp con el selector provisional
// (F6-I16) sustituido por la lista; pantallaArranque, jugar(), juego() y
// pantallaFin no cambian. Cuando la prueba del aparato valide el conjunto,
// el selector se lleva a juego-sd-mega y este entorno desaparece.
//
// La pantalla (320x240 apaisada): lista de nombres a la izquierda (columna
// de 150 px) y la MINIATURA del GWP companero a la derecha (160x96, RGB565,
// en streaming desde la tarjeta, SIN retenerlo en RAM); si no hay pareja
// o no vale, el nombre del fichero en su sitio. La pintura de la miniatura se
// mide por el serie: con la medida se decide (paso 4 del plan) si la
// lista lleva imagenes o se queda en texto.
//
// Los botones (gws.h): IZQ (0) sube, DER (4) baja, Start (6) elige y
// Select (8) re-explora la tarjeta. En partida mandan los del cartucho,
// como siempre; R (8) en el fin de partida vuelve a la lista (F6-I16).

#include <Arduino.h>
#include <string.h>
#include <carga.h>
#include <version.h>
#include <plataforma.h>
#include <grafico.h>
#include <comprobacion.h>
#include <tablas.h>
#include <director.h>

// La lista del selector (F9-I09): corta por RAM, como acepta el diseño.
#define LISTA_MAX 8
#define LISTA_X        4
#define LISTA_ANCHO  150
#define LISTA_Y       36
#define LISTA_PASO    20
#define MINIATURA_X    160
#define MINIATURA_Y    72            // (240 - 96) / 2: centrado

static char ficheros[LISTA_MAX][14];
static char juegos[LISTA_MAX][13];
static uint8_t nFicheros = 0;
static int8_t marcado = 0;

static const uint16_t COL_FONDO  = 0;      // negro: la lista es del selector,
static const uint16_t COL_TEXTO  = 0;      // no del cartucho (el color llega
                                           // despues, al validar)
static uint16_t colTexto, colResalte;

// El minimo historico de RAM libre (F6-I09): la medida instantanea depende
// de lo profunda que sea la pila en ese instante; el MINIMO visto es el que
// diagnostica un desbordamiento (si el stack toca fondo, baja hasta el
// desastre). Se vigila en cada vuelta del selector y de la partida: solo
// escribe por el serie cuando aparece un minimo nuevo.
static uint32_t ramMinima = 0xFFFFFFFFUL;
/**
 * Vigila la RAM libre: la escribe por el serie cuando aparece un mínimo nuevo.
 */
static void ramVigilar() {
  uint32_t libre = ramLibre();
  if (libre < ramMinima) {
    ramMinima = libre;
    Serial.print(F("Selector: RAM libre MINIMA "));
    Serial.println(ramMinima);
  }
}

// La tanda de la miniatura: 40 pixeles (80 bytes); cada linea de 160 se vuelca
// en 4 trozos. La RAM del Mega llega justa con la SD (el juego estaba al
// 87.5% antes del selector): nada de buffers grandes, ni estaticos ni en
// el stack.
#define MINIATURA_TANDA 40
static uint16_t tandaMiniatura[MINIATURA_TANDA];

/**
 * El fin de partida (F6-I15), igual que en juego/main.cpp: A (6) repite y
 * R (8) vuelve a la lista.
 */
static bool pantallaFin() {
  pantallaTexto((int16_t)((pantallaAncho() - 3 * 6 * PANTALLA_TAM_TEXTO) / 2),
                (int16_t)(pantallaAlto() - 8 * PANTALLA_TAM_TEXTO - 8),
                "FIN", colTexto);
  for (;;) {
    dirPulsar(botonesLeer());
    while (dirHayPulsacion()) {
      uint8_t b = dirDesencolar();
      if (b == 8) return true;           // R: a la lista (F6-I16)
      if (b == 6) return false;          // A: otra partida
    }
    yield();
  }
}

/**
 * La partida (F6-I15), igual que en juego/main.cpp: el orden fijo del CLS.
 */
static void jugar() {
  Serial.println(F("Comienza el juego"));
  dirIniciar(0, ajusteVigente());
  grafIniciar();
  meIniciar();
  mgPresentar();
  grafPresentar();
  Serial.print(F("Pausa del cartucho: "));
  Serial.print(dirPausaVigente());
  Serial.println(F(" ms"));
  while (!meTerminada()) {
    dirPulsar(botonesLeer());
    dirTick();
    ramVigilar();                 // el minimo, en cada tick de la partida
    yield();
  }
}

/**
 * El bucle de las partidas del cartucho elegido (F6-I15): R en el fin
 * devuelve el control a la lista.
 */
static void juego() {
  for (;;) {
    if (pantallaArranque() == SALIR) return;
    jugar();
    if (pantallaFin()) return;
  }
}

/**
 * El nombre que se pinta: el del Bloque 0 si el cartucho lo declara; si
 * no, el del fichero (la lista es de lo que hay).
 */
static const char* nombreDe(uint8_t i) {
  if (juegos[i][0]) return juegos[i];
  return ficheros[i];
}

/**
 * La base del nombre del fichero (sin .gwc), para buscar el GWP.
 */
static const char* baseDe(uint8_t i) {
  static char base[14];
  strncpy(base, ficheros[i], sizeof(base) - 1);
  base[sizeof(base) - 1] = 0;
  char* punto = strchr(base, '.');
  if (punto) *punto = 0;
  return base;
}

/**
 * La miniatura del cartucho marcado (F9-I04): el GWP companero pintado en
 * streaming, fila a fila, sin retener la imagen. Mide el vuelco por el
 * serie: es la medida con la que se decide el paso 4 del plan.
 */
static void pintarMiniatura(uint8_t i) {
  pantallaRect(MINIATURA_X, 0, (int16_t)(pantallaAncho() - MINIATURA_X),
               (int16_t)pantallaAlto(), COL_FONDO);
  unsigned long t0 = millis();
  bool vale = cargaSdMiniaturaAbrir(ficheros[i], juegos[i]);
  ramVigilar();                    // abrir el GWP es la llamada profunda
  uint16_t y = 0;
  if (vale) {
    bool entera = true;
    while (y < 96 && entera) {
      for (uint8_t t = 0; t < 160 / MINIATURA_TANDA && entera; t++) {
        if (cargaSdMiniaturaFila(tandaMiniatura, MINIATURA_TANDA) == MINIATURA_TANDA)
          pantallaPixeles((int16_t)(MINIATURA_X + t * MINIATURA_TANDA),
                          (int16_t)(MINIATURA_Y + y), MINIATURA_TANDA, 1,
                          tandaMiniatura);
        else
          entera = false;
      }
      if (entera) y++;
    }
    cargaSdMiniaturaCerrar();
  }
  ramVigilar();
  unsigned long tardo = millis() - t0;
  if (y == 96) {
    pantallaTexto((int16_t)(MINIATURA_X + 4),
                  (int16_t)(MINIATURA_Y + 96 + 8), nombreDe(i), colTexto);
    Serial.print(F("Selector: miniatura de "));
    Serial.print(nombreDe(i));
    Serial.print(F(" pintada en "));
    Serial.print(tardo);
    Serial.println(F(" ms"));
  } else {
    pantallaTexto((int16_t)(MINIATURA_X + 4), (int16_t)(MINIATURA_Y + 40),
                  baseDe(i), colTexto);
    pantallaTexto((int16_t)(MINIATURA_X + 4), (int16_t)(MINIATURA_Y + 64),
                  "SIN PORTADA", colTexto);
    Serial.print(F("Selector: sin miniatura para "));
    Serial.print(nombreDe(i));
    Serial.print(F(" (fichero "));
    Serial.print(ficheros[i]);
    Serial.println(F(")"));
  }
}

/**
 * Repinta la lista entera: el marcado invertido (rectangulo + texto en
 * su color), los demas en texto liso.
 */
static void pintarLista() {
  pantallaRect(LISTA_X, LISTA_Y - 4, LISTA_ANCHO,
               (int16_t)(LISTA_PASO * LISTA_MAX + 8), COL_FONDO);
  for (uint8_t i = 0; i < nFicheros; i++) {
    int16_t y = (int16_t)(LISTA_Y + i * LISTA_PASO);
    if ((int8_t)i == marcado) {
      pantallaRect(LISTA_X, (int16_t)(y - 2), LISTA_ANCHO, LISTA_PASO - 2,
                   colResalte);
      pantallaTexto((int16_t)(LISTA_X + 2), y, nombreDe(i), COL_FONDO);
    } else {
      pantallaTexto((int16_t)(LISTA_X + 2), y, nombreDe(i), colTexto);
    }
  }
}

/**
 * La pantalla de aviso (sin tarjeta, sin cartuchos, carga no valida):
 * espera una tecla, y esa tecla se come (no arrastra a la lista).
 */
static void aviso(const char* linea1, const char* linea2) {
  pantallaRect(0, 0, (int16_t)pantallaAncho(), (int16_t)pantallaAlto(), COL_FONDO);
  pantallaTexto(8, 24, linea1, colTexto);
  if (linea2) pantallaTexto(8, 48, linea2, colTexto);
  Serial.print(F("Selector: "));
  Serial.println(linea1);
  while (!dirHayPulsacion()) {
    dirPulsar(botonesLeer());
    yield();
  }
  while (dirHayPulsacion()) dirDesencolar();
}

/**
 * Explora la tarjeta y pinta la lista y la miniatura del marcado. SIN CRC:
 * la lista saca lo que hay y el nombre de cada fichero.
 */
static void explorar() {
  nFicheros = cargaSdListar(ficheros, juegos, LISTA_MAX);
  marcado = (nFicheros > 0) ? 0 : -1;
  Serial.print(F("Selector: "));
  Serial.print(nFicheros);
  Serial.print(F(" cartuchos, RAM libre "));
  Serial.println(ramLibre());
  ramVigilar();
  if (nFicheros == 0) {
    aviso("SD sin cartuchos", "Pon tarjetas .gwc en la raiz");
    return;
  }
  pantallaRect(0, 0, (int16_t)pantallaAncho(), (int16_t)pantallaAlto(), COL_FONDO);
  pantallaTexto(4, 8, "SELECTOR", colTexto);
  pintarLista();
  pintarMiniatura((uint8_t)marcado);
}

/**
 * La eleccion: la lista hasta que Start elige y la validacion completa
 * (AL CARGAR, con el CRC) la acepta. true = hay cartucho validado y
 * parseado; el juego va detras.
 */
static bool elegirCartucho() {
  Serial.println(F("Selector"));
  explorar();
  for (;;) {
    ramVigilar();
    dirPulsar(botonesLeer());
    while (dirHayPulsacion()) {
      uint8_t b = dirDesencolar();
      if (nFicheros == 0) {
        if (b == 8) explorar();          // Select re-explora la tarjeta
        break;
      }
      if (b == 0) {                      // IZQ: arriba (con vuelta)
        marcado = (int8_t)((marcado + nFicheros - 1) % nFicheros);
        pintarLista();
        pintarMiniatura((uint8_t)marcado);
      } else if (b == 4) {               // DER: abajo (con vuelta)
        marcado = (int8_t)((marcado + 1) % nFicheros);
        pintarLista();
        pintarMiniatura((uint8_t)marcado);
      } else if (b == 8) {               // Select: re-explora
        explorar();
        break;
      } else if (b == 6) {               // Start: elegir
        Serial.print(F("Selector: elijo "));
        Serial.println(ficheros[marcado]);
        if (!cargaSdAbrir(ficheros[marcado])) {
          aviso("No se pudo abrir el fichero", ficheros[marcado]);
          explorar();
          break;
        }
        Serial.print(F("Selector: abierto, RAM libre "));
        Serial.println(ramLibre());
        Serial.flush();
        bool ok = validarCartucho();     // AQUI el CRC: al cargar, no en la lista
        Serial.print(F("Selector: validado, RAM libre "));
        Serial.println(ramLibre());
        Serial.flush();
        if (ok) ok = parsearCartucho();
        Serial.print(F("Selector: parseado, RAM libre "));
        Serial.println(ramLibre());
        Serial.flush();
        ramVigilar();                    // las tablas ya montadas
        if (!ok) {
          aviso("Cartucho no valido", ficheros[marcado]);
          explorar();
          break;
        }
        return true;
      }
    }
    yield();
  }
}

/**
 * Inicia el serie y la pantalla, prueba los botones del aparato (una vez), imprime la serie del
 * PRNG y la RAM libre, y fija los colores de la lista.
 */
void setup() {
  Serial.begin(115200);
  Serial.print(F("GW build "));
  Serial.print(GW_BUILD);
  Serial.print(F(" via "));
  Serial.println(cargaVia());
  Serial.println(F("Inicio"));
  pantallaIniciar();
  Serial.println(F("Prueba teclas"));
  pruebaBotones();

  Serial.print(F("PRNG aleatorio(10): "));
  for (uint8_t i = 0; i < 10; i++) {
    Serial.print(dirAleatorio(10));
    Serial.print(' ');
  }
  Serial.println();
  Serial.print(F("Selector: RAM libre al arranque "));
  Serial.println(ramLibre());
  ramVigilar();

  colTexto = pantallaColor(255, 255, 255);   // la lista, sobre negro
  colResalte = pantallaColor(255, 255, 255); // el marcado: rectangulo claro,
                                             // texto negro encima
}

/**
 * Repite el selector con la lista de la SD y el juego del cartucho elegido.
 */
void loop() {
  if (elegirCartucho()) juego();       // la lista, y detras las partidas
}
