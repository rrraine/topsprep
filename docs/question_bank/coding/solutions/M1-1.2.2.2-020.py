import sys


def binary_search(arr, target):
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1


# Average-case time complexity: O(log2 n) - each comparison halves the remaining range.


def main():
    lines = sys.stdin.read().split('\n')
    n = int(lines[0])
    arr = [int(x) for x in lines[1].split()] if n > 0 else []
    q = int(lines[2])
    for i in range(q):
        print(binary_search(arr, int(lines[3 + i])))


main()
