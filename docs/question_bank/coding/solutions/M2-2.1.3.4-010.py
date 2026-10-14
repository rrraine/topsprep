import sys

CATEGORY_BY_KEYWORD = {
    'CREATE': 'DDL', 'ALTER': 'DDL', 'DROP': 'DDL', 'TRUNCATE': 'DDL', 'RENAME': 'DDL',
    'SELECT': 'DML', 'INSERT': 'DML', 'UPDATE': 'DML', 'DELETE': 'DML', 'MERGE': 'DML',
    'GRANT': 'DCL', 'REVOKE': 'DCL',
    'COMMIT': 'TCL', 'ROLLBACK': 'TCL', 'SAVEPOINT': 'TCL',
}


def classify(statement):
    # The keyword is the first run of letters after any leading spaces, so `CREATE(` and
    # `COMMIT;` still read as CREATE and COMMIT. Keywords are case-insensitive.
    text = statement.lstrip()
    end = 0
    while end < len(text) and text[end].isalpha():
        end += 1
    return CATEGORY_BY_KEYWORD.get(text[:end].upper(), 'UNKNOWN')


def main():
    lines = sys.stdin.read().split('\n')
    t = int(lines[0])
    for i in range(t):
        print(classify(lines[1 + i]))


main()
