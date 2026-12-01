import { checkGraph, graph, sequence, type GEdge, type GNode } from './diagram-kit.js';

export interface Spec {
  practicalKind: string;
  topicCode: string;
  criticalThinkingScore: 40 | 60 | 80 | 100;
  question: string;
  modelDiagramXml: string;
}

/** Problems found while building (dangling edges, overlapping shapes); the builder prints them. */
export const problems: string[] = [];

export function spec(
  practicalKind: string,
  topicCode: string,
  criticalThinkingScore: 40 | 60 | 80 | 100,
  question: string,
  modelDiagramXml: string,
): Spec {
  return { practicalKind, topicCode, criticalThinkingScore, question, modelDiagramXml };
}

/** Builds a graph and records any layout problems under `name`. */
export function build(name: string, nodes: GNode[], edges: GEdge[]): string {
  problems.push(...checkGraph(name, nodes, edges));
  return graph(nodes, edges);
}

const OOA = '1.4.1.2'; // Object-Oriented Analysis and the Modeling Concept
const UMLT = '1.4.2.6'; // Static Modeling and Dynamic Modeling

const actor = (id: string, text: string, col: number, row: number): GNode => ({
  id,
  kind: 'actor',
  text,
  col,
  row,
});
const uc = (id: string, text: string, col: number, row: number): GNode => ({
  id,
  kind: 'usecase',
  text,
  col,
  row,
});
const frame = (text: string, h: number): GNode => ({
  id: 'sys',
  kind: 'frame',
  text,
  x: 190,
  y: 0,
  w: 620,
  h,
});
const line = (from: string, to: string): GEdge => ({ from, to, style: 'line' });
const inc = (from: string, to: string): GEdge => ({ from, to, style: 'include' });
const ext = (from: string, to: string): GEdge => ({ from, to, style: 'extend' });

const cls = (
  id: string,
  text: string,
  col: number,
  row: number,
  attrs: string[],
  ops?: string[],
): GNode => ({ id, kind: 'class', text, col, row, attrs, ops });

// ------------------------------ USE CASE ------------------------------
const useCases: Spec[] = [
  spec(
    'USE_CASE',
    OOA,
    60,
    'A food delivery app lets a Customer browse restaurant menus and place orders. Placing an order always includes paying for it, and the Customer may optionally apply a voucher while ordering. A Restaurant accepts each order and a Rider delivers it. Draw a UML use case diagram with a system boundary, 3 actors (Customer, Restaurant, Rider) and 6 use cases (Browse Menu, Place Order, Pay for Order, Apply Voucher, Accept Order, Deliver Order). Show Pay for Order with <<include>> and Apply Voucher with <<extend>>, using the correct arrow directions.',
    build(
      'uc-food',
      [
        frame('Food Delivery App', 450),
        actor('cust', 'Customer', 0, 1.5),
        actor('rest', 'Restaurant', 4, 0),
        actor('rider', 'Rider', 4, 3),
        uc('browse', 'Browse Menu', 1.3, 0),
        uc('place', 'Place Order', 1.3, 1.5),
        uc('voucher', 'Apply Voucher', 1.3, 3),
        uc('pay', 'Pay for Order', 2.7, 1.5),
        uc('accept', 'Accept Order', 2.7, 0),
        uc('deliver', 'Deliver Order', 2.7, 3),
      ],
      [
        line('cust', 'browse'),
        line('cust', 'place'),
        line('rest', 'accept'),
        line('rider', 'deliver'),
        inc('place', 'pay'),
        ext('voucher', 'place'),
      ],
    ),
  ),
  spec(
    'USE_CASE',
    OOA,
    60,
    "A clinic lets a Patient book an appointment. Booking always includes checking the doctor's availability, and the system may optionally send an SMS reminder. A Receptionist can also book appointments and is the only one who can cancel them. A Doctor records the diagnosis after each visit. Draw a UML use case diagram with a system boundary, 3 actors (Patient, Receptionist, Doctor) and 5 use cases (Book Appointment, Check Availability, Cancel Appointment, Send SMS Reminder, Record Diagnosis). Show <<include>> and <<extend>> with the correct arrow directions.",
    build(
      'uc-clinic',
      [
        frame('Clinic Appointment System', 450),
        actor('patient', 'Patient', 0, 0.5),
        actor('recep', 'Receptionist', 0, 2.5),
        actor('doctor', 'Doctor', 4, 1.5),
        uc('book', 'Book Appointment', 1.3, 0.5),
        uc('check', 'Check Availability', 2.7, 0.5),
        uc('cancel', 'Cancel Appointment', 1.3, 2.5),
        uc('remind', 'Send SMS Reminder', 2.7, 2.5),
        uc('diag', 'Record Diagnosis', 2.7, 1.5),
      ],
      [
        line('patient', 'book'),
        line('recep', 'book'),
        line('recep', 'cancel'),
        line('doctor', 'diag'),
        inc('book', 'check'),
        ext('remind', 'book'),
      ],
    ),
  ),
  spec(
    'USE_CASE',
    OOA,
    60,
    'An online exam system lets a Student take an exam and view the result. Taking an exam always includes submitting the answers. After viewing a result, the Student may optionally request a re-check. An Instructor creates exams and grades essay answers. Draw a UML use case diagram with a system boundary, 2 actors (Student, Instructor) and 6 use cases (Take Exam, Submit Answers, View Result, Request Re-check, Create Exam, Grade Essay). Show Submit Answers with <<include>> and Request Re-check with <<extend>>.',
    build(
      'uc-exam',
      [
        frame('Online Exam System', 590),
        actor('student', 'Student', 0, 1),
        actor('instr', 'Instructor', 4, 3.6),
        uc('take', 'Take Exam', 1.3, 0.5),
        uc('submit', 'Submit Answers', 2.7, 0.5),
        uc('result', 'View Result', 1.3, 1.9),
        uc('recheck', 'Request Re-check', 2.7, 1.9),
        uc('create', 'Create Exam', 2.7, 3.3),
        uc('grade', 'Grade Essay', 2.7, 4.5),
      ],
      [
        line('student', 'take'),
        line('student', 'result'),
        line('instr', 'create'),
        line('instr', 'grade'),
        inc('take', 'submit'),
        ext('recheck', 'result'),
      ],
    ),
  ),
  spec(
    'USE_CASE',
    OOA,
    80,
    'A gym has Members, Premium Members and Staff. A Premium Member can do everything a Member can, and also book a personal trainer. A Member can check in and renew the membership. Staff register new members. Both renewing a membership and registering a member always include processing the payment. Draw a UML use case diagram with a system boundary, 3 actors (Member, Premium Member, Staff) and 5 use cases (Check In, Renew Membership, Book Personal Trainer, Register Member, Process Payment). Show the actor generalization between Premium Member and Member, and both <<include>> relationships.',
    build(
      'uc-gym',
      [
        frame('Gym Membership System', 450),
        actor('member', 'Member', 0, 0.75),
        actor('premium', 'Premium Member', 0, 3),
        actor('staff', 'Staff', 4, 0),
        uc('checkin', 'Check In', 1.3, 0),
        uc('renew', 'Renew Membership', 1.3, 1.5),
        uc('trainer', 'Book Personal Trainer', 1.3, 3),
        uc('register', 'Register Member', 2.7, 0),
        uc('payment', 'Process Payment', 2.7, 1.5),
      ],
      [
        line('member', 'checkin'),
        line('member', 'renew'),
        line('premium', 'trainer'),
        line('staff', 'register'),
        { from: 'premium', to: 'member', style: 'inherit' },
        inc('renew', 'payment'),
        inc('register', 'payment'),
      ],
    ),
  ),
  spec(
    'USE_CASE',
    OOA,
    80,
    'A parking lot system lets a Driver reserve a slot and pay the parking fee. Paying always includes charging the card, which is done by an external Payment Gateway. An Attendant issues parking tickets and may waive the fee in special cases, which only optionally changes the payment step. Draw a UML use case diagram with a system boundary, 3 actors (Driver, Attendant, Payment Gateway) and 5 use cases (Reserve Slot, Issue Ticket, Pay Parking Fee, Charge Card, Waive Fee). Show Charge Card with <<include>> and Waive Fee with <<extend>>, and connect each actor only to the use cases it takes part in.',
    build(
      'uc-parking',
      [
        frame('Parking Lot System', 450),
        actor('driver', 'Driver', 0, 1),
        actor('attendant', 'Attendant', 4, 0.75),
        actor('gateway', 'Payment Gateway', 4, 3),
        uc('reserve', 'Reserve Slot', 1.3, 0),
        uc('pay', 'Pay Parking Fee', 1.3, 2),
        uc('issue', 'Issue Ticket', 2.7, 0),
        uc('waive', 'Waive Fee', 2.7, 1.5),
        uc('charge', 'Charge Card', 2.7, 3),
      ],
      [
        line('driver', 'reserve'),
        line('driver', 'pay'),
        line('attendant', 'issue'),
        line('attendant', 'waive'),
        line('gateway', 'charge'),
        inc('pay', 'charge'),
        ext('waive', 'pay'),
      ],
    ),
  ),
];

// ------------------------------ CLASS ------------------------------
const classes: Spec[] = [
  spec(
    'CLASS',
    UMLT,
    60,
    'A pet clinic keeps track of Owners, Pets, Vets and Visits. An Owner owns one or more Pets, each Pet has any number of Visits, and each Visit is handled by exactly one Vet (a Vet handles any number of Visits). Draw a UML class diagram with 4 classes: Owner (name, phone), Pet (name, species, birthDate), Vet (name, specialty) and Visit (date, notes, fee, with an operation computeFee()). Show the associations with multiplicities.',
    build(
      'cl-clinic',
      [
        cls('owner', 'Owner', 0, 0, ['- name: String', '- phone: String']),
        cls('pet', 'Pet', 2, 0, ['- name: String', '- species: String', '- birthDate: Date']),
        cls('vet', 'Vet', 0, 2.2, ['- name: String', '- specialty: String']),
        cls(
          'visit',
          'Visit',
          2,
          2.2,
          ['- date: Date', '- notes: String', '- fee: Decimal'],
          ['+ computeFee(): Decimal'],
        ),
      ],
      [
        { from: 'owner', to: 'pet', style: 'line', text: '1  owns  1..*' },
        { from: 'pet', to: 'visit', style: 'line', text: '1  has  0..*' },
        { from: 'vet', to: 'visit', style: 'line', text: '1  handles  0..*' },
      ],
    ),
  ),
  spec(
    'CLASS',
    UMLT,
    60,
    'A car rental company manages a Fleet of vehicles. Vehicle is an abstract class with plateNumber and brand, an operation startEngine() and an abstract operation getRentalRate(). Car (seats), Truck (loadCapacityKg) and Motorcycle (hasSidecar) are kinds of Vehicle, and each implements getRentalRate(). A Fleet (name, with an operation addVehicle()) groups zero or more Vehicles, but a Vehicle can exist without any Fleet. Draw a UML class diagram showing the inheritance and the aggregation, and mark Vehicle as abstract.',
    build(
      'cl-vehicle',
      [
        cls('fleet', 'Fleet', 0, 0, ['- name: String'], ['+ addVehicle(v: Vehicle): void']),
        cls(
          'vehicle',
          '«abstract»<br>Vehicle',
          2.5,
          0,
          ['# plateNumber: String', '# brand: String'],
          ['+ startEngine(): void', '+ getRentalRate(): Decimal'],
        ),
        cls('car', 'Car', 0.5, 2.6, ['- seats: int'], ['+ getRentalRate(): Decimal']),
        cls('truck', 'Truck', 2.5, 2.6, ['- loadCapacityKg: int'], ['+ getRentalRate(): Decimal']),
        cls(
          'moto',
          'Motorcycle',
          4.5,
          2.6,
          ['- hasSidecar: boolean'],
          ['+ getRentalRate(): Decimal'],
        ),
      ],
      [
        { from: 'fleet', to: 'vehicle', style: 'aggregate', text: '1  groups  0..*' },
        { from: 'car', to: 'vehicle', style: 'inherit' },
        { from: 'truck', to: 'vehicle', style: 'inherit' },
        { from: 'moto', to: 'vehicle', style: 'inherit' },
      ],
    ),
  ),
  spec(
    'CLASS',
    UMLT,
    80,
    'An online shop lets customers pay for an Order using different payment methods. PaymentMethod is an interface with the operation pay(amount). CreditCardPayment (cardNumber, expiry) and EWalletPayment (walletId) both implement it. An Order (orderId, total, with an operation pay(method)) uses a PaymentMethod but does not own it. Each Order has exactly one Receipt (receiptNo, issuedAt) that cannot exist without the Order. Draw a UML class diagram showing the interface realization, the dependency and the composition. Mark PaymentMethod as an interface.',
    build(
      'cl-payment',
      [
        cls(
          'order',
          'Order',
          0,
          0,
          ['- orderId: int', '- total: Decimal'],
          ['+ pay(method: PaymentMethod): void'],
        ),
        cls('pm', '«interface»<br>PaymentMethod', 2.7, 0, [], ['+ pay(amount: Decimal): boolean']),
        cls('receipt', 'Receipt', 0, 2.4, ['- receiptNo: String', '- issuedAt: Date']),
        cls(
          'cc',
          'CreditCardPayment',
          1.9,
          2.4,
          ['- cardNumber: String', '- expiry: String'],
          ['+ pay(amount: Decimal): boolean'],
        ),
        cls(
          'ew',
          'EWalletPayment',
          3.8,
          2.4,
          ['- walletId: String'],
          ['+ pay(amount: Decimal): boolean'],
        ),
      ],
      [
        { from: 'order', to: 'pm', style: 'depend', text: 'uses' },
        { from: 'order', to: 'receipt', style: 'compose', text: '1  issues  1' },
        { from: 'cc', to: 'pm', style: 'realize' },
        { from: 'ew', to: 'pm', style: 'realize' },
      ],
    ),
  ),
  spec(
    'CLASS',
    UMLT,
    80,
    'A School has Classrooms and Teachers. Classrooms are part of the School and cannot exist without it, while Teachers belong to the School but can exist independently of it. A Teacher teaches zero or more Courses, and each Course is taught by exactly one Teacher. Draw a UML class diagram with 4 classes: School (name, address), Classroom (roomNo, capacity), Teacher (name, employeeNo) and Course (code, title). Use composition and aggregation correctly and show the multiplicities.',
    build(
      'cl-school',
      [
        cls('school', 'School', 1.5, 0, ['- name: String', '- address: String']),
        cls('room', 'Classroom', 0, 2.2, ['- roomNo: String', '- capacity: int']),
        cls('teacher', 'Teacher', 3, 2.2, ['- name: String', '- employeeNo: String']),
        cls('course', 'Course', 3, 4.4, ['- code: String', '- title: String']),
      ],
      [
        { from: 'school', to: 'room', style: 'compose', text: '1  has  1..*' },
        { from: 'school', to: 'teacher', style: 'aggregate', text: '1  employs  0..*' },
        { from: 'teacher', to: 'course', style: 'line', text: '1  teaches  0..*' },
      ],
    ),
  ),
];

// ------------------------------ SEQUENCE ------------------------------
const m = (
  from: string,
  to: string,
  text: string,
  ret = false,
): {
  from: string;
  to: string;
  text: string;
  ret: boolean;
} => ({ from, to, text, ret });

const sequences: Spec[] = [
  spec(
    'SEQUENCE',
    UMLT,
    60,
    'A Customer checks out on a web shop. The Customer sends placeOrder() to the WebShop. The WebShop asks the Inventory to reserveStock(), and the Inventory replies stockConfirmed. The WebShop then asks the PaymentService to charge(), and the PaymentService replies approved. Finally the WebShop returns a receipt to the Customer. Draw a UML sequence diagram with 4 lifelines (Customer, WebShop, Inventory, PaymentService) and the 6 numbered messages in this order, using dashed arrows for the replies.',
    sequence(
      [
        { id: 'cust', name: 'Customer' },
        { id: 'shop', name: 'WebShop' },
        { id: 'inv', name: 'Inventory' },
        { id: 'pay', name: 'PaymentService' },
      ],
      [
        m('cust', 'shop', 'placeOrder()'),
        m('shop', 'inv', 'reserveStock()'),
        m('inv', 'shop', 'stockConfirmed', true),
        m('shop', 'pay', 'charge()'),
        m('pay', 'shop', 'approved', true),
        m('shop', 'cust', 'receipt', true),
      ],
    ),
  ),
  spec(
    'SEQUENCE',
    UMLT,
    80,
    'A User resets a forgotten password. The User sends requestReset(email) to the WebApp. The WebApp calls createToken() on the AuthService, which replies token. The WebApp then calls sendLink(token) on the EmailService and replies "check your email" to the User. Later the User sends submitNewPassword(token, password) to the WebApp, which calls validate(token) on the AuthService (reply: valid), then updatePassword() on the AuthService, and finally replies "password changed" to the User. Draw a UML sequence diagram with 4 lifelines (User, WebApp, AuthService, EmailService) and the 10 numbered messages in this order, using dashed arrows for the replies.',
    sequence(
      [
        { id: 'user', name: 'User' },
        { id: 'app', name: 'WebApp' },
        { id: 'auth', name: 'AuthService' },
        { id: 'mail', name: 'EmailService' },
      ],
      [
        m('user', 'app', 'requestReset(email)'),
        m('app', 'auth', 'createToken()'),
        m('auth', 'app', 'token', true),
        m('app', 'mail', 'sendLink(token)'),
        m('app', 'user', 'check your email', true),
        m('user', 'app', 'submitNewPassword(token, password)'),
        m('app', 'auth', 'validate(token)'),
        m('auth', 'app', 'valid', true),
        m('app', 'auth', 'updatePassword()'),
        m('app', 'user', 'password changed', true),
      ],
    ),
  ),
  spec(
    'SEQUENCE',
    UMLT,
    80,
    'A Rider requests a ride in a ride-hailing app. The Rider sends requestRide() to the App. The App calls findDriver() on the MatchingService, which sends an offer to the Driver with sendOffer(). The Driver replies accept to the MatchingService, which replies driverAssigned to the App. The App finally shows the driver details to the Rider. Draw a UML sequence diagram with 4 lifelines (Rider, App, MatchingService, Driver) and the 6 numbered messages in this order, using dashed arrows for the replies.',
    sequence(
      [
        { id: 'rider', name: 'Rider' },
        { id: 'app', name: 'App' },
        { id: 'match', name: 'MatchingService' },
        { id: 'driver', name: 'Driver' },
      ],
      [
        m('rider', 'app', 'requestRide()'),
        m('app', 'match', 'findDriver()'),
        m('match', 'driver', 'sendOffer()'),
        m('driver', 'match', 'accept', true),
        m('match', 'app', 'driverAssigned', true),
        m('app', 'rider', 'show driver details', true),
      ],
    ),
  ),
  spec(
    'SEQUENCE',
    UMLT,
    80,
    'A Guest books a hotel room online. The Guest sends searchRooms(dates) to the BookingPortal, which calls getAvailable(dates) on the RoomService and gets back a list of rooms, and the BookingPortal shows the rooms to the Guest. The Guest then sends bookRoom(roomId) to the BookingPortal, which calls reserve(roomId) on the RoomService, then calls authorize(amount) on the PaymentGateway (reply: authorized), and finally confirms the booking to the Guest. Draw a UML sequence diagram with 4 lifelines (Guest, BookingPortal, RoomService, PaymentGateway) and the 9 numbered messages in this order, using dashed arrows for the replies.',
    sequence(
      [
        { id: 'guest', name: 'Guest' },
        { id: 'portal', name: 'BookingPortal' },
        { id: 'rooms', name: 'RoomService' },
        { id: 'gw', name: 'PaymentGateway' },
      ],
      [
        m('guest', 'portal', 'searchRooms(dates)'),
        m('portal', 'rooms', 'getAvailable(dates)'),
        m('rooms', 'portal', 'room list', true),
        m('portal', 'guest', 'show rooms', true),
        m('guest', 'portal', 'bookRoom(roomId)'),
        m('portal', 'rooms', 'reserve(roomId)'),
        m('portal', 'gw', 'authorize(amount)'),
        m('gw', 'portal', 'authorized', true),
        m('portal', 'guest', 'booking confirmed', true),
      ],
    ),
  ),
  spec(
    'SEQUENCE',
    UMLT,
    80,
    'A Client asks an API for a user profile, and the API uses a cache. The Client sends getProfile(id) to the API. The API calls get(id) on the Cache, which replies "miss". The API then calls query(id) on the Database, which replies row. The API calls put(id, profile) on the Cache and finally returns the profile to the Client. Draw a UML sequence diagram with 4 lifelines (Client, API, Cache, Database) and the 7 numbered messages in this order, using dashed arrows for the replies.',
    sequence(
      [
        { id: 'client', name: 'Client' },
        { id: 'api', name: 'API' },
        { id: 'cache', name: 'Cache' },
        { id: 'db', name: 'Database' },
      ],
      [
        m('client', 'api', 'getProfile(id)'),
        m('api', 'cache', 'get(id)'),
        m('cache', 'api', 'miss', true),
        m('api', 'db', 'query(id)'),
        m('db', 'api', 'row', true),
        m('api', 'cache', 'put(id, profile)'),
        m('api', 'client', 'profile', true),
      ],
    ),
  ),
  spec(
    'SEQUENCE',
    UMLT,
    100,
    'A Customer places an order and the OrderService validates it itself before calling other services. The Customer sends submitOrder() to the OrderService. The OrderService calls validateOrder() on itself (a self-message), then calls checkStock() on the Warehouse (reply: inStock), then createInvoice() on the Billing service (reply: invoiceId), and finally replies orderAccepted to the Customer. Draw a UML sequence diagram with 4 lifelines (Customer, OrderService, Warehouse, Billing) and the 7 numbered messages in this order. Show the self-message as a loop arrow on the OrderService lifeline and use dashed arrows for the replies.',
    sequence(
      [
        { id: 'cust', name: 'Customer' },
        { id: 'os', name: 'OrderService' },
        { id: 'wh', name: 'Warehouse' },
        { id: 'bill', name: 'Billing' },
      ],
      [
        m('cust', 'os', 'submitOrder()'),
        m('os', 'os', 'validateOrder()'),
        m('os', 'wh', 'checkStock()'),
        m('wh', 'os', 'inStock', true),
        m('os', 'bill', 'createInvoice()'),
        m('bill', 'os', 'invoiceId', true),
        m('os', 'cust', 'orderAccepted', true),
      ],
    ),
  ),
];

export const umlSpecs: Spec[] = [...useCases, ...classes, ...sequences];
