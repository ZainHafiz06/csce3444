#!/usr/bin/env node
/**
 * Seeds staff-managed content: sample events and pickup spots.
 *
 *   cd functions && npm i                       (provides firebase-admin)
 *   GOOGLE_APPLICATION_CREDENTIALS=key.json GCLOUD_PROJECT=<id> node ../scripts/seed.mjs
 *   # or against the emulator:
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 GCLOUD_PROJECT=demo-nite node ../scripts/seed.mjs
 *
 * Replace the sample rows with real venues for your campus before launch.
 */
import { createRequire } from 'node:module';
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp, GeoPoint } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();
const tonight = (h, m = 0) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  if (d.getTime() < Date.now() - 6 * 3600_000) d.setDate(d.getDate() + 1);
  return Timestamp.fromDate(d);
};

const events = [
  { id: 'tavern-talks', title: 'Tavern & Talks', host: 'Student Union', venue: 'Student Union Tavern', address: '800 W Campbell Rd, Richardson, TX', location: { latitude: 32.9860, longitude: -96.7501 }, category: 'social', startsAt: tonight(20), coverCents: 1200 },
  { id: 'rooftop-mixer', title: 'Campus Rooftop Mixer', host: 'Campus Social Club', venue: 'Rooftop Lounge', address: '2601 N Floyd Rd, Richardson, TX', location: { latitude: 32.9923, longitude: -96.7452 }, category: 'mixer', startsAt: tonight(21), coverCents: 800 },
  { id: 'open-mic', title: 'The Daily Grind (Open Mic)', host: 'Riverdale Coffee', venue: 'Riverdale Coffee', address: '1 W Campbell Rd, Richardson, TX', location: { latitude: 32.9795, longitude: -96.7410 }, category: 'music', startsAt: tonight(19, 30), coverCents: 0 },
  { id: 'midnight-munchies', title: 'Midnight Munchies', host: 'Campus Eats', venue: 'Campus Eats Truck Lot', address: '800 W Campbell Rd, Richardson, TX', location: { latitude: 32.9848, longitude: -96.7523 }, category: 'food', startsAt: tonight(23), coverCents: 500 },
];

const pickupSpots = [
  { id: 'library', name: 'Campus Library', subtitle: 'Safe Pick-Up Zone', location: { latitude: 32.9884, longitude: -96.7497 } },
  { id: 'student-union', name: 'Student Union', subtitle: 'Main Rideshare Spot', location: { latitude: 32.9860, longitude: -96.7501 } },
  { id: 'rec-center', name: 'Rec Center Lot', subtitle: 'Well-lit Pick-Up Zone', location: { latitude: 32.9871, longitude: -96.7527 } },
];

const batch = db.batch();
for (const { id, ...e } of events) batch.set(db.doc(`events/${id}`), { ...e, visibility: 'public', location: new GeoPoint(e.location.latitude, e.location.longitude) , startsAt: e.startsAt });
for (const { id, ...p } of pickupSpots) batch.set(db.doc(`pickupSpots/${id}`), { ...p, location: new GeoPoint(p.location.latitude, p.location.longitude) });
await batch.commit();
console.log(`Seeded ${events.length} events, ${pickupSpots.length} pickup spots.`);
