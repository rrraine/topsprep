import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Builds uml-playground-questions.json: 20 ORIGINAL UML questions (use case, class, sequence, activity, state). Run: pnpm --filter @topsprep/db exec tsx seed-data/build-uml-playground-questions.ts */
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

const START = 'ellipse;html=1;fillColor=#000000;verticalLabelPosition=bottom;verticalAlign=top;';
const FINAL =
  'shape=endState;html=1;fillColor=#000000;verticalLabelPosition=bottom;verticalAlign=top;';
const ACTION = 'rounded=1;whiteSpace=wrap;html=1;arcSize=30;';
const DECISION = 'rhombus;whiteSpace=wrap;html=1;';
const STATE = 'rounded=1;whiteSpace=wrap;html=1;arcSize=30;';

interface SeqMessage {
  from: string;
  to: string;
  text: string;
  isReturn?: boolean;
}

const GEN = INHERIT;
const REAL = `dashed=1;endArrow=block;endFill=0;endSize=12;${LABEL_BG}`;
const AGG = `startArrow=diamondThin;startFill=0;startSize=14;endArrow=none;${LABEL_BG}`;
const BAR = 'rounded=0;html=1;fillColor=#000000;';
const LANE = 'swimlane;whiteSpace=wrap;html=1;startSize=26;fontStyle=1;';
const TEXT = 'text;html=1;align=left;verticalAlign=middle;';
const DIVIDER = 'shape=line;dashed=1;html=1;strokeWidth=1;';
const FRAME =
  'shape=umlFrame;whiteSpace=wrap;html=1;width=40;height=22;fillColor=none;verticalAlign=top;';

interface SeqFrame {
  kind: string;
  start: number;
  end: number;
  guards: { text: string; at: number; divider?: boolean }[];
}

/** Sequence diagram with optional combined fragments (alt / loop) and self-messages. */
function seq(
  lifelines: { id: string; name: string }[],
  messages: SeqMessage[],
  frames: SeqFrame[] = [],
): string {
  const top = 20;
  const first = 110;
  const step = 45;
  const height = first - top + messages.length * step + 30;
  const my = (i: number): number => first + i * step;
  const cx = (id: string): number => 40 + lifelines.findIndex((l) => l.id === id) * 190 + 50;
  const cells: Cell[] = [];
  frames.forEach((f, fi) => {
    const y0 = my(f.start) - 48;
    const y1 = my(f.end) + 25;
    cells.push(cell(`fr${fi}`, f.kind, FRAME, 20, y0, (lifelines.length - 1) * 190 + 140, y1 - y0));
    f.guards.forEach((g, gi) => {
      if (g.divider)
        cells.push(
          cell(
            `dv${fi}_${gi}`,
            '',
            DIVIDER,
            20,
            my(g.at) - 27,
            (lifelines.length - 1) * 190 + 140,
            10,
          ),
        );
      const ty = g.divider ? my(g.at) - 46 : y0 + 2;
      cells.push(cell(`gd${fi}_${gi}`, g.text, TEXT, 70, ty, 200, 20));
    });
  });
  lifelines.forEach((l, i) =>
    cells.push(cell(l.id, l.name, LIFELINE, 40 + i * 190, top, 100, height)),
  );
  const links = messages.map((m, i) => {
    const frac = ((my(i) - top) / height).toFixed(4);
    const text = `${i + 1}: ${m.text}`;
    if (m.from === m.to) {
      const frac2 = ((my(i) + 22 - top) / height).toFixed(4);
      const x = cx(m.from) + 50;
      return link(
        m.from,
        m.to,
        text,
        `${MESSAGE}align=left;exitX=0.5;exitY=${frac};exitDx=0;exitDy=0;entryX=0.5;entryY=${frac2};entryDx=0;entryDy=0;`,
        [
          [x, my(i)],
          [x, my(i) + 22],
        ],
      );
    }
    const c = `exitX=0.5;exitY=${frac};exitDx=0;exitDy=0;entryX=0.5;entryY=${frac};entryDx=0;entryDy=0;`;
    return link(m.from, m.to, text, (m.isReturn ? RETURN : MESSAGE) + c);
  });
  return model(cells, links);
}

const m = (from: string, to: string, text: string, isReturn = false): SeqMessage => ({
  from,
  to,
  text,
  isReturn,
});
const IN = '<<include>>';
const EX = '<<extend>>';
const UC = USE_CASE_SHAPE;

// ------------------------------ USE CASE ------------------------------
const q1 = (): string =>
  model(
    [
      cell('b', 'Library', BOUNDARY, 170, 20, 470, 340),
      cell('member', 'Member', ACTOR, 60, 130, 30, 60),
      cell('lib', 'Librarian', ACTOR, 720, 250, 30, 60),
      cell('u1', 'Search Catalog', UC, 260, 60, 150, 60),
      cell('u2', 'Borrow Book', UC, 260, 160, 150, 60),
      cell('u3', 'Register Book', UC, 260, 260, 150, 60),
    ],
    [link('member', 'u1', '', LINE), link('member', 'u2', '', LINE), link('lib', 'u3', '', LINE)],
  );

const q2 = (): string =>
  model(
    [
      cell('b', 'Online Store', BOUNDARY, 170, 20, 480, 360),
      cell('cust', 'Customer', ACTOR, 60, 170, 30, 60),
      cell('u1', 'Log In', UC, 200, 60, 140, 60),
      cell('u2', 'Place Order', UC, 200, 170, 140, 60),
      cell('u3', 'Process Payment', UC, 460, 170, 160, 60),
      cell('u4', 'Apply Coupon', UC, 200, 280, 140, 60),
    ],
    [
      link('cust', 'u2', '', LINE),
      link('u2', 'u1', IN, DASHED_OPEN),
      link('u2', 'u3', IN, DASHED_OPEN),
      link('u4', 'u2', EX, DASHED_OPEN),
    ],
  );

const q3 = (): string =>
  model(
    [
      cell('b', 'ATM System', BOUNDARY, 170, 20, 470, 300),
      cell('cust', 'Bank Customer', ACTOR, 60, 130, 30, 60),
      cell('bank', 'Bank System', ACTOR, 720, 130, 30, 60),
      cell('u1', 'Withdraw Cash', UC, 200, 60, 150, 60),
      cell('u2', 'Check Balance', UC, 200, 200, 150, 60),
      cell('u3', 'Verify PIN', UC, 450, 130, 150, 60),
    ],
    [
      link('cust', 'u1', '', LINE),
      link('cust', 'u2', '', LINE),
      link('bank', 'u3', '', LINE),
      link('u1', 'u3', IN, DASHED_OPEN),
      link('u2', 'u3', IN, DASHED_OPEN),
    ],
  );

const q4 = (): string =>
  model(
    [
      cell('b', 'School Portal', BOUNDARY, 190, 20, 440, 420),
      cell('stu', 'Student', ACTOR, 60, 70, 30, 60),
      cell('tea', 'Teacher', ACTOR, 60, 190, 30, 60),
      cell('adm', 'Admin', ACTOR, 60, 310, 30, 60),
      cell('reg', 'Registered User', ACTOR, 740, 190, 30, 60),
      cell('u1', 'Log In', UC, 450, 190, 130, 60),
      cell('u2', 'Enroll in Subject', UC, 220, 50, 150, 60),
      cell('u3', 'View Grades', UC, 220, 130, 150, 60),
      cell('u4', 'Encode Grades', UC, 220, 240, 150, 60),
      cell('u5', 'Manage Accounts', UC, 220, 340, 150, 60),
    ],
    [
      link('stu', 'reg', '', GEN, [
        [75, 10],
        [755, 10],
      ]),
      link('tea', 'reg', '', GEN, [
        [75, 450],
        [755, 450],
      ]),
      link('adm', 'reg', '', GEN, [
        [75, 470],
        [755, 470],
      ]),
      link('reg', 'u1', '', LINE),
      link('stu', 'u2', '', LINE),
      link('stu', 'u3', '', LINE),
      link('tea', 'u4', '', LINE),
      link('adm', 'u5', '', LINE),
    ],
  );

const q5 = (): string =>
  model(
    [
      cell('b', 'Ride-Hailing App', BOUNDARY, 170, 20, 480, 420),
      cell('pas', 'Passenger', ACTOR, 60, 130, 30, 60),
      cell('drv', 'Driver', ACTOR, 60, 310, 30, 60),
      cell('gw', 'Payment Gateway', ACTOR, 740, 250, 30, 60),
      cell('u1', 'Request Ride', UC, 200, 60, 140, 60),
      cell('u2', 'Schedule Ride', UC, 450, 60, 140, 60),
      cell('u3', 'Accept Ride', UC, 200, 300, 140, 60),
      cell('u4', 'Complete Trip', UC, 200, 180, 140, 60),
      cell('u5', 'Pay Fare', UC, 450, 180, 140, 60),
    ],
    [
      link('pas', 'u1', '', LINE),
      link('pas', 'u4', '', LINE),
      link('drv', 'u3', '', LINE),
      link('gw', 'u5', '', LINE),
      link('u2', 'u1', EX, DASHED_OPEN),
      link('u4', 'u5', IN, DASHED_OPEN),
    ],
  );

// ------------------------------ CLASS ------------------------------
const q6 = (): string =>
  model(
    [
      ...classBox(
        'stu',
        'Student',
        60,
        60,
        190,
        ['- name: String', '- id: String'],
        ['+ enroll()'],
      ),
      ...classBox('crs', 'Course', 420, 60, 190, ['- title: String', '- credits: int'], null),
    ],
    [link('stu', 'crs', '* takes *', LINE)],
  );

const q7 = (): string =>
  model(
    [
      ...classBox('veh', 'Vehicle', 230, 40, 200, ['- plateNumber: String'], null),
      ...classBox('car', 'Car', 60, 250, 190, ['- doorCount: int'], null),
      ...classBox('mot', 'Motorcycle', 420, 250, 190, ['- hasSidecar: boolean'], null),
    ],
    [link('car', 'veh', '', GEN), link('mot', 'veh', '', GEN)],
  );

const q8 = (): string =>
  model(
    [
      ...classBox('cus', 'Customer', 30, 60, 160, ['- name: String'], null),
      ...classBox('ord', 'Order', 280, 60, 160, ['- orderDate: Date'], null),
      ...classBox('ol', 'OrderLine', 530, 60, 160, ['- quantity: int'], null),
      ...classBox('prd', 'Product', 530, 260, 160, ['- name: String', '- price: double'], null),
    ],
    [
      link('cus', 'ord', '1 places 0..*', LINE),
      link('ord', 'ol', '1 contains 1..*', COMPOSITION),
      link('ol', 'prd', '* refers to 1', LINE),
    ],
  );

const q9 = (): string =>
  model(
    [
      ...classBox('shp', '<<abstract>><br>Shape', 230, 40, 200, [], ['+ area(): double']),
      ...classBox('cir', 'Circle', 40, 260, 190, ['- radius: double'], ['+ area(): double']),
      ...classBox(
        'rec',
        'Rectangle',
        400,
        260,
        190,
        ['- width: double', '- height: double'],
        ['+ area(): double'],
      ),
      ...classBox('drw', 'Drawing', 700, 40, 160, [], null),
    ],
    [
      link('cir', 'shp', '', GEN),
      link('rec', 'shp', '', GEN),
      link('drw', 'shp', '0..* holds', AGG),
    ],
  );

const q10 = (): string =>
  model(
    [
      ...classBox(
        'pp',
        '<<interface>><br>PaymentProcessor',
        280,
        40,
        220,
        [],
        ['+ pay(amount: double): boolean'],
      ),
      ...classBox(
        'cc',
        'CreditCardPayment',
        80,
        260,
        200,
        ['- cardNumber: String'],
        ['+ pay(amount: double): boolean'],
      ),
      ...classBox(
        'ew',
        'EWalletPayment',
        400,
        260,
        200,
        ['- walletId: String'],
        ['+ pay(amount: double): boolean'],
      ),
      ...classBox('co', 'Checkout', 640, 40, 160, [], ['+ completeOrder()']),
    ],
    [link('cc', 'pp', '', REAL), link('ew', 'pp', '', REAL), link('co', 'pp', 'uses', ARROW)],
  );

// ------------------------------ SEQUENCE ------------------------------
const q11 = (): string =>
  seq(
    [
      { id: 'u', name: 'User' },
      { id: 'lp', name: 'LoginPage' },
      { id: 'as', name: 'AuthService' },
    ],
    [
      m('u', 'lp', 'submit(email, password)'),
      m('lp', 'as', 'verify(email, password)'),
      m('as', 'lp', 'result', true),
      m('lp', 'u', 'showDashboard()', true),
    ],
  );

const q12 = (): string =>
  seq(
    [
      { id: 'c', name: 'Customer' },
      { id: 'a', name: 'ATM' },
      { id: 'b', name: 'Bank' },
    ],
    [
      m('c', 'a', 'withdraw(amount)'),
      m('a', 'b', 'getBalance()'),
      m('b', 'a', 'balance', true),
      m('a', 'c', 'dispenseCash(amount)'),
      m('a', 'c', 'showError()'),
    ],
    [
      {
        kind: 'alt',
        start: 3,
        end: 4,
        guards: [
          { text: '[balance >= amount]', at: 3 },
          { text: '[else]', at: 4, divider: true },
        ],
      },
    ],
  );

const q13 = (): string =>
  seq(
    [
      { id: 'cl', name: 'Client' },
      { id: 'os', name: 'OrderService' },
      { id: 'inv', name: 'InventoryService' },
      { id: 'pay', name: 'PaymentService' },
    ],
    [
      m('cl', 'os', 'placeOrder(items)'),
      m('os', 'inv', 'reserve(items)'),
      m('inv', 'os', 'reserved', true),
      m('os', 'pay', 'charge(amount)'),
      m('pay', 'os', 'chargeResult', true),
      m('os', 'inv', 'release(items)'),
      m('os', 'cl', 'orderFailed', true),
      m('os', 'cl', 'orderConfirmed', true),
    ],
    [
      {
        kind: 'alt',
        start: 5,
        end: 7,
        guards: [
          { text: '[charge failed]', at: 5 },
          { text: '[else]', at: 7, divider: true },
        ],
      },
    ],
  );

const q14 = (): string =>
  seq(
    [
      { id: 'br', name: 'Browser' },
      { id: 'cs', name: 'ChatServer' },
      { id: 'db', name: 'Database' },
    ],
    [
      m('br', 'cs', 'getMessages()'),
      m('cs', 'db', 'query(since)'),
      m('db', 'cs', 'rows', true),
      m('cs', 'br', 'messages', true),
      m('br', 'br', 'render()'),
    ],
    [{ kind: 'loop', start: 0, end: 4, guards: [{ text: '[until logout]', at: 0 }] }],
  );

// ------------------------------ ACTIVITY ------------------------------
const q15 = (): string => {
  const names = ['Select Item', 'Add to Cart', 'Checkout', 'Pay', 'Receive Confirmation'];
  const cells = [
    cell('st', 'Start', START, 195, 20, 30, 30),
    ...names.map((n, i) => cell(`a${i}`, n, ACTION, 140, 90 + i * 80, 140, 50)),
    cell('en', 'End', FINAL, 195, 90 + names.length * 80, 30, 30),
  ];
  const links = [
    link('st', 'a0', '', ARROW),
    ...names.slice(1).map((_, i) => link(`a${i}`, `a${i + 1}`, '', ARROW)),
    link(`a${names.length - 1}`, 'en', '', ARROW),
  ];
  return model(cells, links);
};

const q16 = (): string =>
  model(
    [
      cell('st', 'Start', START, 245, 20, 30, 30),
      cell('a1', 'Submit Request', ACTION, 190, 90, 140, 50),
      cell('a2', 'Review Request', ACTION, 190, 180, 140, 50),
      cell('d1', 'Approved?', DECISION, 180, 270, 160, 80),
      cell('a3', 'Record Leave', ACTION, 60, 410, 140, 50),
      cell('a4', 'Notify Employee', ACTION, 320, 410, 140, 50),
      cell('en', 'End', FINAL, 245, 520, 30, 30),
    ],
    [
      link('st', 'a1', '', ARROW),
      link('a1', 'a2', '', ARROW),
      link('a2', 'd1', '', ARROW),
      link('d1', 'a3', '[approved]', ARROW),
      link('d1', 'a4', '[rejected]', ARROW),
      link('a3', 'en', '', ARROW),
      link('a4', 'en', '', ARROW),
    ],
  );

const q17 = (): string =>
  model(
    [
      cell('lw', 'Warehouse', LANE, 40, 20, 280, 560),
      cell('lb', 'Billing', LANE, 320, 20, 280, 560),
      cell('st', 'Start', START, 165, 60, 30, 30),
      cell('a1', 'Confirm Order', ACTION, 110, 110, 140, 45),
      cell('f1', '', BAR, 120, 190, 360, 8),
      cell('a2', 'Pack Items', ACTION, 110, 240, 140, 45),
      cell('a3', 'Prepare Invoice', ACTION, 390, 240, 140, 45),
      cell('j1', '', BAR, 120, 330, 360, 8),
      cell('a4', 'Ship Order', ACTION, 110, 380, 140, 45),
      cell('en', 'End', FINAL, 165, 470, 30, 30),
    ],
    [
      link('st', 'a1', '', ARROW),
      link('a1', 'f1', '', ARROW),
      link('f1', 'a2', '', ARROW),
      link('f1', 'a3', '', ARROW),
      link('a2', 'j1', '', ARROW),
      link('a3', 'j1', '', ARROW),
      link('j1', 'a4', '', ARROW),
      link('a4', 'en', '', ARROW),
    ],
  );

// ------------------------------ STATE ------------------------------
const q18 = (): string =>
  model(
    [
      cell('init', 'Start', START, 90, 135, 30, 30),
      cell('red', 'Red', STATE, 190, 120, 120, 60),
      cell('grn', 'Green', STATE, 410, 120, 120, 60),
      cell('yel', 'Yellow', STATE, 300, 290, 120, 60),
    ],
    [
      link('init', 'red', '', ARROW),
      link('red', 'grn', 'timer', ARROW),
      link('grn', 'yel', 'timer', ARROW),
      link('yel', 'red', 'timer', ARROW),
    ],
  );

const q19 = (): string =>
  model(
    [
      cell('init', 'Start', START, 30, 135, 30, 30),
      cell('s1', 'Created', STATE, 110, 120, 120, 60),
      cell('s2', 'Paid', STATE, 320, 120, 120, 60),
      cell('s3', 'Shipped', STATE, 530, 120, 120, 60),
      cell('s4', 'Delivered', STATE, 740, 120, 120, 60),
      cell('s5', 'Cancelled', STATE, 215, 300, 120, 60),
      cell('fin', 'End', FINAL, 465, 470, 30, 30),
    ],
    [
      link('init', 's1', '', ARROW),
      link('s1', 's2', 'pay', ARROW),
      link('s2', 's3', 'ship', ARROW),
      link('s3', 's4', 'deliver', ARROW),
      link('s1', 's5', 'cancel', ARROW),
      link('s2', 's5', 'cancel', ARROW),
      link('s4', 'fin', '', ARROW, [[800, 485]]),
      link('s5', 'fin', '', ARROW, [[275, 485]]),
    ],
  );

const q20 = (): string =>
  model(
    [
      cell('init', 'Start', START, 30, 135, 30, 30),
      cell('s1', 'Active', STATE, 110, 120, 120, 60),
      cell('s2', 'Locked', STATE, 450, 120, 120, 60),
      cell('s3', 'Disabled', STATE, 280, 330, 120, 60),
    ],
    [
      link('init', 's1', '', ARROW),
      link(
        's1',
        's2',
        'failedLogin [count == 3]',
        `${ARROW}exitX=1;exitY=0.3;exitDx=0;exitDy=0;entryX=0;entryY=0.3;entryDx=0;entryDy=0;`,
      ),
      link(
        's2',
        's1',
        'after 30 min',
        `${ARROW}exitX=0;exitY=0.7;exitDx=0;exitDy=0;entryX=1;entryY=0.7;entryDx=0;entryDy=0;`,
      ),
      link(
        's1',
        's3',
        'adminDisable',
        `${ARROW}exitX=0.3;exitY=1;exitDx=0;exitDy=0;entryX=0.2;entryY=0;entryDx=0;entryDy=0;`,
      ),
      link('s2', 's3', 'adminDisable', ARROW),
      link(
        's3',
        's1',
        'reEnable',
        `${ARROW}exitX=0;exitY=0.3;exitDx=0;exitDy=0;entryX=0.7;entryY=1;entryDx=0;entryDy=0;`,
      ),
    ],
  );

// ------------------------------ ENTRIES ------------------------------
interface Entry {
  question: string;
  practicalKind: string;
  topicCode: string;
  criticalThinkingScore: 40 | 60 | 80 | 100;
  modelDiagramXml: string;
}
const OOA = '1.4.1.2'; // Object-Oriented Analysis and the Modeling Concept
const OOD = '1.4.2.6'; // Static Modeling and Dynamic Modeling (class diagrams)
const UMLT = '1.4.2.6'; // Static Modeling and Dynamic Modeling

const e = (
  practicalKind: string,
  topicCode: string,
  criticalThinkingScore: 40 | 60 | 80 | 100,
  question: string,
  build: () => string,
): Entry => ({
  practicalKind,
  topicCode,
  criticalThinkingScore,
  question,
  modelDiagramXml: build(),
});

const entries: Entry[] = [
  e(
    'USE_CASE',
    OOA,
    40,
    'A library lets Members search the catalog and borrow books. Librarians register new books in the system. Draw a UML use case diagram of the Library. Show a system boundary, 2 actors (Member and Librarian) and 3 use cases (Search Catalog, Borrow Book, Register Book), and connect each actor only to the use cases they perform.',
    q1,
  ),
  e(
    'USE_CASE',
    OOA,
    60,
    'An online store lets Customers place orders. A customer must log in first, and every order always includes payment processing. A customer may optionally apply a coupon while ordering. Draw a UML use case diagram with a system boundary, 1 actor (Customer) and 4 use cases (Log In, Place Order, Process Payment, Apply Coupon). Show the two mandatory relationships with <<include>> and the optional one with <<extend>>, using the correct arrow directions.',
    q2,
  ),
  e(
    'USE_CASE',
    OOA,
    60,
    'At an ATM, a Bank Customer can withdraw cash and check an account balance. Both actions require the PIN to be verified, and the Bank System takes part in the PIN verification. Draw a UML use case diagram with a system boundary, 2 actors (Bank Customer and Bank System) and 3 use cases (Withdraw Cash, Check Balance, Verify PIN). Show both <<include>> relationships.',
    q3,
  ),
  e(
    'USE_CASE',
    OOA,
    80,
    'A school portal has three kinds of users. Students enroll in subjects and view their grades, Teachers encode grades, and Admins manage accounts. All three kinds of user are Registered Users and share the Log In function. Draw a UML use case diagram with a system boundary, the actors Student, Teacher and Admin, a generalization from each of them to a Registered User actor, and 5 use cases (Log In, Enroll in Subject, View Grades, Encode Grades, Manage Accounts). Connect Log In to Registered User and each other use case only to the actor who performs it.',
    q4,
  ),
  e(
    'USE_CASE',
    OOA,
    100,
    'A ride-hailing app lets Passengers request rides, and a passenger may optionally schedule a ride for later. Drivers accept ride requests. When a trip is completed the app always collects the fare through an external Payment Gateway. Draw a UML use case diagram with a system boundary, 3 actors (Passenger, Driver, Payment Gateway) and 5 use cases (Request Ride, Schedule Ride, Accept Ride, Complete Trip, Pay Fare). Show Schedule Ride as an <<extend>> of Request Ride and Pay Fare as an <<include>> of Complete Trip, and connect the Payment Gateway to the payment use case.',
    q5,
  ),
  e(
    'CLASS',
    OOA,
    40,
    'In a school system, a Student has a name and an ID and can enroll. A Course has a title and a number of credits. A student can take many courses, and a course can have many students. Draw a UML class diagram with 2 classes (Student and Course). Show the attributes with their types, the enroll operation, and the association with the multiplicity * on both ends.',
    q6,
  ),
  e(
    'CLASS',
    OOD,
    60,
    'A Vehicle has a plate number. A Car is a kind of vehicle with a door count, and a Motorcycle is a kind of vehicle that may have a sidecar. Draw a UML class diagram with 3 classes (Vehicle, Car, Motorcycle). Give each class its attributes with types and show the inheritance relationship with the correct arrow.',
    q7,
  ),
  e(
    'CLASS',
    OOD,
    60,
    'A Customer places many Orders. Each Order consists of one or more OrderLines, and an order line cannot exist without its order. Each OrderLine refers to exactly one Product. Draw a UML class diagram with 4 classes (Customer, Order, OrderLine, Product). Show the Order-OrderLine relationship as composition, and add multiplicities on every association.',
    q8,
  ),
  e(
    'CLASS',
    OOD,
    80,
    'A drawing program has an abstract class Shape with an abstract operation area() that returns a double. Circle (radius) and Rectangle (width and height) are concrete shapes that implement area(). A Drawing holds any number of shapes and may be empty, but the shapes can exist without the drawing. Draw a UML class diagram with 4 classes (Shape, Circle, Rectangle, Drawing). Mark Shape as abstract, show inheritance with the correct arrow, and show the Drawing-Shape relationship as aggregation with its multiplicity.',
    q9,
  ),
  e(
    'CLASS',
    OOD,
    100,
    'A checkout module must work with several payment methods without knowing which one is used. A PaymentProcessor interface declares pay(amount) that returns a boolean. CreditCardPayment and EWalletPayment both implement this interface. The Checkout class uses a PaymentProcessor but has no direct link to either concrete class. Draw a UML class diagram with 4 classifiers (PaymentProcessor, CreditCardPayment, EWalletPayment, Checkout). Mark the interface, show the two realization relationships with dashed arrows, and show Checkout depending only on the interface.',
    q10,
  ),
  e(
    'SEQUENCE',
    UMLT,
    40,
    'A user logs in to a web app. The User submits an email and password to the LoginPage. The LoginPage asks the AuthService to verify them, the AuthService returns the result, and the LoginPage then shows the dashboard to the user. Draw a UML sequence diagram with 3 lifelines (User, LoginPage, AuthService) and 4 numbered messages in order. Use dashed arrows for return messages.',
    q11,
  ),
  e(
    'SEQUENCE',
    UMLT,
    60,
    'A Customer withdraws cash at an ATM. The ATM asks the Bank for the account balance. If the balance is enough, the ATM dispenses the cash; otherwise the ATM shows an error. Draw a UML sequence diagram with 3 lifelines (Customer, ATM, Bank) and numbered messages in order. Use an alt combined fragment with the guards [balance >= amount] and [else], and a dashed arrow for the balance reply.',
    q12,
  ),
  e(
    'SEQUENCE',
    UMLT,
    80,
    'A Client places an order with the OrderService. The OrderService reserves the items with the InventoryService and then charges the customer through the PaymentService. If the charge fails, the OrderService releases the reserved items and tells the client that the order failed; otherwise it tells the client that the order is confirmed. Draw a UML sequence diagram with 4 lifelines (Client, OrderService, InventoryService, PaymentService), numbered messages in the correct order, dashed return messages, and an alt fragment for the two outcomes.',
    q13,
  ),
  e(
    'SEQUENCE',
    UMLT,
    100,
    'A chat web app keeps checking for new messages until the user logs out. On every round the Browser calls getMessages() on the ChatServer, the ChatServer queries the Database for rows newer than the last check, returns the messages to the browser, and the browser then renders them on screen. Draw a UML sequence diagram with 3 lifelines (Browser, ChatServer, Database). Put the repeating messages inside a loop fragment with the guard [until logout], show the replies as dashed return messages, and show the rendering as a self-message on the Browser.',
    q14,
  ),
  e(
    'ACTIVITY',
    UMLT,
    40,
    'Making an online purchase takes these steps in order: select an item, add it to the cart, check out, pay, and receive a confirmation. Draw a UML activity diagram with one initial node, one final node and 5 action nodes connected in the correct order.',
    q15,
  ),
  e(
    'ACTIVITY',
    UMLT,
    60,
    'An employee submits a leave request and the manager reviews it. If the request is approved, HR records the leave. If it is rejected, the employee is notified. Draw a UML activity diagram with one initial node, one final node, 1 decision node and at least 4 action nodes. Label the two decision branches with guard conditions.',
    q16,
  ),
  e(
    'ACTIVITY',
    UMLT,
    100,
    'In an order fulfillment process, the Warehouse confirms the order. After that, the Warehouse packs the items and Billing prepares the invoice at the same time. Both must be finished before the Warehouse ships the order. Draw a UML activity diagram with 2 swimlanes (Warehouse and Billing), one initial node, one final node, a fork and a join, and 4 action nodes (Confirm Order, Pack Items, Prepare Invoice, Ship Order) placed in the correct lanes.',
    q17,
  ),
  e(
    'STATE',
    UMLT,
    40,
    'A traffic light changes from Red to Green, then from Green to Yellow, then from Yellow back to Red, each time a timer expires. It starts in the Red state. Draw a UML state machine diagram with an initial state and 3 states (Red, Green, Yellow). Label every transition with its trigger event.',
    q18,
  ),
  e(
    'STATE',
    UMLT,
    60,
    'An online Order starts as Created. It becomes Paid when payment is received, Shipped when it is sent out, and Delivered when it arrives. The order can be cancelled only before it is shipped, that is, while it is Created or Paid. Draw a UML state machine diagram with an initial state, a final state and 5 states (Created, Paid, Shipped, Delivered, Cancelled). Label every transition with its trigger event, and make sure Shipped has no cancel transition.',
    q19,
  ),
  e(
    'STATE',
    UMLT,
    80,
    'A user account starts as Active. After 3 failed logins it becomes Locked, and after 30 minutes it returns to Active. An administrator can disable the account while it is Active or Locked. A Disabled account can be re-enabled by an administrator and then becomes Active again. Draw a UML state machine diagram with an initial state and 3 states (Active, Locked, Disabled). Label every transition with its trigger event, and include the guard [count == 3] and the time event after 30 min where they apply.',
    q20,
  ),
];

const outPath = resolve(dirname(fileURLToPath(import.meta.url)), 'uml-playground-questions.json');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(entries, null, 2)}\n`, 'utf8');
console.warn(`Wrote ${entries.length} questions to ${outPath}`);
