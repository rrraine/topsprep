import sys
from collections import deque


def plan_network(towers, links):
    graph = {t: [] for t in towers}
    for t1, t2, _ in links:
        graph[t1].append(t2)
        graph[t2].append(t1)

    # Step 1: connectivity check - BFS from an arbitrary tower must reach every tower.
    start = towers[0]
    visited = {start}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        for neighbor in graph[node]:
            if neighbor not in visited:
                visited.add(neighbor)
                queue.append(neighbor)
    if len(visited) != len(towers):
        return {'connected': False, 'mst_edges': [], 'total_cost': None}

    # Step 2: Kruskal's algorithm - only runs once the network is known to be connected.
    parent = {t: t for t in towers}

    def find(t):
        while parent[t] != t:
            t = parent[t]
        return t

    mst_edges = []
    total_cost = 0
    for t1, t2, cost in sorted(links, key=lambda link: link[2]):
        r1, r2 = find(t1), find(t2)
        if r1 != r2:
            parent[r1] = r2
            mst_edges.append((t1, t2, cost))
            total_cost += cost
    return {'connected': True, 'mst_edges': mst_edges, 'total_cost': total_cost}


def main():
    lines = sys.stdin.read().split('\n')
    towers = lines[0].split()
    m = int(lines[1])
    links = []
    for i in range(m):
        t1, t2, cost = lines[2 + i].split()
        links.append((t1, t2, int(cost)))

    result = plan_network(towers, links)
    print('Connected:', result['connected'])
    if result['connected']:
        for t1, t2, cost in result['mst_edges']:
            print(t1, t2, cost)
        print('Total cost:', result['total_cost'])


main()
