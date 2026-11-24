import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Builds `practical-dev-questions.json`: 10 ORIGINAL practical diagram questions (no code items)
 * for testing the Practical Playground on dev. Each model answer is a draw.io `<mxGraphModel>`
 * generated from the compact specs below so geometry and edge references stay correct.
 *
 * Run: `pnpm --filter @topsprep/db exec tsx seed-data/build-practical-dev-questions.ts`
 *
 * Questions are authored from scratch against the TOPCIT syllabus topics — none is derived from a
 * real exam item. Topics are referenced by their stable `Topic.code` (see `syllabus-taxonomy.json`).
 */

interface Cell {
  id: string;
  value: string;
  style: string;
  parent: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Link {
  id: string;
  source: string;
  target: string;
  value: string;
  style: string;
  /** Straight-line bend points (absolute coordinates). */
  points?: [number, number][];
}

/** Escapes text for use inside an XML attribute. */
function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Label text as an HTML label (all draw.io shapes here use html=1): literal <, > and & are
 *  HTML-escaped, while the br-tag separator used for multi-line text is kept as a line break. */
function label(text: string): string {
  return esc(
    text
      .split('<br>')
      .map((part) => part.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
      .join('<br>'),
  );
}

/** Serialises cells and links into an uncompressed draw.io `<mxGraphModel>`. */
function model(cells: Cell[], links: Link[]): string {
  const out = [
    '<mxGraphModel dx="1000" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1100" pageHeight="850" math="0" shadow="0">',
    '<root>',
    '<mxCell id="0"/>',
    '<mxCell id="1" parent="0"/>',
  ];
  for (const c of cells) {
    out.push(
      `<mxCell id="${c.id}" value="${label(c.value)}" style="${c.style}" vertex="1" parent="${c.parent}"><mxGeometry x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" as="geometry"/></mxCell>`,
    );
  }
  for (const l of links) {
    const points = l.points?.length
      ? `<Array as="points">${l.points.map(([x, y]) => `<mxPoint x="${x}" y="${y}"/>`).join('')}</Array>`
      : '';
    out.push(
      `<mxCell id="${l.id}" value="${label(l.value)}" style="${l.style}" edge="1" parent="1" source="${l.source}" target="${l.target}"><mxGeometry relative="1" as="geometry">${points}</mxGeometry></mxCell>`,
    );
  }
  out.push('</root>', '</mxGraphModel>');
  return out.join('\n');
}

const LABEL_BG = 'labelBackgroundColor=#ffffff;html=1;';
const LINE = `endArrow=none;${LABEL_BG}`;
const DASHED_OPEN = `dashed=1;endArrow=open;endSize=8;${LABEL_BG}`;
const INHERIT = `endArrow=block;endFill=0;endSize=12;${LABEL_BG}`;
const COMPOSITION = `startArrow=diamondThin;startFill=1;startSize=14;endArrow=none;${LABEL_BG}`;
const MESSAGE = `endArrow=block;endFill=1;verticalAlign=bottom;${LABEL_BG}`;
const RETURN = `dashed=1;endArrow=open;endSize=8;verticalAlign=bottom;${LABEL_BG}`;
const ARROW = `endArrow=block;endFill=1;${LABEL_BG}`;

let counter = 0;
/** Short unique link id. */
function lid(): string {
  counter += 1;
  return `e${counter}`;
}

function cell(
  id: string,
  value: string,
  style: string,
  x: number,
  y: number,
  w: number,
  h: number,
  parent = '1',
): Cell {
  return { id, value, style, parent, x, y, w, h };
}

function link(
  source: string,
  target: string,
  value: string,
  style: string,
  points?: [number, number][],
): Link {
  return { id: lid(), source, target, value, style, points };
}

const ACTOR =
  'shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;';
const USE_CASE_SHAPE = 'ellipse;whiteSpace=wrap;html=1;';
const BOUNDARY =
  'rounded=0;whiteSpace=wrap;html=1;fillColor=none;verticalAlign=top;fontStyle=1;align=center;';

/** A UML class (or ER entity) box: swimlane header + attribute compartment (+ operations). */
function classBox(
  id: string,
  name: string,
  x: number,
  y: number,
  w: number,
  attrs: string[],
  ops: string[] | null,
): Cell[] {
  const head = 26;
  const attrH = attrs.length * 18 + 8;
  const opsH = ops ? ops.length * 18 + 8 : 0;
  const compartment =
    'text;html=1;strokeColor=#000000;fillColor=none;align=left;verticalAlign=top;spacingLeft=6;whiteSpace=wrap;';
  const cells = [
    cell(
      id,
      name,
      'swimlane;fontStyle=1;childLayout=stackLayout;horizontal=1;startSize=26;html=1;collapsible=0;',
      x,
      y,
      w,
      head + attrH + opsH,
    ),
    cell(`${id}a`, attrs.join('<br>'), compartment, 0, head, w, attrH, id),
  ];
  if (ops) cells.push(cell(`${id}o`, ops.join('<br>'), compartment, 0, head + attrH, w, opsH, id));
  return cells;
}

const LIFELINE =
  'shape=umlLifeline;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=0;dropTarget=0;collapsible=0;recursiveResize=0;outlineConnect=0;portConstraint=eastwest;';

interface SeqMessage {
  from: string;
  to: string;
  text: string;
  isReturn?: boolean;
}

/** Sequence diagram: lifelines left-to-right, messages stacked top-to-bottom in order. */
function sequence(lifelines: { id: string; name: string }[], messages: SeqMessage[]): string {
  const top = 20;
  const first = 110;
  const step = 45;
  const height = first - top + messages.length * step + 30;
  const cells = lifelines.map((l, i) =>
    cell(l.id, l.name, LIFELINE, 40 + i * 190, top, 100, height),
  );
  const links = messages.map((m, i) => {
    const frac = ((first + i * step - top) / height).toFixed(4);
    const constraints = `exitX=0.5;exitY=${frac};exitDx=0;exitDy=0;entryX=0.5;entryY=${frac};entryDx=0;entryDy=0;`;
    return link(m.from, m.to, `${i + 1}: ${m.text}`, (m.isReturn ? RETURN : MESSAGE) + constraints);
  });
  return model(cells, links);
}

// ---------------------------------------------------------------------------------------------
// 1. USE CASE — campus library
// ---------------------------------------------------------------------------------------------
function libraryUseCase(): string {
  const cells = [
    cell('b', 'Library System', BOUNDARY, 170, 20, 470, 440),
    cell('student', 'Student', ACTOR, 60, 170, 30, 60),
    cell('librarian', 'Librarian', ACTOR, 720, 360, 30, 60),
    cell('uc1', 'Search Catalog', USE_CASE_SHAPE, 200, 60, 150, 60),
    cell('uc2', 'Borrow Book', USE_CASE_SHAPE, 200, 160, 150, 60),
    cell('uc3', 'Return Book', USE_CASE_SHAPE, 200, 260, 150, 60),
    cell('uc4', 'Check Account Status', USE_CASE_SHAPE, 430, 160, 170, 60),
    cell('uc5', 'Pay Overdue Fine', USE_CASE_SHAPE, 430, 260, 150, 60),
    cell('uc6', 'Manage Book Records', USE_CASE_SHAPE, 430, 360, 170, 60),
  ];
  const links = [
    link('student', 'uc1', '', LINE),
    link('student', 'uc2', '', LINE),
    link('student', 'uc3', '', LINE),
    link('librarian', 'uc5', '', LINE),
    link('librarian', 'uc6', '', LINE),
    link('uc2', 'uc4', '<<include>>', DASHED_OPEN),
    link('uc5', 'uc3', '<<extend>>', DASHED_OPEN),
  ];
  return model(cells, links);
}

// 2. USE CASE — milk tea online ordering with an external payment gateway
function orderingUseCase(): string {
  const cells = [
    cell('b', 'Online Milk Tea Ordering App', BOUNDARY, 170, 20, 470, 340),
    cell('customer', 'Customer', ACTOR, 60, 170, 30, 60),
    cell('staff', 'Shop Staff', ACTOR, 720, 260, 30, 60),
    cell('gateway', 'Payment Gateway', ACTOR, 720, 70, 30, 60),
    cell('uc1', 'Browse Menu', USE_CASE_SHAPE, 200, 60, 150, 60),
    cell('uc2', 'Place Order', USE_CASE_SHAPE, 200, 160, 150, 60),
    cell('uc3', 'Track Order', USE_CASE_SHAPE, 200, 260, 150, 60),
    cell('uc4', 'Process Payment', USE_CASE_SHAPE, 430, 160, 150, 60),
    cell('uc5', 'Apply Voucher', USE_CASE_SHAPE, 430, 60, 150, 60),
    cell('uc6', 'Update Order Status', USE_CASE_SHAPE, 430, 260, 170, 60),
  ];
  const links = [
    link('customer', 'uc1', '', LINE),
    link('customer', 'uc2', '', LINE),
    link('customer', 'uc3', '', LINE),
    link('staff', 'uc6', '', LINE),
    link('gateway', 'uc4', '', LINE),
    link('uc2', 'uc4', '<<include>>', DASHED_OPEN),
    link('uc5', 'uc2', '<<extend>>', DASHED_OPEN),
  ];
  return model(cells, links);
}

// 3. CLASS — enrollment with an association class
function enrollmentClass(): string {
  const student = ['- studentId: String', '- fullName: String', '- program: String'];
  const course = ['- courseCode: String', '- title: String', '- units: int'];
  const enr = ['- enrolledOn: Date', '- grade: double'];
  const inst = ['- employeeId: String', '- fullName: String'];
  const cells = [
    ...classBox('student', 'Student', 40, 40, 190, student, ['+ enroll(course)', '+ drop(course)']),
    ...classBox('enr', 'Enrollment', 320, 40, 190, enr, ['+ assignGrade(grade)']),
    ...classBox('course', 'Course', 600, 40, 190, course, ['+ isFull(): boolean']),
    ...classBox('inst', 'Instructor', 600, 340, 190, inst, ['+ submitGrades()']),
  ];
  const links = [
    link('student', 'enr', '1 makes 0..*', LINE),
    link('course', 'enr', '1 receives 0..*', LINE),
    link('inst', 'course', '1 teaches 0..*', LINE),
  ];
  return model(cells, links);
}

// 4. CLASS — bank accounts: inheritance + composition
function bankClass(): string {
  const cells = [
    ...classBox(
      'cust',
      'Customer',
      30,
      40,
      180,
      ['- customerId: String', '- name: String'],
      ['+ openAccount()'],
    ),
    ...classBox(
      'acct',
      'Account',
      300,
      40,
      200,
      ['- accountNo: String', '- balance: double'],
      ['+ deposit(amount)', '+ withdraw(amount)'],
    ),
    ...classBox(
      'txn',
      'Transaction',
      610,
      40,
      190,
      ['- txnId: String', '- amount: double', '- postedAt: Date'],
      null,
    ),
    ...classBox(
      'sav',
      'SavingsAccount',
      180,
      330,
      190,
      ['- interestRate: double'],
      ['+ addInterest()'],
    ),
    ...classBox(
      'chk',
      'CheckingAccount',
      440,
      330,
      190,
      ['- overdraftLimit: double'],
      ['+ coverOverdraft()'],
    ),
  ];
  const links = [
    link('cust', 'acct', '1 owns 1..*', LINE),
    link('acct', 'txn', '1 records 0..*', COMPOSITION),
    link('sav', 'acct', '', INHERIT),
    link('chk', 'acct', '', INHERIT),
  ];
  return model(cells, links);
}

// 5. SEQUENCE — ATM withdrawal
function atmSequence(): string {
  return sequence(
    [
      { id: 'cust', name: 'Customer' },
      { id: 'atm', name: 'ATM' },
      { id: 'bank', name: 'Bank Server' },
    ],
    [
      { from: 'cust', to: 'atm', text: 'insertCard(), enterPin(pin)' },
      { from: 'atm', to: 'bank', text: 'verifyPin(cardNo, pin)' },
      { from: 'bank', to: 'atm', text: 'pinValid', isReturn: true },
      { from: 'cust', to: 'atm', text: 'requestWithdrawal(amount)' },
      { from: 'atm', to: 'bank', text: 'debitAccount(amount)' },
      { from: 'bank', to: 'atm', text: 'balanceUpdated', isReturn: true },
      { from: 'atm', to: 'cust', text: 'dispenseCash(amount)' },
    ],
  );
}

// 6. SEQUENCE — event ticket purchase
function ticketSequence(): string {
  return sequence(
    [
      { id: 'buyer', name: 'Buyer' },
      { id: 'app', name: 'Ticketing Web App' },
      { id: 'inv', name: 'Seat Inventory' },
      { id: 'pay', name: 'Payment Gateway' },
    ],
    [
      { from: 'buyer', to: 'app', text: 'selectSeat(eventId, seat)' },
      { from: 'app', to: 'inv', text: 'checkAvailability(seat)' },
      { from: 'inv', to: 'app', text: 'available', isReturn: true },
      { from: 'app', to: 'inv', text: 'holdSeat(seat)' },
      { from: 'app', to: 'pay', text: 'chargePayment(amount)' },
      { from: 'pay', to: 'app', text: 'paymentApproved', isReturn: true },
      { from: 'app', to: 'inv', text: 'confirmSeat(seat)' },
      { from: 'app', to: 'buyer', text: 'showETicket()', isReturn: true },
    ],
  );
}

const START = 'ellipse;html=1;fillColor=#000000;verticalLabelPosition=bottom;verticalAlign=top;';
const FINAL =
  'shape=endState;html=1;fillColor=#000000;verticalLabelPosition=bottom;verticalAlign=top;';
const ACTION = 'rounded=1;whiteSpace=wrap;html=1;arcSize=30;';
const DECISION = 'rhombus;whiteSpace=wrap;html=1;';

// 7. ACTIVITY — dormitory reservation
function dormActivity(): string {
  const cells = [
    cell('start', 'Start', START, 245, 20, 30, 30),
    cell('a1', 'Submit Reservation Request', ACTION, 190, 100, 140, 50),
    cell('d1', 'Room available?', DECISION, 180, 190, 160, 80),
    cell('a2', 'Pay Reservation Fee', ACTION, 20, 330, 140, 50),
    cell('a3', 'Issue Room Assignment', ACTION, 20, 430, 140, 50),
    cell('a4', 'Add to Waiting List', ACTION, 360, 330, 140, 50),
    cell('a5', 'Notify Student of Queue Number', ACTION, 360, 430, 140, 60),
    cell('end', 'End', FINAL, 245, 560, 30, 30),
  ];
  const links = [
    link('start', 'a1', '', ARROW),
    link('a1', 'd1', '', ARROW),
    link('d1', 'a2', '[Yes]', ARROW),
    link('d1', 'a4', '[No]', ARROW),
    link('a2', 'a3', '', ARROW),
    link('a4', 'a5', '', ARROW),
    link('a3', 'end', '', ARROW),
    link('a5', 'end', '', ARROW),
  ];
  return model(cells, links);
}

const STATE = 'rounded=1;whiteSpace=wrap;html=1;arcSize=30;';

// 8. STATE — print job
function printJobState(): string {
  const cells = [
    cell('init', 'Start', START, 30, 135, 30, 30),
    cell('s1', 'Queued', STATE, 130, 120, 120, 60),
    cell('s2', 'Printing', STATE, 350, 120, 120, 60),
    cell('s3', 'Completed', STATE, 570, 120, 120, 60),
    cell('s4', 'Paused', STATE, 350, 300, 120, 60),
    cell('s5', 'Cancelled', STATE, 130, 300, 120, 60),
    cell('fin', 'End', FINAL, 345, 470, 30, 30),
  ];
  const links = [
    link('init', 's1', 'submit job', ARROW),
    link('s1', 's2', 'printer free', ARROW),
    link('s2', 's3', 'all pages printed', ARROW),
    link(
      's2',
      's4',
      'pause',
      `${ARROW}exitX=0.3;exitY=1;exitDx=0;exitDy=0;entryX=0.3;entryY=0;entryDx=0;entryDy=0;`,
    ),
    link(
      's4',
      's2',
      'resume',
      `${ARROW}exitX=0.7;exitY=0;exitDx=0;exitDy=0;entryX=0.7;entryY=1;entryDx=0;entryDy=0;`,
    ),
    link('s1', 's5', 'cancel job', ARROW),
    link('s2', 's5', 'printer error', ARROW),
    link('s3', 'fin', '', ARROW, [[630, 485]]),
    link('s5', 'fin', '', ARROW),
  ];
  return model(cells, links);
}

// 9. ERD — tutoring center
function tutoringErd(): string {
  const cells = [
    ...classBox('stu', 'Student', 40, 60, 190, ['PK  studentId', 'fullName', 'email'], null),
    ...classBox(
      'bk',
      'Booking',
      340,
      60,
      200,
      ['PK  bookingId', 'FK  studentId', 'FK  tutorId', 'sessionDate', 'startTime'],
      null,
    ),
    ...classBox('tut', 'Tutor', 650, 60, 190, ['PK  tutorId', 'fullName', 'FK  subjectId'], null),
    ...classBox('sub', 'Subject', 650, 300, 190, ['PK  subjectId', 'subjectName'], null),
  ];
  const crow = 'startArrow=ERmandOne;startFill=0;endArrow=ERmany;endFill=0;';
  const links = [
    link('stu', 'bk', 'makes (1 : N)', crow + LABEL_BG),
    link('tut', 'bk', 'conducts (1 : N)', crow + LABEL_BG),
    link('sub', 'tut', 'specializes in (1 : N)', crow + LABEL_BG),
  ];
  return model(cells, links);
}

const TERMINATOR = 'shape=mxgraph.flowchart.terminator;whiteSpace=wrap;html=1;';
const PROCESS = 'rounded=0;whiteSpace=wrap;html=1;';
const IO = 'shape=parallelogram;perimeter=parallelogramPerimeter;whiteSpace=wrap;html=1;';

// 10. FLOWCHART — average of scores until sentinel
function averageFlowchart(): string {
  const cells = [
    cell('st', 'Start', TERMINATOR, 170, 20, 140, 40),
    cell('p1', 'sum = 0, count = 0', PROCESS, 160, 100, 160, 50),
    cell('io1', 'Read score', IO, 160, 190, 160, 50),
    cell('d1', 'score = -1?', DECISION, 150, 280, 180, 80),
    cell('p2', 'sum = sum + score<br>count = count + 1', PROCESS, 480, 290, 160, 60),
    cell('d2', 'count = 0?', DECISION, 150, 410, 180, 80),
    cell('io2', 'Display "No scores entered"', IO, 480, 420, 180, 60),
    cell('p3', 'average = sum / count', PROCESS, 160, 540, 160, 50),
    cell('io3', 'Display average', IO, 160, 640, 160, 50),
    cell('en', 'End', TERMINATOR, 170, 740, 140, 40),
  ];
  const links = [
    link('st', 'p1', '', ARROW),
    link('p1', 'io1', '', ARROW),
    link('io1', 'd1', '', ARROW),
    link('d1', 'p2', 'No', ARROW),
    link('p2', 'io1', '', ARROW, [[560, 215]]),
    link('d1', 'd2', 'Yes', ARROW),
    link('d2', 'io2', 'Yes', ARROW),
    link('d2', 'p3', 'No', ARROW),
    link('p3', 'io3', '', ARROW),
    link('io3', 'en', '', ARROW),
    link('io2', 'en', '', ARROW, [[570, 760]]),
  ];
  return model(cells, links);
}

interface Entry {
  question: string;
  practicalKind: string;
  topicCode: string;
  criticalThinkingScore: 40 | 60 | 80 | 100;
  modelDiagramXml: string;
}

const entries: Entry[] = [
  {
    practicalKind: 'USE_CASE',
    topicCode: '1.4.1.1',
    criticalThinkingScore: 40,
    question:
      'A campus library lets students search the catalog, borrow books and return them. Before a loan is approved, the system must check that the student has no blocked account. If a book is returned late, the student may pay an overdue fine. Librarians maintain the book records and also collect the fine payments. Draw a UML use case diagram of the Library System. Show a system boundary, 2 actors (Student and Librarian) and 6 use cases, connect actors to their use cases, and show one <<include>> relationship and one <<extend>> relationship with the correct arrow directions.',
    modelDiagramXml: libraryUseCase(),
  },
  {
    practicalKind: 'USE_CASE',
    topicCode: '1.4.1.2',
    criticalThinkingScore: 60,
    question:
      'A milk tea shop in Cebu City launches an online ordering app. Customers browse the menu, place orders and track them. Every order must be paid through an external payment gateway, and a customer may optionally apply a voucher while ordering. Shop staff update the order status as drinks are prepared. Draw a UML use case diagram for the app with a system boundary, 3 actors (Customer, Shop Staff and Payment Gateway) and 6 use cases. Show that Place Order always includes payment, and that applying a voucher is an optional extension of Place Order.',
    modelDiagramXml: orderingUseCase(),
  },
  {
    practicalKind: 'CLASS',
    topicCode: '1.4.1.2',
    criticalThinkingScore: 60,
    question:
      'A college enrollment system records which students enroll in which courses. A student can enroll in many courses and a course has many students, and each enrollment keeps the date and the final grade. Every course is taught by exactly one instructor, while an instructor may teach several courses. Draw a UML class diagram with 4 classes: Student, Course, Enrollment and Instructor. Give each class 2-3 attributes and at least one operation, and label the associations with multiplicities (for example 1 and 0..*).',
    modelDiagramXml: enrollmentClass(),
  },
  {
    practicalKind: 'CLASS',
    topicCode: '1.4.2.5',
    criticalThinkingScore: 80,
    question:
      'A rural bank keeps customer accounts. A customer owns one or more accounts. Each account has an account number and a balance and supports deposits and withdrawals; a savings account additionally earns interest, while a checking account has an overdraft limit. Every account keeps its own transaction records, and a transaction cannot exist without its account. Draw a UML class diagram with 5 classes (Customer, Account, SavingsAccount, CheckingAccount, Transaction). Show inheritance with the correct arrow, show the account-transaction relationship as composition, and add multiplicities on the associations.',
    modelDiagramXml: bankClass(),
  },
  {
    practicalKind: 'SEQUENCE',
    topicCode: '1.1.1.2',
    criticalThinkingScore: 60,
    question:
      'A customer withdraws cash from an ATM. The customer inserts the card and enters the PIN. The ATM asks the bank server to verify the PIN, and only after the bank confirms does the customer request an amount. The ATM then asks the bank server to debit the account, waits for the confirmation, and finally dispenses the cash. Draw a UML sequence diagram with 3 lifelines (Customer, ATM, Bank Server) and at least 7 numbered messages in the correct order. Use dashed arrows for return messages.',
    modelDiagramXml: atmSequence(),
  },
  {
    practicalKind: 'SEQUENCE',
    topicCode: '1.1.1.2',
    criticalThinkingScore: 100,
    question:
      'A buyer purchases a concert ticket from a ticketing web app. The app first checks with the seat inventory that the chosen seat is still free, then places a hold on it so nobody else can take it. Next the app charges the buyer through a payment gateway. Once the payment is approved, the app confirms the seat with the inventory and shows the buyer an e-ticket. Draw a UML sequence diagram with 4 lifelines (Buyer, Ticketing Web App, Seat Inventory, Payment Gateway) and at least 8 numbered messages in order. Show the replies as dashed return messages.',
    modelDiagramXml: ticketSequence(),
  },
  {
    practicalKind: 'ACTIVITY',
    topicCode: '1.1.1.2',
    criticalThinkingScore: 40,
    question:
      'A university dormitory takes room reservations online. A student submits a reservation request and the office checks whether a room is available. If a room is available, the student pays the reservation fee and then receives a room assignment. If no room is available, the student is added to a waiting list and notified of the queue number. Draw a UML activity diagram with one initial node, one final node, 1 decision node and at least 5 action nodes. Label the decision branches with guard conditions.',
    modelDiagramXml: dormActivity(),
  },
  {
    practicalKind: 'STATE',
    topicCode: '1.1.1.2',
    criticalThinkingScore: 80,
    question:
      'A campus print shop tracks each print job. A submitted job waits in the queue until a printer is free, and then starts printing. While printing, the operator may pause the job and later resume it. A job that prints all its pages is completed. A queued job can be cancelled by the student, and a job that hits a printer error while printing is cancelled automatically. Draw a UML state machine diagram with an initial state, a final state and 5 states (Queued, Printing, Paused, Completed, Cancelled). Label every transition with its trigger event.',
    modelDiagramXml: printJobState(),
  },
  {
    practicalKind: 'ERD',
    topicCode: '2.2.2.4',
    criticalThinkingScore: 60,
    question:
      'A tutoring center lets students book one-on-one sessions with tutors. A student can make many bookings, and each booking is made by exactly one student for exactly one tutor. A tutor conducts many bookings and specializes in exactly one subject, while a subject can have many tutors. Draw an entity-relationship diagram with 4 entities (Student, Booking, Tutor, Subject). List the attributes of each entity and mark the primary and foreign keys. Label every relationship and show its cardinality (1 and N).',
    modelDiagramXml: tutoringErd(),
  },
  {
    practicalKind: 'FLOWCHART',
    topicCode: '1.2.2.1',
    criticalThinkingScore: 40,
    question:
      'A teacher enters quiz scores one at a time and types -1 when there are no more scores. The program must then display the average of the scores entered. If the teacher typed -1 immediately, the program must display "No scores entered" instead of dividing by zero. Draw a flowchart of this algorithm using terminator, input/output, process and decision shapes. It must contain a loop that keeps reading scores, 2 decision shapes, and Yes/No labels on every decision branch.',
    modelDiagramXml: averageFlowchart(),
  },
];

const outPath = resolve(dirname(fileURLToPath(import.meta.url)), 'practical-dev-questions.json');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(entries, null, 2)}\n`, 'utf8');
console.warn(`Wrote ${entries.length} questions to ${outPath}`);
