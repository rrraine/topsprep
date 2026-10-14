import sys


class Node:
    def __init__(self, data):
        self.data = data
        self.next = None


def insert_after(node, value):
    # A linked (not sequential) structure keeps order in the `next` references, not in physical
    # position, so inserting only rewires two links: no other node is shifted or relocated.
    new_node = Node(value)
    new_node.next = node.next
    node.next = new_node


def main():
    lines = sys.stdin.read().split('\n')
    values = lines[0].split()
    head = Node(values[0])
    tail = head
    for value in values[1:]:
        tail.next = Node(value)
        tail = tail.next

    q = int(lines[1])
    for i in range(q):
        position, value = lines[2 + i].split()
        node = head
        for _ in range(int(position)):
            node = node.next
        insert_after(node, value)

    result = []
    node = head
    while node is not None:
        result.append(node.data)
        node = node.next
    print(' '.join(result))


main()
