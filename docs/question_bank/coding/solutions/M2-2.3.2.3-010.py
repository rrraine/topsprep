import re
import sys

INSERT = re.compile(r"^INSERT INTO Student VALUES \((\d+), '([^']*)', '([^']*)', (\d+)\)$")
UPDATE = re.compile(r'^UPDATE Student SET YearLevel = (\d+) WHERE StudentID = (\d+)$')
SELECT = re.compile(r'^SELECT \* FROM Student WHERE StudentID = (\d+)$')


def main():
    lines = sys.stdin.read().split('\n')
    t = int(lines[0])
    students = {}  # StudentID -> [StudentName, Program, YearLevel]
    for i in range(t):
        statement = lines[1 + i].strip()
        match = INSERT.match(statement)
        if match:
            student_id = int(match.group(1))
            if student_id in students:
                print('ERROR duplicate StudentID')
            else:
                students[student_id] = [match.group(2), match.group(3), int(match.group(4))]
                print('INSERTED')
            continue

        match = UPDATE.match(statement)
        if match:
            student_id = int(match.group(2))
            if student_id in students:
                students[student_id][2] = int(match.group(1))
                print('UPDATED 1')
            else:
                print('UPDATED 0')
            continue

        match = SELECT.match(statement)
        student_id = int(match.group(1))
        if student_id in students:
            name, program, year_level = students[student_id]
            print('%d|%s|%s|%d' % (student_id, name, program, year_level))
        else:
            print('NOT FOUND')


main()
