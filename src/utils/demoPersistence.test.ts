import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEmptyStoreData, LEGACY_SEED_STORE_KEYS } from '../data/seedData';
import type { Project } from '../types/erp';
import {
  DEMO_STORE_STORAGE_KEY,
  isLegacySeedDocId,
  isLegacySeedPurgedForUid,
  loadDemoStore,
  markLegacySeedPurgedForUid,
  saveDemoStore,
} from './demoPersistence';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

const sampleProject: Project = {
  id: 'prj-user-custom-1',
  ownerId: 'demo-fajar-ardianto',
  code: 'KAS-26-001',
  name: 'Renovasi Musholla Mustika Rasa',
  client: 'Yayasan Mustika Rasa',
  location: 'Gresik, Jawa Timur',
  contractValue: 811_365_847,
  actualCost: 0,
  progress: 0,
  startDate: '2026-01-01',
  endDate: '2026-06-30',
  projectManager: 'Ir. Hendra Wijaya, M.T.',
  status: 'On Track',
};

test('loadDemoStore initializes completely empty when no seed data is present', () => {
  const storage = createMemoryStorage();
  const empty = buildEmptyStoreData();
  const initial = loadDemoStore(empty, storage, LEGACY_SEED_STORE_KEYS);
  assert.equal(initial.projects.length, 0);
  assert.equal(initial.workers.length, 0);
  assert.equal(initial.rabItems.length, 0);
  assert.equal(initial.rabCatalogItems.length, 0);
  assert.equal(initial.ahspItems.length, 0);
});

test('loadDemoStore strips legacy seed records once while preserving user-created projects', () => {
  const storage = createMemoryStorage();
  const empty = buildEmptyStoreData();
  const seededLegacyStore = {
    ...empty,
    projects: [
      { ...sampleProject, id: 'prj-gedung-kantor', name: 'Pembangunan Gedung Kantor' },
      sampleProject,
    ],
  };
  storage.setItem(DEMO_STORE_STORAGE_KEY, JSON.stringify(seededLegacyStore));

  const cleaned = loadDemoStore(empty, storage, LEGACY_SEED_STORE_KEYS);
  assert.equal(cleaned.projects.length, 1);
  assert.equal(cleaned.projects[0].id, 'prj-user-custom-1');
});

test('loadDemoStore persists user-created projects and deletions across refreshes', () => {
  const storage = createMemoryStorage();
  const empty = buildEmptyStoreData();

  saveDemoStore({ ...empty, projects: [sampleProject] }, storage);
  const loaded = loadDemoStore(empty, storage, LEGACY_SEED_STORE_KEYS);
  assert.equal(loaded.projects.length, 1);

  saveDemoStore({ ...loaded, projects: [] }, storage);
  const afterDelete = loadDemoStore(empty, storage, LEGACY_SEED_STORE_KEYS);
  assert.equal(afterDelete.projects.length, 0);
});

test('isLegacySeedDocId and purge flags identify legacy seed docs without touching user records', () => {
  const storage = createMemoryStorage();
  assert.equal(isLegacySeedPurgedForUid('uid123456789', storage), false);
  markLegacySeedPurgedForUid('uid123456789', storage);
  assert.equal(isLegacySeedPurgedForUid('uid123456789', storage), true);

  assert.equal(isLegacySeedDocId('uid12345-prj-gedung-kantor', 'uid123456789', LEGACY_SEED_STORE_KEYS.projects), true);
  assert.equal(isLegacySeedDocId('prj-gedung-kantor', 'uid123456789', LEGACY_SEED_STORE_KEYS.projects), true);
  assert.equal(isLegacySeedDocId('prj-m1a2b3-xyz99', 'uid123456789', LEGACY_SEED_STORE_KEYS.projects), false);
});
