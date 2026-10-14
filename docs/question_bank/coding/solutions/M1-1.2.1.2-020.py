import sys
from collections import deque


def read_graph(lines):
    n = int(lines[0])
    graph = {}
    for i in range(n):
        parts = lines[1 + i].split()
        graph[parts[0]] = parts[1:]
    start = lines[1 + n].strip()
    return graph, start


def bfs(graph, start):
    # FIFO queue: substations are expanded in the order they were discovered, so every direct
    # neighbour of `start` is visited before any substation two links away.
    visited = {start}
    order = []
    queue = deque([start])
    while queue:
        node = queue.popleft()
        order.append(node)
        for neighbor in graph[node]:
            if neighbor not in visited:
                visited.add(neighbor)
                queue.append(neighbor)
    return order


def main():
    graph, start = read_graph(sys.stdin.read().split('\n'))
    print(' '.join(bfs(graph, start)))


main()
