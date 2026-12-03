import {
  checkGraph,
  graph,
  sequence,
  type EdgeStyle,
  type GEdge,
  type GNode,
  type SeqMsg,
} from '../extra-playground/diagram-kit.js';

/**
 * Model diagrams for the existing questions whose sub-question asks the student to draw a diagram
 * (see `convert-drawn-subquestions.ts`). Each entry is keyed `<first 8 chars of the question
 * id>:<sub-question number as the question is stored today>` and holds an uncompressed draw.io
 * `<mxGraphModel>` built from the question's own text model answer. Original content only.
 */
export const problems: string[] = [];

type Pos = [number, number];

function build(name: string, nodes: GNode[], edges: GEdge[]): string {
  problems.push(...checkGraph(name, nodes, edges));
  return graph(nodes, edges);
}

const cls = (
  id: string,
  text: string,
  [col, row]: Pos,
  attrs: string[],
  ops?: string[],
): GNode => ({
  id,
  kind: 'class',
  text,
  col,
  row,
  attrs,
  ops,
});
const n = (
  id: string,
  kind: GNode['kind'],
  text: string,
  [col, row]: Pos,
  extra: Partial<GNode> = {},
): GNode => ({
  id,
  kind,
  text,
  col,
  row,
  ...extra,
});
const e = (style: EdgeStyle, from: string, to: string, text?: string, via?: Pos[]): GEdge => ({
  from,
  to,
  style,
  text,
  via,
});
const line = (from: string, to: string, text?: string, via?: Pos[]): GEdge =>
  e('line', from, to, text, via);
const compose = (from: string, to: string, text?: string): GEdge => e('compose', from, to, text);
const aggregate = (from: string, to: string, text?: string): GEdge =>
  e('aggregate', from, to, text);
const inherit = (from: string, to: string): GEdge => e('inherit', from, to);
const realize = (from: string, to: string): GEdge => e('realize', from, to);
const depend = (from: string, to: string, text?: string): GEdge => e('depend', from, to, text);
const flow = (from: string, to: string, text?: string, via?: Pos[]): GEdge =>
  e('flow', from, to, text, via);

const start = (pos: Pos, id = 's'): GNode => n(id, 'start', '', pos);
const end = (pos: Pos, id = 'f'): GNode => n(id, 'end', '', pos);
const act = (id: string, text: string, pos: Pos): GNode => n(id, 'action', text, pos);
const dec = (id: string, text: string, pos: Pos): GNode => n(id, 'decision', text, pos);
const bar = (id: string, pos: Pos): GNode => n(id, 'bar', '', pos, { w: 420 });
const st = (id: string, text: string, pos: Pos): GNode => n(id, 'state', text, pos);

const frame = (text: string, h: number): GNode => ({
  id: 'sys',
  kind: 'frame',
  text,
  x: 190,
  y: 0,
  w: 620,
  h,
});
const actor = (id: string, text: string, pos: Pos): GNode => n(id, 'actor', text, pos);
const uc = (id: string, text: string, pos: Pos): GNode => n(id, 'usecase', text, pos);
const inc = (from: string, to: string): GEdge => e('include', from, to);
const ext = (from: string, to: string): GEdge => e('extend', from, to);

const obj = (id: string, text: string, pos: Pos): GNode =>
  n(id, 'box', text, pos, { w: 210, h: 70 });

const lifelines = (...names: string[]): { id: string; name: string }[] =>
  names.map((name) => ({ id: name.replace(/\W/g, '').toLowerCase(), name }));
const sid = (name: string): string => name.replace(/\W/g, '').toLowerCase();
const msgs = (...rows: [string, string, string, boolean?][]): SeqMsg[] =>
  rows.map(([from, to, text, ret]) => ({ from: sid(from), to: sid(to), text, ret }));

export const DIAGRAMS: Record<string, string> = {
  // ------------------------------------------------------------------ class diagrams
  'a106570f:1': build(
    'store',
    [
      cls('cu', 'Customer', [0, 0], ['name']),
      cls('or', 'Order', [1.5, 0], ['date']),
      cls('ol', 'OrderLine', [3, 0], ['quantity']),
      cls('pr', 'Product', [3, 2], ['name', 'price']),
    ],
    [
      line('cu', 'or', '1  places  0..*'),
      compose('or', 'ol', '1  consists of  1..*'),
      line('ol', 'pr', '0..*  refers to  1'),
    ],
  ),
  '46144354:1': build(
    'university',
    [
      cls('pe', 'Person', [1.5, 0], ['name', 'email']),
      cls('pf', 'Professor', [0, 1.8], []),
      cls('sd', 'Student', [3, 1.8], []),
      cls('en', 'Enrollment', [3, 3.8], ['grade']),
      cls('co', 'Course', [0, 3.8], ['title']),
    ],
    [
      inherit('pf', 'pe'),
      inherit('sd', 'pe'),
      line('sd', 'en', '1  has  0..*'),
      line('en', 'co', '0..*  is for  1'),
      line('pf', 'co', '1  teaches  0..*'),
    ],
  ),
  '0152e541:1': build(
    'shapes',
    [
      cls('sh', '«abstract» Shape', [1.5, 0], ['color'], ['area()', 'draw()']),
      cls('ci', 'Circle', [0, 2.3], ['radius'], ['area()', 'draw()']),
      cls('re', 'Rectangle', [1.5, 2.3], ['width', 'height'], ['area()', 'draw()']),
      cls('tr', 'Triangle', [3, 2.3], ['base', 'height'], ['area()', 'draw()']),
    ],
    [inherit('ci', 'sh'), inherit('re', 'sh'), inherit('tr', 'sh')],
  ),
  'cec49699:1': build(
    'payment',
    [
      cls('ck', 'Checkout', [1.5, 0], []),
      cls('pm', '«interface» PaymentMethod', [1.5, 2], [], ['pay(amount)']),
      cls('cc', 'CreditCardPayment', [0, 4], []),
      cls('ew', 'EWalletPayment', [1.5, 4], []),
      cls('bt', 'BankTransferPayment', [3, 4], []),
    ],
    [depend('ck', 'pm'), realize('cc', 'pm'), realize('ew', 'pm'), realize('bt', 'pm')],
  ),
  'bacad9c8:1': build(
    'library',
    [
      cls('li', 'Library', [0, 0], ['name']),
      cls('bk', 'Book', [3, 0], ['title']),
      cls('me', 'Member', [0, 2.8], ['name']),
      cls('lo', 'Loan', [3, 2.8], ['dueDate', 'returnDate']),
    ],
    [
      aggregate('li', 'bk', '1  holds  0..*'),
      line('me', 'lo', '1  borrows  0..*'),
      line('lo', 'bk', '0..*  is of  1'),
    ],
  ),
  '20c8b265:1': build(
    'hospital',
    [
      cls('pa', 'Patient', [0, 0], ['name', 'birthDate']),
      cls('ap', 'Appointment', [1.7, 0], ['date', 'status']),
      cls('dr', 'Doctor', [3.4, 0], ['name', 'specialty']),
    ],
    [line('pa', 'ap', '1  books  0..*'), line('dr', 'ap', '1  attends  0..*')],
  ),
  '5d37cd14:1': build(
    'employees',
    [
      cls('em', 'Employee', [1.5, 0.6], ['name', 'salary']),
      cls('dv', 'Developer', [0, 3], ['language']),
      cls('te', 'Tester', [3, 3], ['tool']),
    ],
    [
      line('em', 'em', 'manager 0..1 — subordinate 0..*', [
        [2.8, 0.2],
        [2.8, 1.1],
      ]),
      inherit('dv', 'em'),
      inherit('te', 'em'),
    ],
  ),
  'cbccd866:1': build(
    'smart-home',
    [
      cls('ho', 'Home', [0, 0], ['address']),
      cls('ro', 'Room', [1.7, 0], ['name']),
      cls('de', '«abstract» Device', [3.4, 0], [], ['on()', 'off()']),
      cls('lt', 'Light', [2.5, 2.4], ['brightness']),
      cls('th', 'Thermostat', [4.3, 2.4], ['targetTemperature']),
    ],
    [
      compose('ho', 'ro', '1  contains  1..*'),
      aggregate('ro', 'de', '1  has  0..*'),
      inherit('lt', 'de'),
      inherit('th', 'de'),
    ],
  ),
  'bc43b034:1': build(
    'ebook',
    [
      cls('us', 'User', [0, 0], ['name']),
      cls('rv', 'Review', [1.7, 0], ['text', 'rating : Rating [0..1]']),
      cls('bk', 'Book', [3.4, 0], ['title']),
      cls('rt', '«enumeration» Rating', [1.7, 2.3], ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE']),
    ],
    [
      line('us', 'rv', '1  writes  0..*'),
      compose('bk', 'rv', '1  has  0..*'),
      depend('rv', 'rt', 'rating'),
    ],
  ),
  'b6e17beb:1': build(
    'parking',
    [
      cls('pl', 'ParkingLot', [0, 0], ['name']),
      cls('sp', 'Space', [2, 0], ['number']),
      cls('cs', 'CompactSpace', [0.5, 2.3], []),
      cls('rs', 'RegularSpace', [2, 2.3], []),
      cls('hs', 'HandicappedSpace', [3.5, 2.3], []),
      cls('ti', 'Ticket', [4, 0], ['entryTime']),
      cls('ve', 'Vehicle', [6, 0], ['plate']),
    ],
    [
      compose('pl', 'sp', '1  has  1..*'),
      inherit('cs', 'sp'),
      inherit('rs', 'sp'),
      inherit('hs', 'sp'),
      line('ti', 'sp', '0..1  occupies  1'),
      line('ti', 've', '0..*  issued to  1'),
    ],
  ),
  'f8ae7620:1': build(
    'bank',
    [
      cls('ac', 'Account', [1.5, 0], ['balance'], ['deposit(amount)', 'withdraw(amount)']),
      cls('sa', 'SavingsAccount', [0, 2.6], ['interestRate']),
      cls('ca', 'CheckingAccount', [3, 2.6], ['overdraftLimit']),
      cls('cu', 'Customer', [4.8, 0], ['name']),
    ],
    [inherit('sa', 'ac'), inherit('ca', 'ac'), line('cu', 'ac', '1..2  owns  0..*')],
  ),
  '8d2d9fa9:1': build(
    'social',
    [
      cls('us', 'User', [0, 0.6], ['name']),
      cls('po', 'Post', [2.2, 0.6], ['text']),
      cls('ha', 'Hashtag', [4.4, 0.6], ['tag']),
      cls('cm', 'Comment', [2.2, 2.8], ['text']),
    ],
    [
      line('us', 'us', 'follower 0..* — followee 0..*', [
        [0.9, 0.2],
        [0.9, 1.1],
      ]),
      line('us', 'po', '1  writes  0..*'),
      compose('po', 'cm', '1  has  0..*'),
      line('us', 'cm', '1  writes  0..*'),
      line('po', 'ha', '0..*  tagged with  0..*'),
    ],
  ),
  '473ec92a:2': build(
    'notification',
    [
      cls('sv', 'NotificationService', [3, 0], []),
      cls('no', '«interface» Notification', [1.5, 0], [], ['send()']),
      cls('em', 'EmailNotification', [0, 2.2], ['emailAddress']),
      cls('sm', 'SmsNotification', [1.5, 2.2], ['phoneNumber']),
      cls('pu', 'PushNotification', [3, 2.2], ['deviceToken']),
    ],
    [depend('sv', 'no'), realize('em', 'no'), realize('sm', 'no'), realize('pu', 'no')],
  ),
  'c6e9b09b:2': build(
    'hotel',
    [
      cls('ro', '«abstract» Room', [1.5, 0], ['bedCount'], ['price()']),
      cls('si', 'SingleRoom', [0, 2.3], [], ['price()']),
      cls('do', 'DoubleRoom', [1.5, 2.3], [], ['price()']),
      cls('su', 'Suite', [3, 2.3], ['jacuzziSize'], ['price()']),
    ],
    [inherit('si', 'ro'), inherit('do', 'ro'), inherit('su', 'ro')],
  ),
  'd7bc8778:2': build(
    'role-object',
    [
      cls('us', 'User', [0, 0], ['name', 'phone']),
      cls('rl', '«abstract» Role', [2, 0], []),
      cls('dr', 'DriverRole', [1, 2.2], ['licenseNo']),
      cls('pa', 'PassengerRole', [3, 2.2], []),
      cls('tr', 'Trip', [2, 4.2], ['date']),
    ],
    [
      line('us', 'rl', '1  has  0..*'),
      inherit('dr', 'rl'),
      inherit('pa', 'rl'),
      line('tr', 'dr', '0..* driven by 1'),
      line('tr', 'pa', '0..* carries 1..*'),
    ],
  ),
  'a4df0cde:1': build(
    'library-reservations',
    [
      cls('us', 'User', [1.5, 0], ['name']),
      cls('me', 'Member', [0, 2.2], []),
      cls('sf', 'Staff', [3, 2.2], []),
      cls('rs', 'Reservation', [1.5, 4.4], ['date']),
      cls('bk', 'Book', [3.2, 4.4], ['title']),
      cls('lo', 'Loan', [0, 6.6], ['dueDate']),
      cls('lb', 'Library', [3.2, 6.6], ['name']),
    ],
    [
      inherit('me', 'us'),
      inherit('sf', 'us'),
      line('me', 'rs', '1  makes  0..*'),
      line('rs', 'bk', '0..*  is for  1'),
      line('me', 'lo', '1  borrows  0..*'),
      line('lo', 'bk', '0..*  is of  1'),
      aggregate('lb', 'bk', '1  holds  0..*'),
    ],
  ),
  'f020dd9b:1': build(
    'parking-lot',
    [
      cls('pl', 'ParkingLot', [1.5, 0], ['name']),
      cls('fl', 'Floor', [1.5, 2], ['level']),
      cls('sp', 'Space', [1.5, 4], ['number']),
      cls('cs', 'CompactSpace', [0, 6], []),
      cls('rs', 'RegularSpace', [3, 6], []),
      cls('ve', 'Vehicle', [4.7, 2], ['plate']),
      cls('ti', 'Ticket', [4.7, 4], ['entryTime']),
    ],
    [
      compose('pl', 'fl', '1  has  1..*'),
      compose('fl', 'sp', '1  has  1..*'),
      inherit('cs', 'sp'),
      inherit('rs', 'sp'),
      line('ti', 've', '0..*  issued to  1'),
      line('ti', 'sp', '0..1  occupies  1'),
    ],
  ),

  // ------------------------------------------------------------------ use case diagrams
  '9d1f8566:1': build(
    'atm',
    [
      frame('ATM', 560),
      actor('cu', 'Customer', [0, 1.7]),
      actor('te', 'Bank Technician', [0, 4.2]),
      actor('cn', 'Card Network', [4, 0.5]),
      uc('wd', 'Withdraw Cash', [1.3, 0.5]),
      uc('cb', 'Check Balance', [1.3, 1.7]),
      uc('tf', 'Transfer Funds', [1.3, 2.9]),
      uc('rc', 'Refill Cash', [1.3, 4.2]),
      uc('au', 'Authenticate Customer', [2.7, 1.7]),
    ],
    [
      line('cu', 'wd'),
      line('cu', 'cb'),
      line('cu', 'tf'),
      line('te', 'rc'),
      line('cn', 'wd'),
      inc('wd', 'au'),
      inc('cb', 'au'),
      inc('tf', 'au'),
    ],
  ),
  'd13906f0:1': build(
    'online-shop',
    [
      frame('Online Shop', 620),
      actor('gu', 'Guest', [0, 0.8]),
      actor('me', 'Member', [0, 2.8]),
      actor('ad', 'Admin', [0, 4.8]),
      actor('pg', 'Payment Gateway', [4, 2.8]),
      uc('br', 'Browse Products', [1.3, 0.3]),
      uc('rg', 'Register', [1.3, 1.4]),
      uc('po', 'Place Order', [1.3, 2.8]),
      uc('ac', 'Apply Coupon', [1.3, 3.9]),
      uc('mp', 'Manage Products', [1.3, 5]),
      uc('pa', 'Pay', [2.7, 2.8]),
      uc('pc', 'Pay by Card', [2.7, 1.5]),
      uc('pw', 'Pay by E-Wallet', [2.7, 4.1]),
    ],
    [
      line('gu', 'br'),
      line('gu', 'rg'),
      line('me', 'po'),
      line('ad', 'mp'),
      line('pg', 'pa'),
      inherit('me', 'gu'),
      inc('po', 'pa'),
      ext('ac', 'po'),
      inherit('pc', 'pa'),
      inherit('pw', 'pa'),
    ],
  ),
  'd94a1966:1': build(
    'library-system',
    [
      frame('Library System', 540),
      actor('me', 'Member', [0, 1.5]),
      actor('lb', 'Librarian', [4, 2]),
      uc('sc', 'Search Catalog', [1.3, 0.3]),
      uc('rb', 'Reserve Book', [1.3, 1.5]),
      uc('rl', 'Renew Loan', [1.3, 2.7]),
      uc('co', 'Check Out Book', [2.7, 0.5]),
      uc('ci', 'Check In Book', [2.7, 1.7]),
      uc('ab', 'Add Book', [2.7, 3.4]),
      uc('cf', 'Collect Fine [book overdue]', [1.3, 4.1]),
    ],
    [
      line('me', 'sc'),
      line('me', 'rb'),
      line('me', 'rl'),
      line('lb', 'co'),
      line('lb', 'ci'),
      line('lb', 'ab'),
      ext('cf', 'ci'),
    ],
  ),
  '664ab9f2:1': build(
    'hospital-appointments',
    [
      frame('Appointment System', 470),
      actor('pa', 'Patient', [0, 1.2]),
      actor('rc', 'Receptionist', [0, 2.9]),
      actor('dr', 'Doctor', [4, 0.9]),
      uc('ba', 'Book Appointment', [1.3, 1.2]),
      uc('ca', 'Cancel Appointment', [1.3, 2.9]),
      uc('sn', 'Send Notification [within 24 hours]', [2.7, 2.9]),
      uc('vs', 'View Schedule', [2.7, 0.3]),
      uc('rd', 'Record Diagnosis', [2.7, 1.5]),
    ],
    [
      line('pa', 'ba'),
      line('pa', 'ca'),
      line('rc', 'ba'),
      line('rc', 'ca'),
      line('dr', 'vs'),
      line('dr', 'rd'),
      ext('sn', 'ca'),
    ],
  ),
  '9362a5e2:1': build(
    'ride-hailing',
    [
      frame('Ride-Hailing App', 510),
      actor('ps', 'Passenger', [0, 2]),
      actor('dr', 'Driver', [4, 1]),
      actor('pg', 'Payment Gateway', [4, 4]),
      uc('rr', 'Request Ride', [1.3, 0.8]),
      uc('cr', 'Cancel Ride [driver not yet arrived]', [1.3, 2]),
      uc('rt', 'Rate Trip', [1.3, 3.3]),
      uc('ar', 'Accept Ride', [2.7, 0.3]),
      uc('ct', 'Complete Trip', [2.7, 1.8]),
      uc('pf', 'Pay Fare', [2.7, 3.6]),
    ],
    [
      line('ps', 'rr'),
      line('ps', 'cr'),
      line('ps', 'rt'),
      line('dr', 'ar'),
      line('dr', 'ct'),
      line('dr', 'rt'),
      line('pg', 'pf'),
      inc('ct', 'pf'),
      ext('cr', 'rr'),
    ],
  ),

  // ------------------------------------------------------------------ activity diagrams
  '166e138d:1': build(
    'order-processing',
    [
      start([1.5, 0]),
      act('ro', 'Receive Order', [1.5, 1]),
      act('cs', 'Check Stock', [1.5, 2]),
      dec('d1', 'In stock?', [1.5, 3]),
      act('pp', 'Process Payment', [1.5, 4]),
      dec('d2', 'Payment ok?', [1.5, 5]),
      bar('fk', [1.5, 6]),
      act('pk', 'Pack Order', [0.7, 7]),
      act('iv', 'Send Invoice', [2.3, 7]),
      bar('jn', [1.5, 8]),
      act('sh', 'Ship Order', [1.5, 9]),
      end([1.5, 10]),
      act('nc', 'Notify Customer', [4, 4]),
      end([4, 5.3], 'f2'),
    ],
    [
      flow('s', 'ro'),
      flow('ro', 'cs'),
      flow('cs', 'd1'),
      flow('d1', 'pp', '[in stock]'),
      flow('d1', 'nc', '[out of stock]'),
      flow('pp', 'd2'),
      flow('d2', 'fk', '[payment ok]'),
      flow('d2', 'nc', '[payment failed]'),
      flow('fk', 'pk'),
      flow('fk', 'iv'),
      flow('pk', 'jn'),
      flow('iv', 'jn'),
      flow('jn', 'sh'),
      flow('sh', 'f'),
      flow('nc', 'f2'),
    ],
  ),
  '9b9c3403:1': build(
    'assignment-lanes',
    [
      { id: 'l1', kind: 'lane', text: 'Student', x: 0, y: 0, w: 220, h: 960 },
      { id: 'l2', kind: 'lane', text: 'System', x: 220, y: 0, w: 220, h: 960 },
      { id: 'l3', kind: 'lane', text: 'Teacher', x: 440, y: 0, w: 220, h: 960 },
      start([0, 0.6]),
      act('su', 'Submit Assignment', [0, 1.6]),
      act('rs', 'Record Submission', [1.1, 1.6]),
      dec('d1', 'Late?', [1.1, 2.7]),
      act('ap', 'Apply Penalty', [1.1, 3.8]),
      dec('mg', 'merge', [1.1, 4.9]),
      act('gr', 'Grade Submission', [2.2, 4.9]),
      dec('d2', 'Below passing?', [2.2, 6]),
      act('pg', 'Publish Grade', [1.1, 7.1]),
      end([1.1, 8.2]),
    ],
    [
      flow('s', 'su'),
      flow('su', 'rs'),
      flow('rs', 'd1'),
      flow('d1', 'ap', '[late]'),
      flow('d1', 'mg', '[on time]', [
        [1.65, 2.7],
        [1.65, 4.9],
      ]),
      flow('ap', 'mg'),
      flow('mg', 'gr'),
      flow('gr', 'd2'),
      flow('d2', 'su', '[below passing, resubmit once]', [[0, 6]]),
      flow('d2', 'pg', '[passed]'),
      flow('pg', 'f'),
    ],
  ),
  '13cecaf4:1': build(
    'login-flow',
    [
      start([1.5, 0]),
      act('ec', 'Enter Credentials', [1.5, 1]),
      act('va', 'Validate', [1.5, 2]),
      dec('d1', 'Valid?', [1.5, 3]),
      act('la', 'Lock Account', [4, 3]),
      end([4, 4.2], 'f2'),
      dec('d2', '2FA on?', [1.5, 4.1]),
      act('sc', 'Send Code', [0, 5.3]),
      act('ecd', 'Enter Code (accept event)', [0, 6.4]),
      act('vc', 'Verify Code', [0, 7.5]),
      act('hp', 'Show Home Page', [1.5, 8.6]),
      end([1.5, 9.8]),
    ],
    [
      flow('s', 'ec'),
      flow('ec', 'va'),
      flow('va', 'd1'),
      flow('d1', 'ec', '[invalid and attempts < 3]', [
        [0, 3],
        [0, 1],
      ]),
      flow('d1', 'la', '[invalid and attempts = 3]'),
      flow('la', 'f2'),
      flow('d1', 'd2', '[valid]'),
      flow('d2', 'sc', '[2FA on]'),
      flow('d2', 'hp', '[2FA off]', [
        [3.1, 4.1],
        [3.1, 8.6],
      ]),
      flow('sc', 'ecd'),
      flow('ecd', 'vc'),
      flow('vc', 'hp'),
      flow('hp', 'f'),
    ],
  ),
  '5ed8bd7f:1': build(
    'bakery',
    [
      start([1.5, 0]),
      act('md', 'Mix Dough', [1.5, 1]),
      bar('fk', [1.5, 2]),
      act('rs', 'Let Dough Rest', [0.7, 3]),
      act('po', 'Preheat Oven', [2.3, 3]),
      bar('jn', [1.5, 4]),
      act('bk', 'Bake', [1.5, 5]),
      act('co', 'Cool', [1.5, 6]),
      act('pk', 'Pack', [1.5, 7]),
      end([1.5, 8]),
    ],
    [
      flow('s', 'md'),
      flow('md', 'fk'),
      flow('fk', 'rs'),
      flow('fk', 'po'),
      flow('rs', 'jn'),
      flow('po', 'jn'),
      flow('jn', 'bk'),
      flow('bk', 'co'),
      flow('co', 'pk'),
      flow('pk', 'f'),
    ],
  ),
  '93406e3a:1': build(
    'bug-triage',
    [
      start([1.5, 0]),
      act('fb', 'File Bug', [1.5, 1]),
      act('cd', 'Check Duplicate', [1.5, 2]),
      dec('d1', 'Duplicate?', [1.5, 3]),
      act('ad', 'Assign Developer', [1.5, 4]),
      act('fx', 'Fix Bug', [1.5, 5]),
      act('tf', 'Test Fix', [1.5, 6]),
      dec('d2', 'Test passed?', [1.5, 7]),
      act('cb', 'Close Bug', [4, 5]),
      end([4, 6.2]),
    ],
    [
      flow('s', 'fb'),
      flow('fb', 'cd'),
      flow('cd', 'd1'),
      flow('d1', 'cb', '[duplicate]', [[4, 3]]),
      flow('d1', 'ad', '[not duplicate]'),
      flow('ad', 'fx'),
      flow('fx', 'tf'),
      flow('tf', 'd2'),
      flow('d2', 'fx', '[failed]', [
        [0, 7],
        [0, 5],
      ]),
      flow('d2', 'cb', '[passed]', [[4, 7]]),
      flow('cb', 'f'),
    ],
  ),
  '5e6f6677:2': build(
    'hotel-booking',
    [
      start([1.5, 0]),
      act('sr', 'Search Rooms', [1.5, 1]),
      act('sl', 'Select Room', [1.5, 2]),
      act('pa', 'Pay', [1.5, 3]),
      dec('d1', 'Paid?', [1.5, 4]),
      act('sc', 'Send Confirmation', [1.5, 5.3]),
      end([1.5, 6.4]),
      act('nf', 'Notify Failure', [3.5, 5.3]),
      end([3.5, 6.4], 'f2'),
    ],
    [
      flow('s', 'sr'),
      flow('sr', 'sl'),
      flow('sl', 'pa'),
      flow('pa', 'd1'),
      flow('d1', 'sc', '[paid]'),
      flow('d1', 'nf', '[failed]'),
      flow('sc', 'f'),
      flow('nf', 'f2'),
    ],
  ),
  '9362a5e2:3': build(
    'ride-request',
    [
      start([1.5, 0]),
      act('el', 'Enter locations', [1.5, 1]),
      act('sf', 'Show fare', [1.5, 2]),
      act('cr', 'Confirm request', [1.5, 3]),
      act('fd', 'Find driver', [1.5, 4]),
      dec('d1', 'Driver found?', [1.5, 5]),
      act('ip', 'Inform passenger', [3.7, 5]),
      end([3.7, 6.2], 'f2'),
      act('sr', 'Send request to driver', [1.5, 6.2]),
      dec('d2', 'Accepted?', [1.5, 7.4]),
      act('np', 'Notify passenger', [1.5, 8.6]),
      end([1.5, 9.7]),
    ],
    [
      flow('s', 'el'),
      flow('el', 'sf'),
      flow('sf', 'cr'),
      flow('cr', 'fd'),
      flow('fd', 'd1'),
      flow('d1', 'ip', '[no driver found]'),
      flow('ip', 'f2'),
      flow('d1', 'sr', '[driver found]'),
      flow('sr', 'd2'),
      flow('d2', 'np', '[accepted]'),
      flow('d2', 'fd', '[not accepted]', [
        [0, 7.4],
        [0, 4],
      ]),
      flow('np', 'f'),
    ],
  ),

  // ------------------------------------------------------------------ state machine diagrams
  '91debecd:1': build(
    'order-states',
    [
      start([0, 0]),
      st('ne', 'New', [0, 1.2]),
      st('pa', 'Paid', [1.8, 1.2]),
      st('sh', 'Shipped', [3.6, 1.2]),
      st('de', 'Delivered', [5.4, 1.2]),
      end([5.4, 2.4], 'f1'),
      st('ca', 'Cancelled', [0.9, 3.4]),
      end([0.9, 4.6], 'f2'),
    ],
    [
      flow('s', 'ne'),
      flow('ne', 'pa', 'paymentConfirmed'),
      flow('pa', 'sh', 'dispatch'),
      flow('sh', 'de', 'deliver'),
      flow('de', 'f1'),
      flow('ne', 'ca', 'cancel'),
      flow('pa', 'ca', 'cancel / refund()'),
      flow('ca', 'f2'),
    ],
  ),
  '004c235e:1': build(
    'traffic-light',
    [
      start([1, 0]),
      { id: 'no', kind: 'frame', text: 'Normal', x: 160, y: 110, w: 840, h: 250 },
      st('re', 'Red', [1, 1.2]),
      st('gr', 'Green', [2.5, 1.2]),
      st('ye', 'Yellow', [4, 1.2]),
      st('fl', 'FlashingRed', [2.5, 4]),
    ],
    [
      flow('s', 're'),
      flow('re', 'gr', 'after(30s)'),
      flow('gr', 'ye', 'after(25s)'),
      flow('ye', 're', 'after(5s)', [
        [4, 2.3],
        [1, 2.3],
      ]),
      flow('no', 'fl', 'emergency'),
      flow('fl', 're', 'reset', [
        [0, 4],
        [0, 1.2],
      ]),
    ],
  ),
  'f702301c:1': build(
    'media-player',
    [
      start([0, 1.5]),
      st('sp', 'Stopped', [1.2, 1.5]),
      n('pl', 'state', 'Playing<br>do / showProgress()', [3.4, 1.5], { w: 190, h: 60 }),
      st('pa', 'Paused', [3.4, 3.8]),
    ],
    [
      flow('s', 'sp'),
      flow('sp', 'pl', 'play'),
      flow('pl', 'pa', 'pause'),
      flow('pa', 'pl', 'play', [[4.6, 2.7]]),
      flow('pl', 'sp', 'stop', [[2.3, 0.5]]),
      flow('pl', 'sp', 'trackEnded', [[2.3, 2.5]]),
      flow('pa', 'sp', 'stop'),
    ],
  ),
  'e3241d4b:1': build(
    'account-states',
    [
      start([0, 0.3]),
      st('pe', 'Pending', [0, 1.5]),
      st('ac', 'Active', [2.5, 1.5]),
      st('su', 'Suspended', [2.5, 3.7]),
      st('de', 'Deleted', [0, 3.7]),
      end([0, 4.9]),
    ],
    [
      flow('s', 'pe'),
      flow('pe', 'ac', 'verifyEmail'),
      flow('pe', 'de', 'after(7 days)'),
      flow('ac', 'su', 'failedLogin [attempts == 3] / adminSuspend'),
      flow('su', 'ac', 'adminReactivate', [[3.8, 2.6]]),
      flow('ac', 'de', 'deleteAccount'),
      flow('su', 'de', 'deleteAccount'),
      flow('de', 'f'),
    ],
  ),
  'd6ee8144:1': build(
    'vending-machine',
    [start([0, 0.3]), st('id', 'Idle', [0, 1.5]), st('hm', 'HasMoney', [2.5, 1.5])],
    [
      flow('s', 'id'),
      flow('id', 'hm', 'coinInserted / credit = value'),
      flow('hm', 'hm', 'coinInserted / credit += value', [
        [3.3, 0.5],
        [2.6, 0.5],
      ]),
      flow('hm', 'hm', 'select [credit < price] / showMessage()', [
        [3.3, 2.5],
        [2.6, 2.5],
      ]),
      flow('hm', 'id', 'select [credit >= price] / dispense(), returnChange()', [
        [2.5, 3.1],
        [0, 3.1],
      ]),
      flow('hm', 'id', 'refund / returnCredit()', [[1.25, 0.6]]),
    ],
  ),
  '59d6f5f9:2': build(
    'order-lifecycle',
    [
      start([0, 0.3]),
      st('su', 'Submitted', [0, 1.5]),
      st('sr', 'StockReserved', [2, 1.5]),
      st('pa', 'Paid', [4, 1.5]),
      st('sh', 'Shipped', [4, 3.5]),
      st('de', 'Delivered', [4, 5.5]),
      end([4, 6.7], 'f1'),
      st('ca', 'Cancelled', [0, 3.5]),
      end([0, 4.8], 'f2'),
    ],
    [
      flow('s', 'su'),
      flow('su', 'sr', 'stockReserved'),
      flow('sr', 'pa', 'paymentApproved'),
      flow('pa', 'sh', 'ship'),
      flow('sh', 'de', 'deliver'),
      flow('de', 'f1'),
      flow('su', 'ca', 'outOfStock'),
      flow('sr', 'ca', 'paymentFailed / release()'),
      flow('ca', 'f2'),
    ],
  ),
  'f020dd9b:3': build(
    'space-states',
    [
      start([0, 1]),
      st('fr', 'Free', [1.5, 1]),
      st('re', 'Reserved', [3.2, 1]),
      st('oc', 'Occupied', [4.9, 1]),
      st('oo', 'OutOfService', [1.5, 3.2]),
    ],
    [
      flow('s', 'fr'),
      flow('fr', 're', 'reserve'),
      flow('re', 'oc', 'vehicleParked'),
      flow('re', 'fr', 'after(15 min)', [
        [3.2, 2.2],
        [1.5, 2.2],
      ]),
      flow('oc', 'fr', 'vehicleLeft', [
        [4.9, 0],
        [1.5, 0],
      ]),
      flow('fr', 'oo', 'disable', [[1.3, 2.1]]),
      flow('oo', 'fr', 'enable', [[1.9, 2.1]]),
    ],
  ),

  // ------------------------------------------------------------------ sequence diagrams
  'b9466b7f:1': sequence(
    lifelines('Customer', 'CheckoutPage', 'PaymentService', 'Gateway', 'Order'),
    msgs(
      ['Customer', 'CheckoutPage', 'pay()'],
      ['CheckoutPage', 'PaymentService', 'charge(orderId)'],
      ['PaymentService', 'Gateway', 'authorize(card)'],
      ['Gateway', 'PaymentService', 'result', true],
      ['PaymentService', 'Order', 'alt [approved]: markPaid()'],
      ['PaymentService', 'CheckoutPage', 'alt [approved]: success', true],
      ['CheckoutPage', 'CheckoutPage', 'showSuccess()'],
      ['PaymentService', 'CheckoutPage', 'alt [else]: declined', true],
      ['CheckoutPage', 'CheckoutPage', 'showError()'],
    ),
  ),
  '2fa82f8a:1': sequence(
    lifelines(
      'User',
      'LoginScreen',
      'AuthController',
      'UserRepository',
      'PasswordHasher',
      'Session',
    ),
    msgs(
      ['User', 'LoginScreen', 'submit(credentials)'],
      ['LoginScreen', 'AuthController', 'login(credentials)'],
      ['AuthController', 'UserRepository', 'findByName(name)'],
      ['UserRepository', 'AuthController', 'user', true],
      ['AuthController', 'PasswordHasher', 'verify(password, hash)'],
      ['PasswordHasher', 'AuthController', 'true', true],
      ['AuthController', 'Session', '«create»'],
      ['AuthController', 'LoginScreen', 'token', true],
    ),
  ),
  '32919c85:1': sequence(
    lifelines('Customer', 'ATM', 'Bank'),
    msgs(
      ['Customer', 'ATM', 'insertCard()'],
      ['Customer', 'ATM', 'enterPin(pin)'],
      ['ATM', 'Bank', 'validatePin(pin)'],
      ['Bank', 'ATM', 'valid', true],
      ['ATM', 'Customer', 'alt [invalid]: showPinError()', true],
      ['Customer', 'ATM', 'alt [valid]: enterAmount(a)'],
      ['ATM', 'Bank', 'debit(a)'],
      ['Bank', 'ATM', 'result', true],
      ['ATM', 'Customer', 'alt [funds ok]: dispenseCash(a)', true],
      ['ATM', 'Customer', 'alt [else]: showError()', true],
    ),
  ),
  'bac14aaa:1': sequence(
    lifelines('User', 'SearchPage', 'SearchService', 'Cache', 'Database'),
    msgs(
      ['User', 'SearchPage', 'type(query)'],
      ['SearchPage', 'SearchService', 'search(query) [async]'],
      ['SearchPage', 'SearchPage', 'showSpinner()'],
      ['SearchService', 'Cache', 'get(query)'],
      ['Cache', 'SearchService', 'hit or miss', true],
      ['SearchService', 'Database', 'alt [miss]: query(q)'],
      ['Database', 'SearchService', 'rows', true],
      ['SearchService', 'Cache', 'put(q, rows)'],
      ['SearchService', 'SearchPage', 'results [async]', true],
      ['SearchPage', 'SearchPage', 'showResults()'],
    ),
  ),
  '8a0d5366:1': sequence(
    lifelines('Waiter', 'OrderService', 'Kitchen', 'Billing'),
    msgs(
      ['Waiter', 'OrderService', 'submit(order)'],
      ['OrderService', 'OrderService', 'save()'],
      ['OrderService', 'Kitchen', 'par: prepare(order)'],
      ['OrderService', 'Billing', 'par: createBill(order)'],
      ['Kitchen', 'OrderService', 'confirmed', true],
      ['Billing', 'OrderService', 'confirmed', true],
      ['OrderService', 'Waiter', 'confirmation', true],
    ),
  ),
  'dba741f6:1': sequence(
    lifelines('User', 'WebApp', 'AccountService', 'EmailService'),
    msgs(
      ['User', 'WebApp', 'ref: Request Reset — requestReset(email)'],
      ['WebApp', 'AccountService', 'createToken(email)'],
      ['WebApp', 'EmailService', 'sendLink(email, token)'],
      ['User', 'WebApp', 'ref: Complete Reset — openLink(token)'],
      ['WebApp', 'AccountService', 'validate(token)'],
      ['AccountService', 'WebApp', 'valid or expired', true],
      ['User', 'WebApp', 'alt [valid]: setPassword(newPwd)'],
      ['WebApp', 'User', 'alt [else]: showError()', true],
    ),
  ),
  '6155b855:1': sequence(
    lifelines('Client', 'ApiGateway', 'TempFile', 'VirusScanner', 'Storage'),
    msgs(
      ['Client', 'ApiGateway', 'upload(file)'],
      ['ApiGateway', 'TempFile', '«create»'],
      ['ApiGateway', 'VirusScanner', 'scan(tempFile) [async]'],
      ['VirusScanner', 'ApiGateway', 'scanResult(clean) [async]', true],
      ['ApiGateway', 'Storage', 'alt [clean]: save(file)'],
      ['ApiGateway', 'Client', 'alt [clean]: uploaded', true],
      ['ApiGateway', 'TempFile', '«destroy» (X)'],
    ),
  ),
  '59d6f5f9:1': sequence(
    lifelines('Customer', 'OrderService', 'Inventory', 'PaymentGateway', 'Warehouse'),
    msgs(
      ['Customer', 'OrderService', 'submit(order)'],
      ['OrderService', 'Inventory', 'reserve(items)'],
      ['OrderService', 'PaymentGateway', 'charge(card, total)'],
      ['PaymentGateway', 'OrderService', 'result', true],
      ['OrderService', 'Warehouse', 'alt [approved]: ship(order)'],
      ['OrderService', 'Inventory', 'alt [else]: release(items)'],
      ['OrderService', 'Customer', 'alt [else]: paymentFailed', true],
    ),
  ),
  'f020dd9b:2': sequence(
    lifelines('Driver', 'EntryGate', 'ParkingLot', 'Space', 'Ticket'),
    msgs(
      ['Driver', 'EntryGate', 'pressButton()'],
      ['EntryGate', 'ParkingLot', 'findFreeSpace(type)'],
      ['ParkingLot', 'EntryGate', 'space', true],
      ['ParkingLot', 'Space', 'reserve()'],
      ['EntryGate', 'Ticket', '«create»(space)'],
      ['EntryGate', 'Driver', 'printTicket()', true],
      ['EntryGate', 'Driver', 'alt [no free space]: displayFull()', true],
    ),
  ),

  // ------------------------------------------------------------------ other diagrams
  'bf2e8078:1': build(
    'ticketing-components',
    [
      n('ui', 'component', 'WebUI', [0, 1.2]),
      n('os', 'component', 'OrderService', [1.9, 1.2]),
      n('ps', 'component', 'PaymentService', [3.8, 0]),
      n('ns', 'component', 'NotificationService', [3.8, 2.4]),
      n('db', 'data', 'OrderDB', [1.9, 3.4]),
    ],
    [
      depend('ui', 'os', 'requires IOrder'),
      depend('os', 'ps', 'requires IPayment'),
      depend('os', 'ns', 'requires INotify'),
      depend('os', 'db', 'requires IOrderStore'),
    ],
  ),
  'a58d75db:1': build(
    'three-tier',
    [
      n('cd', 'box', '«device» Client Device<br>«executionEnvironment» Browser', [0, 1], {
        w: 200,
        h: 80,
      }),
      n(
        'ws',
        'box',
        '«device» Web Server<br>«executionEnvironment» Tomcat<br>«artifact» app.war',
        [2, 1],
        { w: 220, h: 96 },
      ),
      n(
        'db',
        'box',
        '«device» DB Server<br>«executionEnvironment» MySQL<br>«artifact» schema.sql',
        [4, 1],
        { w: 220, h: 96 },
      ),
    ],
    [line('cd', 'ws', 'HTTPS'), line('ws', 'db', 'JDBC')],
  ),
  'b02a6ea3:1': build(
    'packages',
    [
      n('pr', 'box', 'presentation', [1.5, 0]),
      n('bu', 'box', 'business', [1.5, 2]),
      n('pe', 'box', 'persistence', [1.5, 4]),
      n('co', 'box', 'common', [4, 2]),
    ],
    [
      depend('pr', 'bu'),
      depend('bu', 'pe'),
      depend('pr', 'co'),
      depend('bu', 'co'),
      depend('pe', 'co'),
    ],
  ),
  '5f7bea69:1': build(
    'object-snapshot',
    [
      obj('ma', 'maria : Customer<br>name = "Maria"<br>email = "maria@x.com"', [1.5, 0]),
      obj('o1', 'o1 : Order<br>date = 2026-11-01<br>total = 120', [0, 2.2]),
      obj('o2', 'o2 : Order<br>date = 2026-11-05<br>total = 75', [3, 2.2]),
    ],
    [line('ma', 'o1'), line('ma', 'o2')],
  ),
  'be071ef7:1': build(
    'enroll-communication',
    [
      obj('s', 's : Student', [0, 0.4]),
      obj('r', 'r : Registrar', [2.6, 0.4]),
      obj('c', 'c : Course', [2.6, 2.8]),
    ],
    [
      flow('s', 'r', '1: enroll(c)'),
      flow('r', 'c', '1.1: hasSeat()'),
      flow('r', 'c', '1.2 [hasSeat]: addStudent(s)', [[3.9, 1.6]]),
      flow('r', 's', '1.3: notify()', [[1.3, 1.3]]),
    ],
  ),
  '2345ac48:1': build(
    'door-lock-timing',
    [
      { id: 'la', kind: 'lane', text: 'Sensor', x: 20, y: 10, w: 830, h: 170 },
      { id: 'lb', kind: 'lane', text: 'Lock', x: 20, y: 200, w: 830, h: 170 },
      n('c1', 'box', 'Closed', [0, 0], { x: 120, y: 110, w: 200, h: 40 }),
      n('o1', 'box', 'Open', [0, 0], { x: 320, y: 50, w: 300, h: 40 }),
      n('c2', 'box', 'Closed', [0, 0], { x: 620, y: 110, w: 200, h: 40 }),
      n('u1', 'box', 'Unlocked', [0, 0], { x: 120, y: 310, w: 600, h: 40 }),
      n('l1', 'box', 'Locked', [0, 0], { x: 720, y: 250, w: 100, h: 40 }),
      n('t0', 'box', 't = 0 s', [0, 0], { x: 90, y: 395, w: 60, h: 28 }),
      n('t2', 'box', '2 s', [0, 0], { x: 290, y: 395, w: 60, h: 28 }),
      n('t5', 'box', '5 s', [0, 0], { x: 590, y: 395, w: 60, h: 28 }),
      n('t6', 'box', '6 s', [0, 0], { x: 690, y: 395, w: 60, h: 28 }),
    ],
    [flow('c2', 'l1', '{1 s}')],
  ),
  '4614aa8d:1': build(
    'car-structure',
    [
      { id: 'car', kind: 'frame', text: 'Car', x: 60, y: 0, w: 860, h: 300 },
      n('fi', 'box', 'fuelIn (port)', [0, 0], { x: 30, y: 100, w: 100, h: 36 }),
      n('en', 'box', 'engine : Engine', [0, 0], { x: 170, y: 90, w: 170, h: 60 }),
      n('gb', 'box', 'gearbox : Transmission', [0, 0], { x: 430, y: 90, w: 190, h: 60 }),
      n('wh', 'box', 'wheels : Wheel [4]', [0, 0], { x: 710, y: 90, w: 170, h: 60 }),
    ],
    [
      line('fi', 'en', 'delegation → fuelPort'),
      line('en', 'gb', 'drive shaft'),
      line('gb', 'wh', '4'),
    ],
  ),
  '5a609848:3': build(
    'order-objects',
    [
      obj('c1', 'c1 : Customer', [0, 0]),
      obj('o1', 'o1 : Order', [2, 0]),
      obj('l1', 'l1 : OrderLine<br>quantity = 2', [1, 2.2]),
      obj('l2', 'l2 : OrderLine<br>quantity = 1', [3, 2.2]),
      obj('p1', 'p1 : Product', [1, 4.4]),
      obj('p2', 'p2 : Product', [3, 4.4]),
    ],
    [line('c1', 'o1'), line('o1', 'l1'), line('o1', 'l2'), line('l1', 'p1'), line('l2', 'p2')],
  ),
  '9624df68:2': build(
    'updated-components',
    [
      n('ma', 'component', 'MobileApp', [0, 0]),
      n('ui', 'component', 'WebUI', [0, 2]),
      n('os', 'component', 'OrderService', [2, 1]),
      n('pa', 'component', 'PaymentAdapter', [4, 1]),
      n('ep', 'cloud', 'External Payment API', [6, 1]),
    ],
    [
      depend('ma', 'os', 'requires IOrder'),
      depend('ui', 'os', 'requires IOrder'),
      depend('os', 'pa', 'requires IPayment'),
      depend('pa', 'ep', 'calls'),
    ],
  ),
  '5c02aad2:2': build(
    'scaled-deployment',
    [
      n('cd', 'box', '«device» Client Device', [0, 1.2], { w: 180, h: 56 }),
      n('lb', 'box', '«device» Load Balancer', [1.8, 1.2], { w: 180, h: 56 }),
      n('w1', 'box', '«device» Web Server 1<br>app.war', [3.6, 0], { w: 180, h: 70 }),
      n('w2', 'box', '«device» Web Server 2<br>app.war', [3.6, 2.4], { w: 180, h: 70 }),
      n('dp', 'box', '«device» DB Primary', [5.4, 0.6], { w: 180, h: 56 }),
      n('dr', 'box', '«device» DB Replica', [5.4, 1.9], { w: 180, h: 56 }),
    ],
    [
      line('cd', 'lb', 'HTTPS'),
      line('lb', 'w1'),
      line('lb', 'w2'),
      line('w1', 'dp', 'JDBC'),
      line('w2', 'dp', 'JDBC'),
      line('dp', 'dr', 'replication'),
    ],
  ),
};
