import sys


def is_integer(text):
    digits = text[1:] if text.startswith('-') else text
    return digits.isdigit()


def main():
    lines = sys.stdin.read().split('\n')
    t = int(lines[0])
    course_ids = set()
    course_codes = set()
    for i in range(t):
        course_id, course_code, course_name, units = lines[1 + i].split(',')
        # Constraints are checked in this order; the first one that fails is reported.
        if course_id == '':
            print('REJECT CourseID is NULL')
        elif not is_integer(course_id):
            print('REJECT CourseID is not an integer')
        elif int(course_id) in course_ids:
            print('REJECT duplicate CourseID')
        elif course_code == '':
            print('REJECT CourseCode is NULL')
        elif course_code in course_codes:
            print('REJECT duplicate CourseCode')
        elif course_name == '':
            print('REJECT CourseName is NULL')
        elif units != '' and not is_integer(units):
            print('REJECT Units is not an integer')
        else:
            course_ids.add(int(course_id))
            course_codes.add(course_code)
            print('ACCEPT')


main()
