import sys


def main():
    lines = sys.stdin.read().split('\n')
    n = int(lines[0])
    grades_by_program = {}
    total = 0
    for i in range(n):
        _student_id, program, grade = lines[1 + i].split()
        grade = int(grade)
        total += grade
        grades_by_program.setdefault(program, []).append(grade)

    print('COUNT %d' % n)                  # SELECT COUNT(*) FROM StudentGrades
    print('AVG %.2f' % (total / n))        # SELECT AVG(Grade) FROM StudentGrades
    for program in sorted(grades_by_program):  # ... GROUP BY Program
        grades = grades_by_program[program]
        print('%s %.2f' % (program, sum(grades) / len(grades)))


main()
