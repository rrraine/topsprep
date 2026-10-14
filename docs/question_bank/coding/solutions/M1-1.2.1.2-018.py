import sys

PAIRS = {')': '(', ']': '[', '}': '{'}


def is_balanced(expression):
    stack = []
    for char in expression:
        if char in '([{':
            stack.append(char)
        elif char in PAIRS:
            # LIFO: the most recently opened symbol must be the next one closed.
            if not stack or stack.pop() != PAIRS[char]:
                return False
    return len(stack) == 0


def main():
    lines = sys.stdin.read().split('\n')
    t = int(lines[0])
    for i in range(t):
        expression = lines[1 + i] if 1 + i < len(lines) else ''
        print('True' if is_balanced(expression) else 'False')


main()
