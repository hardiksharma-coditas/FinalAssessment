const MINUTE_MS = 60 * 1000;

const SERVICES = [
  ['Checkout API', 'Payments'],
  ['Auth Service', 'Identity'],
  ['Search', 'Discovery'],
  ['Notifications', 'Platform'],
  ['Web Frontend', 'Web'],
  ['Orders DB', 'Data'],
];

const TEAM = [
  ['Priya Shah', 'IC'],
  ['Marco Rossi', 'RESPONDER'],
  ['Lena Kim', 'RESPONDER'],
  ['Sam Patel', 'COMMS'],
];

/**
 * Inserts services, team members and two demo incidents (one active, one resolved)
 * in one transaction. Timestamps are relative to `now()` so the demo always looks recent.
 */
export function seed(db, now = () => new Date()) {
  const seedTime = now().getTime();
  const at = (minutesAgo) => new Date(seedTime - minutesAgo * MINUTE_MS).toISOString();

  const insertService = db.prepare('INSERT INTO services (name, team) VALUES (?, ?)');
  const insertUser = db.prepare('INSERT INTO users (name, role, created_at) VALUES (?, ?, ?)');
  const insertIncident = db.prepare(
    `INSERT INTO incidents
       (title, description, severity, status, ic_user_id, declared_by, declared_at, resolved_at)
     VALUES (@title, @description, @severity, @status, @ic, @declaredBy, @declaredAt, @resolvedAt)`,
  );
  const linkService = db.prepare(
    'INSERT INTO incident_services (incident_id, service_id) VALUES (?, ?)',
  );
  const addResponder = db.prepare(
    'INSERT INTO incident_responders (incident_id, user_id) VALUES (?, ?)',
  );
  const addEntry = db.prepare(
    `INSERT INTO timeline_entries (incident_id, kind, actor_user_id, message, visibility, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const addAction = db.prepare(
    `INSERT INTO action_items (incident_id, description, owner_user_id, type, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );

  db.transaction(() => {
    const serviceId = {};
    for (const [name, team] of SERVICES) {
      serviceId[name] = insertService.run(name, team).lastInsertRowid;
    }

    const userId = {};
    for (const [name, role] of TEAM) {
      userId[name] = insertUser.run(name, role, at(24 * 60)).lastInsertRowid;
    }
    const priya = userId['Priya Shah'];
    const marco = userId['Marco Rossi'];
    const lena = userId['Lena Kim'];
    const sam = userId['Sam Patel'];

    // Active SEV2: declared by Marco (auto-responder, A-010), Priya takes command.
    const checkoutTitle = 'Checkout errors spiking';
    const checkout = insertIncident.run({
      title: checkoutTitle,
      description: 'Elevated 5xx rate on checkout requests; some customers cannot pay.',
      severity: 'SEV2',
      status: 'IDENTIFIED',
      ic: priya,
      declaredBy: marco,
      declaredAt: at(25),
      resolvedAt: null,
    }).lastInsertRowid;
    linkService.run(checkout, serviceId['Checkout API']);
    linkService.run(checkout, serviceId['Orders DB']);
    addResponder.run(checkout, marco);
    addEntry.run(
      checkout,
      'declared',
      marco,
      `Marco Rossi declared SEV2 incident: ${checkoutTitle}`,
      null,
      at(25),
    );
    addEntry.run(
      checkout,
      'ic_changed',
      priya,
      'Priya Shah assigned Priya Shah as incident commander',
      null,
      at(22),
    );
    addEntry.run(
      checkout,
      'update',
      sam,
      'We are investigating errors during checkout. Some payments may fail; please retry shortly.',
      'STAKEHOLDER',
      at(18),
    );
    addEntry.run(
      checkout,
      'status_changed',
      priya,
      'Priya Shah changed status Investigating → Identified',
      null,
      at(12),
    );
    const mitigation = 'Roll back checkout-api to the previous release';
    addAction.run(checkout, mitigation, marco, 'MITIGATION', 'OPEN', at(10));
    addEntry.run(
      checkout,
      'action_added',
      priya,
      `Priya Shah added mitigation action for Marco Rossi: ${mitigation}`,
      null,
      at(10),
    );

    // Resolved SEV3: declared 2 h ago, resolved 30 min later.
    const searchTitle = 'Search latency degraded';
    const search = insertIncident.run({
      title: searchTitle,
      description: 'Search p95 latency above 3 s after an index rebuild.',
      severity: 'SEV3',
      status: 'RESOLVED',
      ic: priya,
      declaredBy: lena,
      declaredAt: at(120),
      resolvedAt: at(90),
    }).lastInsertRowid;
    linkService.run(search, serviceId['Search']);
    addResponder.run(search, lena);
    addEntry.run(
      search,
      'declared',
      lena,
      `Lena Kim declared SEV3 incident: ${searchTitle}`,
      null,
      at(120),
    );
    addEntry.run(
      search,
      'ic_changed',
      lena,
      'Lena Kim assigned Priya Shah as incident commander',
      null,
      at(118),
    );
    addEntry.run(
      search,
      'status_changed',
      priya,
      'Priya Shah changed status Investigating → Identified',
      null,
      at(110),
    );
    addEntry.run(
      search,
      'update',
      sam,
      'Search results are slower than usual. A fix is being applied.',
      'STAKEHOLDER',
      at(108),
    );
    addEntry.run(
      search,
      'status_changed',
      priya,
      'Priya Shah changed status Identified → Monitoring',
      null,
      at(100),
    );
    addEntry.run(
      search,
      'status_changed',
      priya,
      'Priya Shah changed status Monitoring → Resolved',
      null,
      at(90),
    );
    addEntry.run(
      search,
      'update',
      sam,
      'Search performance is back to normal. This incident is resolved.',
      'STAKEHOLDER',
      at(90),
    );
  })();
}
