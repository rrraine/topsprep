import sys


def read_graph(lines):
    n = int(lines[0])
    graph = {}
    for i in range(n):
        parts = lines[1 + i].split()
        graph[parts[0]] = parts[1:]
    start = lines[1 + n].strip()
    return graph, start


def dfs(graph, start):
    # LIFO stack: the most recently pushed (deepest) neighbour is explored next, which is
    # what produces depth-first backtracking.
    stack = [start]
    visited = []
    while stack:
        node = stack.pop()
        if node in visited:
            continue
        visited.append(node)
        for neighbor in graph[node]:
            if neighbor not in visited:
                stack.append(neighbor)
    return visited


def main():
    graph, start = read_graph(sys.stdin.read().split('\n'))
    print(' '.join(dfs(graph, start)))


main()
