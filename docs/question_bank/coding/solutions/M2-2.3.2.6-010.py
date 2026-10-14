import sys


def main():
    lines = sys.stdin.read().split('\n')
    n = int(lines[0])
    students = []
    for i in range(n):
        student_id, name, program, year_level = lines[1 + i].split(',')
        students.append((student_id, name, program, int(year_level)))

    # Inner query: SELECT AVG(YearLevel) FROM Student
    average = sum(s[3] for s in students) / n
    # Outer query: WHERE YearLevel > (inner result)
    result = [s for s in students if s[3] > average]

    if not result:
        print('NO RESULTS')
    for student_id, name, _program, _year_level in result:
        print('%s,%s' % (student_id, name))


main()
