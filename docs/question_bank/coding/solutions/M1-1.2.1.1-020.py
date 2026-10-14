import sys


def are_connected(graph, device_a, device_b):
    return device_b in graph.get(device_a, [])


def main():
    lines = sys.stdin.read().split('\n')
    m = int(lines[0])
    graph = {}
    for i in range(m):
        a, b = lines[1 + i].split()
        # Undirected: a link lets both devices talk to each other.
        graph.setdefault(a, []).append(b)
        graph.setdefault(b, []).append(a)

    q = int(lines[1 + m])
    for i in range(q):
        a, b = lines[2 + m + i].split()
        print('True' if are_connected(graph, a, b) else 'False')


main()

# Non-linear: one device can link to many others (the hub to several sensors, and sensors to
# each other) - a many-to-many network, not a single "next" element as in a linear structure.
