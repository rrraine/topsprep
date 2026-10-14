import sys


def selection_sort(arr, on_pass):
    n = len(arr)
    for last in range(n - 1, 0, -1):
        # Find the largest value in arr[0..last] and swap it into position `last`.
        max_index = 0
        for i in range(1, last + 1):
            if arr[i] > arr[max_index]:
                max_index = i
        arr[max_index], arr[last] = arr[last], arr[max_index]
        on_pass(arr)
    return arr


def main():
    lines = sys.stdin.read().split('\n')
    n = int(lines[0])
    arr = [int(x) for x in lines[1].split()]

    def show(a):
        print(' '.join(str(x) for x in a))

    if n == 1:
        show(arr)
    else:
        selection_sort(arr, show)


main()
