import sys

PAIRS = {')': '(', ']': '[', '}': '{'}


def balanced(s):
    stack = []
    for ch in s:
        if ch in '([{':
            stack.append(ch)
        elif ch in PAIRS:
            if not stack or stack.pop() != PAIRS[ch]:
                return False
    return not stack


def main():
    lines = sys.stdin.read().split('\n')
    t = int(lines[0])
    for i in range(t):
        s = lines[1 + i] if 1 + i < len(lines) else ''
        print('true' if balanced(s) else 'false')


main()
