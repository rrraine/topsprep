import sys


def main():
    lines = sys.stdin.read().split('\n')
    pos = 0

    def read_table():
        nonlocal pos
        count = int(lines[pos])
        rows = []
        for i in range(count):
            key, value = lines[pos + 1 + i].split(' ', 1)
            rows.append((key, value))
        pos += 1 + count
        return rows

    student_name = dict(read_table())   # StudentID -> StudentName
    enrollments = read_table()          # (StudentID, CourseID), in input order
    course_name = dict(read_table())    # CourseID -> CourseName

    printed = False
    for student_id, course_id in enrollments:
        # INNER JOIN: keep only rows that match on both join keys.
        if student_id in student_name and course_id in course_name:
            print('%s - %s' % (student_name[student_id], course_name[course_id]))
            printed = True
    if not printed:
        print('NO RESULTS')


main()
