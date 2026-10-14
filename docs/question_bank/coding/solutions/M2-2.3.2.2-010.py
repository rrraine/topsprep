import re
import sys

GRANT_PATTERN = re.compile(r'^\s*GRANT\s+(.+?)\s+ON\s+(\S+)\s+TO\s+(.+?)\s*;?\s*$', re.IGNORECASE)


def main():
    lines = sys.stdin.read().split('\n')
    g = int(lines[0])
    granted = set()  # (user, PRIVILEGE, table)
    for i in range(g):
        match = GRANT_PATTERN.match(lines[1 + i])
        privileges = [p.strip().upper() for p in match.group(1).split(',')]
        table = match.group(2)
        users = [u.strip() for u in match.group(3).split(',')]
        for user in users:
            for privilege in privileges:
                granted.add((user, privilege, table))

    q = int(lines[1 + g])
    for i in range(q):
        user, privilege, table = lines[2 + g + i].split()
        # Least privilege: anything not explicitly granted is denied.
        print('ALLOW' if (user, privilege.upper(), table) in granted else 'DENY')


main()
