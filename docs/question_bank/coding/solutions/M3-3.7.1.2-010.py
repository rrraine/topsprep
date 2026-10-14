import sys

MODULUS = 1000000007


def hash_password(salt, password):
    h = 0
    for ch in salt + password:
        h = (h * 31 + ord(ch)) % MODULUS
    return h


def login(users, username, password):
    # The username is only ever used as a lookup key (like a parameterized query's bound
    # value), never pasted into a query, so text like ' OR '1'='1 is just an unknown name.
    record = users.get(username)
    if record is None:
        return False  # same answer as a wrong password: never reveal whether the user exists
    salt, stored_hash = record
    return hash_password(salt, password) == stored_hash


def main():
    lines = sys.stdin.read().split('\n')
    n = int(lines[0])
    users = {}
    for i in range(n):
        username, salt, stored_hash = lines[1 + i].split()
        users[username] = (salt, int(stored_hash))

    q = int(lines[1 + n])
    for i in range(q):
        username = lines[2 + n + 2 * i]
        password = lines[3 + n + 2 * i]
        print('True' if login(users, username, password) else 'False')


main()
