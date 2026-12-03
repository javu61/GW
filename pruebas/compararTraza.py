#!/usr/bin/env python3
# compararTraza.py — F6-I16: la traza de equivalencia simulador/Mega.
# Compara la referencia del simulador (pruebas/traza_parachute.json, la
# genera el flujo de equivalenciaGWC.js con la semilla 6699) con el
# volcado del Mega (las lineas "t <bits>" que imprime el entorno
# traza-mega por la serie).
#
# USO:
#   python3 pruebas/compararTraza.py pruebas/traza_parachute.json volcado.txt
#
# El volcado puede ser la salida completa del monitor serie: solo cuentan
# las lineas "t <bits>" (numero de tick, espacio y 0/1 por segmento). Sale
# con 0 si las dos partidas son iguales tick a tick y con 1 si no.

import json
import re
import sys

LINEA = re.compile(r'^(\d+) ([01]+)$')


def volcado(ruta):
    ticks = []
    with open(ruta, encoding='utf-8', errors='replace') as f:
        for linea in f:
            m = LINEA.match(linea.strip())
            if m:
                ticks.append((int(m.group(1)), m.group(2)))
    return ticks


def main():
    if len(sys.argv) != 3:
        print('Uso: python3 compararTraza.py <referencia.json> <volcado.txt>')
        return 2
    ref = json.load(open(sys.argv[1], encoding='utf-8'))
    partida = ref['partida']
    mega = volcado(sys.argv[2])

    print('Referencia: %d ticks (semilla %s), %d segmentos.' %
          (len(partida), ref.get('semilla', '?'),
           len(partida[0]) if partida else 0))
    print('Mega: %d ticks.' % len(mega))

    fallos = 0
    esperados = list(range(len(partida)))
    if [t for t, _ in mega] != esperados:
        print('AVISO: los indices del volcado no son 0..%d seguidos.' %
              (len(partida) - 1))
        fallos += 1

    n = min(len(partida), len(mega))
    primera = -1
    for t in range(n):
        if mega[t][1] != partida[t]:
            primera = t
            break
    if primera >= 0:
        print('DIFIERE desde el tick %d:' % primera)
        print('  sim: %s' % partida[primera])
        print('  mega: %s' % mega[primera][1])
        for i, (a, b) in enumerate(zip(partida[primera], mega[primera][1])):
            if a != b:
                print('  primer segmento distinto: %d (sim=%s, mega=%s)' %
                      (i, a, b))
                break
        fallos += 1
    if len(partida) != len(mega):
        print('AVISO: longitudes distintas (%d simulador, %d Mega).' %
              (len(partida), len(mega)))
        fallos += 1

    if fallos == 0 and len(partida) > 0:
        print('IGUAL tick a tick: la partida del Mega equivale a la del simulador.')
        return 0
    print('TRAZA DISTINTA: revisa las diferencias de arriba.')
    return 1


if __name__ == '__main__':
    sys.exit(main())
