import type { Card, GEdge, GNode } from './diagram-kit.js';
import { build, spec, type Spec } from './uml-specs.js';

const ER_NOTATION = '2.1.2.6'; // ER Notation
const REL_MODEL = '2.1.2.4'; // Relationships in Data Modeling
const ER_EXTENDED = '2.1.2.7'; // Extended ER Model
const DATA_MODEL = '2.1.2.1'; // Data Modeling
const WEB_ARCH = '3.1.1.2'; // Web-Based Architecture
const SW_STYLE = '1.4.2.4'; // Software Architecture Style
const SW_ARCH = '1.4.2.3'; // Software Architecture Design
const OOA = '1.4.1.2';
const ETL = '2.5.1.6'; // ETL Processes
const NET_SEC = '3.5.2.12'; // Network Security Architecture
const HA = '3.1.1.11'; // HA Architecture Design
const IOT = '3.3.2.10'; // IoT Architecture
const CLOUD = '3.1.2.8'; // Cloud Service and Deployment Models

const ent = (id: string, text: string, col: number, row: number, attrs: string[]): GNode => ({
  id,
  kind: 'entity',
  text,
  col,
  row,
  attrs,
});
const rel = (
  from: string,
  to: string,
  text: string,
  cards: [Card, Card] = ['one', 'zeroMany'],
  via?: [number, number][],
): GEdge => ({ from, to, text, er: cards, via });

const ER_RULE =
  "Mark each primary key with PK and each foreign key with FK inside the entities, and show every relationship with its cardinality (crow's foot notation).";

// ------------------------------ ERD ------------------------------
const erds: Spec[] = [
  spec(
    'ERD',
    ER_NOTATION,
    60,
    `A clinic keeps appointments. Draw an ERD with 3 entities: Patient (patientId, name, birthDate, phone), Doctor (doctorId, name, specialty) and Appointment (appointmentId, patientId, doctorId, appointmentDate, status). A patient can have many appointments, a doctor can have many appointments, and every appointment is for exactly one patient and one doctor. ${ER_RULE}`,
    build(
      'erd-clinic',
      [
        ent('patient', 'Patient', 0, 0, ['PK  patientId', 'name', 'birthDate', 'phone']),
        ent('appt', 'Appointment', 1.7, 0, [
          'PK  appointmentId',
          'FK  patientId',
          'FK  doctorId',
          'appointmentDate',
          'status',
        ]),
        ent('doctor', 'Doctor', 3.4, 0, ['PK  doctorId', 'name', 'specialty']),
      ],
      [rel('patient', 'appt', 'books'), rel('doctor', 'appt', 'attends')],
    ),
  ),
  spec(
    'ERD',
    ER_NOTATION,
    80,
    `An online store records orders. Draw an ERD with 4 entities: Customer (customerId, name, email), Order (orderId, customerId, orderDate, status), OrderItem (orderId, productId, quantity, unitPrice) and Product (productId, name, price). A customer places many orders, an order has one or more order items, and each order item refers to one product (a product can appear in many order items). OrderItem has a composite primary key of orderId and productId. ${ER_RULE}`,
    build(
      'erd-store',
      [
        ent('cust', 'Customer', 0, 0, ['PK  customerId', 'name', 'email']),
        ent('order', 'Order', 1.7, 0, ['PK  orderId', 'FK  customerId', 'orderDate', 'status']),
        ent('item', 'OrderItem', 3.4, 0, [
          'PK, FK  orderId',
          'PK, FK  productId',
          'quantity',
          'unitPrice',
        ]),
        ent('product', 'Product', 3.4, 2.4, ['PK  productId', 'name', 'price']),
      ],
      [
        rel('cust', 'order', 'places'),
        rel('order', 'item', 'contains', ['one', 'many']),
        rel('product', 'item', 'appears in'),
      ],
    ),
  ),
  spec(
    'ERD',
    ER_NOTATION,
    80,
    `A library lends books. Draw an ERD with 4 entities: Member (memberId, name, email, joinDate), Book (bookId, title, isbn, publisherId), Loan (loanId, memberId, bookId, loanDate, dueDate, returnDate) and Publisher (publisherId, name, country). A member can borrow many books over time, a book can be lent many times, and each loan is for one member and one book. A publisher publishes many books and each book has exactly one publisher. ${ER_RULE}`,
    build(
      'erd-library',
      [
        ent('member', 'Member', 0, 0, ['PK  memberId', 'name', 'email', 'joinDate']),
        ent('loan', 'Loan', 1.7, 0, [
          'PK  loanId',
          'FK  memberId',
          'FK  bookId',
          'loanDate',
          'dueDate',
          'returnDate',
        ]),
        ent('book', 'Book', 3.4, 0, ['PK  bookId', 'title', 'isbn', 'FK  publisherId']),
        ent('pub', 'Publisher', 3.4, 2.5, ['PK  publisherId', 'name', 'country']),
      ],
      [
        rel('member', 'loan', 'borrows'),
        rel('book', 'loan', 'is lent in'),
        rel('pub', 'book', 'publishes'),
      ],
    ),
  ),
  spec(
    'ERD',
    REL_MODEL,
    60,
    `A hotel manages room bookings. Draw an ERD with 4 entities: Guest (guestId, name, email, phone), Booking (bookingId, guestId, roomId, checkIn, checkOut), Room (roomId, roomNo, floor, roomTypeId) and RoomType (roomTypeId, typeName, ratePerNight). A guest can make many bookings, a room can be booked many times, each booking is for exactly one guest and one room, and each room has exactly one room type (a room type applies to many rooms). ${ER_RULE}`,
    build(
      'erd-hotel',
      [
        ent('guest', 'Guest', 0, 0, ['PK  guestId', 'name', 'email', 'phone']),
        ent('booking', 'Booking', 1.7, 0, [
          'PK  bookingId',
          'FK  guestId',
          'FK  roomId',
          'checkIn',
          'checkOut',
        ]),
        ent('room', 'Room', 3.4, 0, ['PK  roomId', 'roomNo', 'floor', 'FK  roomTypeId']),
        ent('rtype', 'RoomType', 3.4, 2.5, ['PK  roomTypeId', 'typeName', 'ratePerNight']),
      ],
      [
        rel('guest', 'booking', 'makes'),
        rel('room', 'booking', 'is booked in'),
        rel('rtype', 'room', 'classifies'),
      ],
    ),
  ),
  spec(
    'ERD',
    REL_MODEL,
    100,
    `A university records enrollments. Draw an ERD with 5 entities: Student (studentId, name, email), Course (courseId, title, credits, departmentId, professorId), Enrollment (studentId, courseId, semester, grade), Department (departmentId, name) and Professor (professorId, name, office). Students and courses are many-to-many, resolved by Enrollment with a composite primary key of studentId and courseId. A department offers many courses, and a professor teaches many courses; each course belongs to exactly one department and is taught by exactly one professor. ${ER_RULE}`,
    build(
      'erd-university',
      [
        ent('student', 'Student', 0, 0, ['PK  studentId', 'name', 'email']),
        ent('enroll', 'Enrollment', 1.7, 0, [
          'PK, FK  studentId',
          'PK, FK  courseId',
          'semester',
          'grade',
        ]),
        ent('course', 'Course', 3.4, 0, [
          'PK  courseId',
          'title',
          'credits',
          'FK  departmentId',
          'FK  professorId',
        ]),
        ent('prof', 'Professor', 1.7, 2.7, ['PK  professorId', 'name', 'office']),
        ent('dept', 'Department', 3.4, 2.7, ['PK  departmentId', 'name']),
      ],
      [
        rel('student', 'enroll', 'enrolls in'),
        rel('course', 'enroll', 'has'),
        rel('prof', 'course', 'teaches'),
        rel('dept', 'course', 'offers'),
      ],
    ),
  ),
  spec(
    'ERD',
    ER_EXTENDED,
    100,
    `A music streaming service stores artists, albums, tracks and playlists. Draw an ERD with 6 entities: Artist (artistId, name, country), Album (albumId, artistId, title, releaseYear), Track (trackId, albumId, title, durationSec), User (userId, username, email), Playlist (playlistId, userId, name) and PlaylistTrack (playlistId, trackId, position). An artist has many albums, an album has many tracks, a user owns many playlists, and playlists and tracks are many-to-many, resolved by PlaylistTrack with a composite primary key of playlistId and trackId. ${ER_RULE}`,
    build(
      'erd-music',
      [
        ent('artist', 'Artist', 0, 0, ['PK  artistId', 'name', 'country']),
        ent('album', 'Album', 1.7, 0, ['PK  albumId', 'FK  artistId', 'title', 'releaseYear']),
        ent('track', 'Track', 3.4, 0, ['PK  trackId', 'FK  albumId', 'title', 'durationSec']),
        ent('user', 'User', 0, 2.7, ['PK  userId', 'username', 'email']),
        ent('playlist', 'Playlist', 1.7, 2.7, ['PK  playlistId', 'FK  userId', 'name']),
        ent('pt', 'PlaylistTrack', 3.4, 2.7, ['PK, FK  playlistId', 'PK, FK  trackId', 'position']),
      ],
      [
        rel('artist', 'album', 'releases'),
        rel('album', 'track', 'contains'),
        rel('user', 'playlist', 'owns'),
        rel('playlist', 'pt', 'lists'),
        rel('track', 'pt', 'appears in'),
      ],
    ),
  ),
  spec(
    'ERD',
    DATA_MODEL,
    60,
    `A car rental company tracks rentals. Draw an ERD with 4 entities: Customer (customerId, name, licenseNo, phone), Rental (rentalId, customerId, carId, startDate, endDate, totalCost), Car (carId, plateNo, model, dailyRate, branchId) and Branch (branchId, name, city). A customer can make many rentals, a car can be rented many times, each rental is for one customer and one car, and each car belongs to exactly one branch (a branch has many cars). ${ER_RULE}`,
    build(
      'erd-rental',
      [
        ent('cust', 'Customer', 0, 0, ['PK  customerId', 'name', 'licenseNo', 'phone']),
        ent('rental', 'Rental', 1.7, 0, [
          'PK  rentalId',
          'FK  customerId',
          'FK  carId',
          'startDate',
          'endDate',
          'totalCost',
        ]),
        ent('car', 'Car', 3.4, 0, ['PK  carId', 'plateNo', 'model', 'dailyRate', 'FK  branchId']),
        ent('branch', 'Branch', 3.4, 2.6, ['PK  branchId', 'name', 'city']),
      ],
      [
        rel('cust', 'rental', 'makes'),
        rel('car', 'rental', 'is rented in'),
        rel('branch', 'car', 'houses'),
      ],
    ),
  ),
  spec(
    'ERD',
    ER_EXTENDED,
    100,
    `A company tracks employees and projects. Draw an ERD with 4 entities: Department (departmentId, name, location), Employee (employeeId, name, hireDate, departmentId, managerId), Assignment (employeeId, projectId, hoursPerWeek) and Project (projectId, title, budget). A department has many employees and each employee belongs to one department. An employee may have one manager, who is also an employee (a recursive relationship), and a manager supervises many employees. Employees and projects are many-to-many, resolved by Assignment with a composite primary key of employeeId and projectId. ${ER_RULE}`,
    build(
      'erd-company',
      [
        ent('dept', 'Department', 0, 1.2, ['PK  departmentId', 'name', 'location']),
        ent('emp', 'Employee', 1.7, 1.2, [
          'PK  employeeId',
          'name',
          'hireDate',
          'FK  departmentId',
          'FK  managerId',
        ]),
        ent('assign', 'Assignment', 3.4, 1.2, [
          'PK, FK  employeeId',
          'PK, FK  projectId',
          'hoursPerWeek',
        ]),
        ent('project', 'Project', 3.4, 3.8, ['PK  projectId', 'title', 'budget']),
      ],
      [
        rel('dept', 'emp', 'employs'),
        rel(
          'emp',
          'emp',
          'manages',
          ['zeroOne', 'zeroMany'],
          [
            [2.55, 0.35],
            [2.55, 2.05],
          ],
        ),
        rel('emp', 'assign', 'works on'),
        rel('project', 'assign', 'staffed by'),
      ],
    ),
  ),
  spec(
    'ERD',
    REL_MODEL,
    80,
    `A cinema sells tickets for screenings. Draw an ERD with 5 entities: Movie (movieId, title, durationMin, rating), Hall (hallId, name, seats), Screening (screeningId, movieId, hallId, startTime), Customer (customerId, name, email) and Ticket (ticketId, screeningId, customerId, seatNo, price). A movie can have many screenings, a hall hosts many screenings, and each screening is of one movie in one hall. A screening has many tickets, a customer can buy many tickets, and each ticket is for exactly one screening and one customer. ${ER_RULE}`,
    build(
      'erd-cinema',
      [
        ent('movie', 'Movie', 0, 0, ['PK  movieId', 'title', 'durationMin', 'rating']),
        ent('screen', 'Screening', 1.7, 0, [
          'PK  screeningId',
          'FK  movieId',
          'FK  hallId',
          'startTime',
        ]),
        ent('hall', 'Hall', 3.4, 0, ['PK  hallId', 'name', 'seats']),
        ent('cust', 'Customer', 0, 2.7, ['PK  customerId', 'name', 'email']),
        ent('ticket', 'Ticket', 1.7, 2.7, [
          'PK  ticketId',
          'FK  screeningId',
          'FK  customerId',
          'seatNo',
          'price',
        ]),
      ],
      [
        rel('movie', 'screen', 'is shown in'),
        rel('hall', 'screen', 'hosts'),
        rel('screen', 'ticket', 'sells'),
        rel('cust', 'ticket', 'buys'),
      ],
    ),
  ),
  spec(
    'ERD',
    ER_EXTENDED,
    100,
    `An airline reservation system stores flights and reservations. Draw an ERD with 5 entities: Passenger (passengerId, name, passportNo), Reservation (reservationId, passengerId, flightId, seatNo, bookedAt), Flight (flightId, flightNo, departureTime, airlineId, originId, destinationId), Airline (airlineId, name) and Airport (airportId, code, city). A passenger can have many reservations, a flight can have many reservations, and an airline operates many flights. Each flight departs from exactly one airport (originId) and arrives at exactly one airport (destinationId), so Flight has two separate relationships with Airport. ${ER_RULE}`,
    build(
      'erd-flight',
      [
        ent('pax', 'Passenger', 0, 0, ['PK  passengerId', 'name', 'passportNo']),
        ent('resv', 'Reservation', 1.7, 0, [
          'PK  reservationId',
          'FK  passengerId',
          'FK  flightId',
          'seatNo',
          'bookedAt',
        ]),
        ent('flight', 'Flight', 3.4, 0, [
          'PK  flightId',
          'flightNo',
          'departureTime',
          'FK  airlineId',
          'FK  originId',
          'FK  destinationId',
        ]),
        ent('airline', 'Airline', 1.7, 2.9, ['PK  airlineId', 'name']),
        ent('airport', 'Airport', 3.4, 3.1, ['PK  airportId', 'code', 'city']),
      ],
      [
        rel('pax', 'resv', 'books'),
        rel('flight', 'resv', 'is booked in'),
        rel('airline', 'flight', 'operates'),
        rel('airport', 'flight', 'origin of', ['one', 'zeroMany'], [[3.05, 1.5]]),
        rel('airport', 'flight', 'destination of', ['one', 'zeroMany'], [[3.75, 1.5]]),
      ],
    ),
  ),
];

// ------------------------------ OTHER DIAGRAMS ------------------------------
const box = (id: string, text: string, col: number, row: number): GNode => ({
  id,
  kind: 'box',
  text,
  col,
  row,
});
const db = (id: string, text: string, col: number, row: number): GNode => ({
  id,
  kind: 'data',
  text,
  col,
  row,
});
const cloud = (id: string, text: string, col: number, row: number): GNode => ({
  id,
  kind: 'cloud',
  text,
  col,
  row,
});
const comp = (id: string, text: string, col: number, row: number): GNode => ({
  id,
  kind: 'component',
  text,
  col,
  row,
});
const proc = (id: string, text: string, col: number, row: number): GNode => ({
  id,
  kind: 'process',
  text,
  col,
  row,
});
const zone = (id: string, text: string, x: number, y: number, w: number, h: number): GNode => ({
  id,
  kind: 'frame',
  text,
  x,
  y,
  w,
  h,
});
const f = (
  from: string,
  to: string,
  text?: string,
  style: GEdge['style'] = 'flow',
  via?: [number, number][],
): GEdge => ({ from, to, text, style, via });

const DRAW_RULE =
  'Use boxes for components, a cylinder for each database and arrows for the connections, and label every arrow.';

const others: Spec[] = [
  spec(
    'OTHER_DIAGRAM',
    WEB_ARCH,
    40,
    `Draw a three-tier web architecture diagram with 4 elements: Web Browser (client), Web Server (presentation tier), Application Server (logic tier) and Database Server (data tier). The browser sends HTTP requests to the web server, the web server calls the application server through an API, and the application server reads and writes the database with SQL queries. ${DRAW_RULE}`,
    build(
      'oth-3tier',
      [
        box('browser', 'Web Browser', 0, 1),
        box('web', 'Web Server', 1.7, 1),
        box('app', 'Application Server', 3.4, 1),
        db('db', 'Database Server', 5.1, 1),
      ],
      [
        f('browser', 'web', 'HTTP request'),
        f('web', 'app', 'API call'),
        f('app', 'db', 'SQL query'),
      ],
    ),
  ),
  spec(
    'OTHER_DIAGRAM',
    SW_STYLE,
    40,
    'Draw a layered software architecture with 4 elements stacked from top to bottom: Presentation Layer, Business Logic Layer, Data Access Layer and Database. Each layer may only call the layer directly below it. Use boxes for the layers, a cylinder for the database and arrows that point downward, and label every arrow with what is passed (for example "user request", "business rules", "queries").',
    build(
      'oth-layered',
      [
        box('pres', 'Presentation Layer', 1.5, 0),
        box('biz', 'Business Logic Layer', 1.5, 1.2),
        box('dal', 'Data Access Layer', 1.5, 2.4),
        db('db', 'Database', 1.5, 3.7),
      ],
      [
        f('pres', 'biz', 'user request'),
        f('biz', 'dal', 'business rules'),
        f('dal', 'db', 'queries'),
      ],
    ),
  ),
  spec(
    'OTHER_DIAGRAM',
    ETL,
    60,
    `Draw a data flow diagram of an ETL pipeline for a data warehouse. Three source systems (CRM, ERP and CSV Files) send raw data to a Staging Area. The Staging Area passes the data to a Transform and Clean step, which loads the cleaned data into the Data Warehouse. A BI Dashboard reads reports from the Data Warehouse. ${DRAW_RULE}`,
    build(
      'oth-etl',
      [
        db('crm', 'CRM', 0, 0),
        db('erp', 'ERP', 0, 1.3),
        db('csv', 'CSV Files', 0, 2.6),
        box('stage', 'Staging Area', 1.7, 1.3),
        proc('transform', 'Transform and Clean', 3.4, 1.3),
        db('dw', 'Data Warehouse', 3.4, 2.8),
        box('bi', 'BI Dashboard', 1.7, 2.8),
      ],
      [
        f('crm', 'stage', 'extract'),
        f('erp', 'stage', 'extract'),
        f('csv', 'stage', 'extract'),
        f('stage', 'transform', 'raw data'),
        f('transform', 'dw', 'load'),
        f('dw', 'bi', 'reports'),
      ],
    ),
  ),
  spec(
    'OTHER_DIAGRAM',
    NET_SEC,
    80,
    'Draw a network security architecture with a DMZ. The Internet connects through an Outer Firewall to a DMZ zone that holds a Web Server and a Mail Server. The Web Server connects through an Inner Firewall to an Internal LAN zone that holds an Application Server and a Database Server. The Application Server queries the Database Server. Show the DMZ and the Internal LAN as two labelled zones (rectangles around their servers) and label every connection with its protocol or purpose.',
    build(
      'oth-dmz',
      [
        cloud('net', 'Internet', 1.5, 0),
        box('ofw', 'Outer Firewall', 1.5, 1),
        zone('dmz', 'DMZ', 190, 245, 420, 130),
        box('web', 'Web Server', 0.9, 2.2),
        box('mail', 'Mail Server', 2.1, 2.2),
        box('ifw', 'Inner Firewall', 1.5, 3.4),
        zone('lan', 'Internal LAN', 190, 509, 420, 130),
        box('app', 'Application Server', 0.9, 4.6),
        db('dbs', 'Database Server', 2.1, 4.6),
      ],
      [
        f('net', 'ofw', 'all traffic'),
        f('ofw', 'web', 'HTTPS'),
        f('ofw', 'mail', 'SMTP'),
        f('web', 'ifw', 'app requests'),
        f('ifw', 'app', 'filtered'),
        f('app', 'dbs', 'SQL'),
      ],
    ),
  ),
  spec(
    'OTHER_DIAGRAM',
    HA,
    60,
    'Draw a high-availability architecture. Users reach the system through a Load Balancer, which distributes requests to two Web Servers (Web Server 1 and Web Server 2). Both web servers write to a Primary Database, which continuously replicates its data to a Replica Database that takes over if the primary fails. Show the replication with a dashed arrow, and label every arrow.',
    build(
      'oth-ha',
      [
        cloud('users', 'Users', 1.5, 0),
        box('lb', 'Load Balancer', 1.5, 1.2),
        box('w1', 'Web Server 1', 0.5, 2.5),
        box('w2', 'Web Server 2', 2.5, 2.5),
        db('primary', 'Primary Database', 0.5, 3.9),
        db('replica', 'Replica Database', 2.5, 3.9),
      ],
      [
        f('users', 'lb', 'requests'),
        f('lb', 'w1', 'route'),
        f('lb', 'w2', 'route'),
        f('w1', 'primary', 'write'),
        f('w2', 'primary', 'write'),
        f('primary', 'replica', 'replication', 'dashed'),
      ],
    ),
  ),
  spec(
    'OTHER_DIAGRAM',
    IOT,
    80,
    `Draw an IoT architecture for a smart building. Three sensors (Temperature Sensor, Motion Sensor and Door Sensor) send readings to an IoT Gateway. The gateway forwards the data to an IoT Cloud Platform, which stores it and sends it to an Analytics Service. The Mobile App receives alerts from the IoT Cloud Platform. ${DRAW_RULE}`,
    build(
      'oth-iot',
      [
        box('temp', 'Temperature Sensor', 0, 0),
        box('motion', 'Motion Sensor', 0, 1.3),
        box('door', 'Door Sensor', 0, 2.6),
        box('gw', 'IoT Gateway', 1.6, 1.3),
        cloud('cloud', 'IoT Cloud Platform', 3.2, 1.3),
        box('analytics', 'Analytics Service', 3.2, 3),
        box('app', 'Mobile App', 4.8, 1.3),
      ],
      [
        f('temp', 'gw', 'readings'),
        f('motion', 'gw', 'events'),
        f('door', 'gw', 'events'),
        f('gw', 'cloud', 'MQTT'),
        f('cloud', 'analytics', 'stored data'),
        f('cloud', 'app', 'alerts'),
      ],
    ),
  ),
  spec(
    'OTHER_DIAGRAM',
    OOA,
    80,
    'Draw a level-0 data flow diagram (DFD) for an online library. There are two external entities (Member and Librarian), one process (Library System) and two data stores (Book Catalog and Loan Records). The Member sends a borrow request to the process and gets a loan receipt back. The Librarian sends new book details to the process. The process stores book records in the Book Catalog and reads book availability from it, and writes loan records to the Loan Records store. Use rectangles for external entities, a circle or rounded shape for the process, cylinders for data stores, and label every data flow.',
    build(
      'oth-dfd',
      [
        box('member', 'Member', 0, 0.6),
        box('librarian', 'Librarian', 0, 3),
        {
          id: 'sys',
          kind: 'usecase',
          text: 'Library System',
          col: 1.9,
          row: 1.8,
          w: 180,
          h: 90,
        },
        db('catalog', 'Book Catalog', 3.8, 0.6),
        db('loans', 'Loan Records', 3.8, 3),
      ],
      [
        f('member', 'sys', 'borrow request'),
        f('sys', 'member', 'loan receipt', 'flow', [[0.9, 1.9]]),
        f('librarian', 'sys', 'new book details'),
        f('sys', 'catalog', 'book record'),
        f('catalog', 'sys', 'availability', 'flow', [[3.1, 1.8]]),
        f('sys', 'loans', 'loan record'),
      ],
    ),
  ),
  spec(
    'OTHER_DIAGRAM',
    CLOUD,
    80,
    'Draw a cloud deployment diagram. A Web Browser and a Mobile App (outside the cloud) send requests to a Load Balancer inside a labelled Cloud Region zone. The Load Balancer sends requests to two Application Servers (App Server 1 and App Server 2). Both application servers read and write a Managed Database and store uploaded files in Object Storage. Use boxes for the servers and clients, cylinders for the database and storage, a rectangle for the cloud region zone, and label every arrow.',
    build(
      'oth-cloud',
      [
        box('browser', 'Web Browser', 0, 0.5),
        box('mobile', 'Mobile App', 0, 2.3),
        zone('region', 'Cloud Region', 300, 0, 800, 330),
        box('lb', 'Load Balancer', 1.8, 1.4),
        box('a1', 'App Server 1', 3.3, 0.5),
        box('a2', 'App Server 2', 3.3, 2.3),
        db('mdb', 'Managed Database', 4.8, 0.5),
        db('obj', 'Object Storage', 4.8, 2.3),
      ],
      [
        f('browser', 'lb', 'HTTPS'),
        f('mobile', 'lb', 'HTTPS'),
        f('lb', 'a1', 'route'),
        f('lb', 'a2', 'route'),
        f('a1', 'mdb', 'read/write'),
        f('a2', 'mdb', 'read/write', 'flow', [[4.0, 1.4]]),
        f('a1', 'obj', 'upload', 'flow', [[4.1, 1.4]]),
        f('a2', 'obj', 'upload'),
      ],
    ),
  ),
  spec(
    'OTHER_DIAGRAM',
    SW_STYLE,
    80,
    'Draw an event-driven (publish/subscribe) architecture. Two publishers (Order Service and Payment Service) publish events to a Message Broker. The broker delivers those events to three subscribers: Email Service, Inventory Service and Analytics Service. Show publishing and subscribing with differently labelled arrows ("publish" and "deliver"), and use a box for each service and for the broker.',
    build(
      'oth-pubsub',
      [
        box('order', 'Order Service', 0, 0.6),
        box('pay', 'Payment Service', 0, 2.3),
        { id: 'broker', kind: 'box', text: 'Message Broker', col: 1.8, row: 1.45, w: 170, h: 110 },
        box('email', 'Email Service', 3.6, 0),
        box('inv', 'Inventory Service', 3.6, 1.45),
        box('ana', 'Analytics Service', 3.6, 2.9),
      ],
      [
        f('order', 'broker', 'publish'),
        f('pay', 'broker', 'publish'),
        f('broker', 'email', 'deliver'),
        f('broker', 'inv', 'deliver'),
        f('broker', 'ana', 'deliver'),
      ],
    ),
  ),
  spec(
    'OTHER_DIAGRAM',
    SW_ARCH,
    100,
    "Draw a microservices architecture. A Client sends requests to an API Gateway. The gateway routes them to three services: Auth Service, Order Service and Product Service. Each service owns its own database (Auth DB, Order DB, Product DB) and no service reads another service's database. The Order Service also calls the Product Service to check product details. Use components for the services, cylinders for the databases, and label every arrow.",
    build(
      'oth-microservices',
      [
        box('client', 'Client', 0, 1.4),
        box('gw', 'API Gateway', 1.6, 1.4),
        comp('auth', 'Auth Service', 3.2, 0),
        comp('order', 'Order Service', 3.2, 1.4),
        comp('prod', 'Product Service', 3.2, 2.8),
        db('authdb', 'Auth DB', 4.8, 0),
        db('orderdb', 'Order DB', 4.8, 1.4),
        db('proddb', 'Product DB', 4.8, 2.8),
      ],
      [
        f('client', 'gw', 'request'),
        f('gw', 'auth', 'route'),
        f('gw', 'order', 'route'),
        f('gw', 'prod', 'route'),
        f('auth', 'authdb', 'owns'),
        f('order', 'orderdb', 'owns'),
        f('prod', 'proddb', 'owns'),
        f('order', 'prod', 'get product details', 'dashed'),
      ],
    ),
  ),
];

export const dataSpecs: Spec[] = [...erds, ...others];
