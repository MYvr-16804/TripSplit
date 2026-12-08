// Builds the pre-filled "Rajasthan Trip" demo from the problem statement's sample scenario.
// Every visitor gets their own copy (they play Aman, the admin), so evaluators never clash.
function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function buildDemoTrip({ uid, code6, hash, today, tz }) {
  const start = addDays(today, -4); // trip is on Day 5 of 6 right now
  const day = (n, time) => `${addDays(start, n - 1)}T${time}`;
  const token = uid(24);
  const aman = { id: uid(8), name: 'Aman', role: 'admin', joinedAt: day(1, '07:00'), leftAt: null, tokenHash: hash(token) };
  const riya = { id: uid(8), name: 'Riya', role: 'member', joinedAt: day(1, '07:00'), leftAt: null, tokenHash: null };
  const karan = { id: uid(8), name: 'Karan', role: 'member', joinedAt: day(1, '07:00'), leftAt: null, tokenHash: null };
  const neha = { id: uid(8), name: 'Neha', role: 'member', joinedAt: day(4, '09:30'), leftAt: null, tokenHash: null };
  const stop = (name, lat, lng, arrival, departure, stayHours, notes = '') => ({ id: uid(8), name, lat, lng, arrival, departure, stayHours, notes });
  const stops = [
    stop('Delhi', 28.6139, 77.209, null, day(1, '06:00'), null, 'Meet at New Delhi station, Gate 1'),
    stop('Jaipur', 26.9124, 75.7873, day(1, '10:30'), day(3, '09:00'), 46, 'Amber Fort, Hawa Mahal, dinner at Chokhi Dhani'),
    stop('Ajmer', 26.4499, 74.6399, day(3, '11:30'), day(3, '17:00'), 5.5, 'Added on Day 3: Ajmer Sharif Dargah'),
    stop('Pushkar', 26.4897, 74.5511, day(3, '18:00'), day(5, '08:00'), 38, 'Neha joins here on Day 4. Camel safari at sunset.'),
    stop('Udaipur', 24.5854, 73.7125, day(5, '15:00'), null, 30, 'Lake Pichola boat ride, City Palace'),
  ];
  const legs = {
    [`${stops[0].id}>${stops[1].id}`]: 'train',
    [`${stops[1].id}>${stops[2].id}`]: 'car',
    [`${stops[2].id}>${stops[3].id}`]: 'car',
    [`${stops[3].id}>${stops[4].id}`]: 'bus',
  };
  const all3 = [aman.id, riya.id, karan.id];
  const all4 = [...all3, neha.id];
  const ex = (title, amount, category, at, paidBy, participants, extra = {}) => ({
    id: uid(10), title, amount: amount * 100, category, at, paidBy: paidBy.id, participants, splitType: 'equal',
    fixed: false, notes: '', createdBy: paidBy.id, createdAt: new Date().toISOString(), ...extra,
  });
  const expenses = [
    ex('Jaipur hotel booking (2 nights)', 9000, 'stay', day(1, '08:00'), aman, all3, { fixed: true, notes: 'Booked in advance' }),
    ex('Delhi → Jaipur train tickets', 2850, 'transport', day(1, '06:00'), aman, all3, { fixed: true }),
    ex('Dinner at Chokhi Dhani', 2400, 'food', day(2, '20:30'), riya, all3),
    ex('Amber Fort tickets', 1500, 'activities', day(2, '11:00'), karan, all3),
    ex('Cab Jaipur → Ajmer → Pushkar', 3500, 'transport', day(3, '09:00'), riya, all3),
    ex('Scooter rental', 1200, 'transport', day(4, '11:00'), karan, all4),
    ex('Camel safari', 2000, 'activities', day(4, '17:30'), neha, all4),
    ex('Lunch at Pushkar lake', 1001, 'food', day(4, '13:30'), karan, all4, { notes: 'Does not divide evenly by 4: rounding demo' }),
    ex('Souvenirs', 1800, 'shopping', day(5, '10:00'), riya, [riya.id, neha.id], { splitType: 'exact', exact: { [riya.id]: 120000, [neha.id]: 60000 } }),
    ex('Bus to Udaipur', 2400, 'transport', day(5, '08:00'), aman, all4, { fixed: true }),
  ];
  const trip = {
    id: uid(12), code: code6(), name: 'Rajasthan Trip', startDate: start, endDate: addDays(start, 5), currency: 'INR', budget: 4000000, tz,
    status: 'open', version: 1, createdAt: new Date().toISOString(),
    members: [aman, riya, karan, neha], stops, legs, expenses, payments: [],
    activity: [
      { at: new Date().toISOString(), by: 'Aman', text: 'opened the demo trip. Open the invite link in another browser and pick "Neha" or "Riya" to see live sync.' },
    ],
  };
  return { trip, token, memberId: aman.id };
}
