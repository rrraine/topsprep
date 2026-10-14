import re
import sys

# The valid call sequence for each kind of socket program. `*` = any number of data calls.
PATTERNS = [
    ('TCP server', re.compile(r'^socket:STREAM bind listen accept( (recv|send|sendall))* close$')),
    ('TCP client', re.compile(r'^socket:STREAM connect( (recv|send|sendall))* close$')),
    ('UDP server', re.compile(r'^socket:DGRAM bind( (recvfrom|sendto))* close$')),
    ('UDP client', re.compile(r'^socket:DGRAM( (recvfrom|sendto))* close$')),
]


def classify(calls):
    sequence = ' '.join(calls.split())
    for name, pattern in PATTERNS:
        if pattern.match(sequence):
            return name
    return 'INVALID'


def main():
    lines = sys.stdin.read().split('\n')
    t = int(lines[0])
    for i in range(t):
        print(classify(lines[1 + i]))


main()
