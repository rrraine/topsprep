import sys


def kruskal_mst(vertices, edges):
    parent = {v: v for v in vertices}

    def find(v):
        while parent[v] != v:
            v = parent[v]
        return v

    def union(v1, v2):
        r1, r2 = find(v1), find(v2)
        if r1 == r2:
            return False  # same component already: this edge would close a cycle
        parent[r1] = r2
        return True

    mst_edges = []
    total_weight = 0
    # sorted() is stable, so equal-weight edges keep their input order.
    for v1, v2, weight in sorted(edges, key=lambda e: e[2]):
        if union(v1, v2):
            mst_edges.append((v1, v2, weight))
            total_weight += weight
    return mst_edges, total_weight


def main():
    lines = sys.stdin.read().split('\n')
    vertices = lines[0].split()
    m = int(lines[1])
    edges = []
    for i in range(m):
        v1, v2, w = lines[2 + i].split()
        edges.append((v1, v2, int(w)))

    mst_edges, total = kruskal_mst(vertices, edges)
    for v1, v2, w in mst_edges:
        print(v1, v2, w)
    print('Total:', total)


main()
