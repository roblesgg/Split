#!/usr/bin/env bash
# De "2.4.3" y una vuelta (0 a 99) al número que usa Android, que solo puede subir.
IFS=. read -r a b c <<< "$1"; echo $(( a * 1000000 + b * 10000 + c * 100 + ${2:-0} % 100 ))
