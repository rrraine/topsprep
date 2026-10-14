import sys

UNIT_PRICE = 100
# Price multiplier per customer type; any other type pays full price.
DISCOUNT_MULTIPLIERS = {1: 0.9, 2: 0.8}
NO_DISCOUNT = 1.0


def price(customer_type, quantity):
    return quantity * UNIT_PRICE * DISCOUNT_MULTIPLIERS.get(customer_type, NO_DISCOUNT)


def main():
    lines = sys.stdin.read().split('\n')
    t = int(lines[0])
    for i in range(t):
        customer_type, quantity = lines[1 + i].split()
        print('%.2f' % price(int(customer_type), int(quantity)))


main()
