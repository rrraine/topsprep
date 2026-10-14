import sys


def prim_mst(graph, start):
    visited = {start}
    mst_edges = []
    total_weight = 0
    all_vertices = set(graph.keys())
    while visited != all_vertices:
        candidates = []
        for v in visited:
            for neighbor, weight in graph[v]:
                if neighbor not in visited:
                    candidates.append((weight, v, neighbor))
        # Smallest weight wins; ties go to the alphabetically first (tree vertex, new vertex).
        weight, v1, v2 = min(candidates)
        visited.add(v2)
        mst_edges.append((v1, v2, weight))
        total_weight += weight
    return mst_edges, total_weight


def main():
    lines = sys.stdin.read().split('\n')
    vertices = lines[0].split()
    m = int(lines[1])
    graph = {v: [] for v in vertices}
    for i in range(m):
        v1, v2, w = lines[2 + i].split()
        graph[v1].append((v2, int(w)))
        graph[v2].append((v1, int(w)))
    start = lines[2 + m].strip()

    mst_edges, total = prim_mst(graph, start)
    for v1, v2, w in mst_edges:
        print(v1, v2, w)
    print('Total:', total)


main()
