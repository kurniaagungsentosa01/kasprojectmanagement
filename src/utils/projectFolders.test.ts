import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFolderMap,
  computeFolderCounts,
  filterProjectsByFolder,
  resolveMovedProjectFolderId,
  sortProjectFolders,
  validateProjectFolderName,
} from './projectFolders';
import type { Project, ProjectFolder } from '../types/erp';

const FOLDERS: ProjectFolder[] = [
  { id: 'fld-gov', ownerId: 'u1', name: 'Proyek Pemerintah', color: 'sky', sortOrder: 1 },
  { id: 'fld-priv', ownerId: 'u1', name: 'Proyek Swasta', color: 'amber', sortOrder: 2 },
];

const PROJECTS: Project[] = [
  {
    id: 'p1',
    ownerId: 'u1',
    code: 'PRJ-01',
    name: 'Gedung Dinas',
    client: 'Pemda',
    location: 'Jakarta',
    contractValue: 1000000000,
    actualCost: 200000000,
    progress: 25,
    startDate: '2025-01-01',
    endDate: '2025-12-01',
    projectManager: 'Fajar',
    status: 'On Track',
    folderId: 'fld-gov',
  },
  {
    id: 'p2',
    ownerId: 'u1',
    code: 'PRJ-02',
    name: 'Ruko Bisnis',
    client: 'PT Maju',
    location: 'Bekasi',
    contractValue: 500000000,
    actualCost: 100000000,
    progress: 10,
    startDate: '2025-02-01',
    endDate: '2025-10-01',
    projectManager: 'Fajar',
    status: 'Planning',
  },
  {
    id: 'p3',
    ownerId: 'u1',
    code: 'PRJ-03',
    name: 'Renovasi Pabrik',
    client: 'PT Industri',
    location: 'Karawang',
    contractValue: 800000000,
    actualCost: 0,
    progress: 0,
    startDate: '2025-03-01',
    endDate: '2025-09-01',
    projectManager: 'Fajar',
    status: 'On Track',
    folderId: 'fld-deleted-orphan',
  },
];

test('validateProjectFolderName rejects empty, oversized, and case-insensitive duplicates', () => {
  assert.equal(validateProjectFolderName('   ', FOLDERS).valid, false);
  assert.equal(validateProjectFolderName('a'.repeat(81), FOLDERS).valid, false);
  assert.equal(validateProjectFolderName('  proyek   pemerintah ', FOLDERS).valid, false);
  assert.equal(validateProjectFolderName('Proyek Pemerintah', FOLDERS, 'fld-gov').valid, true);

  const ok = validateProjectFolderName('  Infrastruktur Jalan  ', FOLDERS);
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'Infrastruktur Jalan');
});

test('computeFolderCounts and filterProjectsByFolder count assigned and uncategorized projects cleanly', () => {
  const counts = computeFolderCounts(PROJECTS, FOLDERS);
  assert.equal(counts.total, 3);
  assert.equal(counts.byFolderId['fld-gov'], 1);
  assert.equal(counts.byFolderId['fld-priv'], 0);
  // Both missing folderId and orphaned folderId count as uncategorized
  assert.equal(counts.uncategorized, 2);

  assert.equal(filterProjectsByFolder(PROJECTS, 'ALL', FOLDERS).length, 3);
  assert.deepEqual(
    filterProjectsByFolder(PROJECTS, 'fld-gov', FOLDERS).map((p) => p.id),
    ['p1']
  );
  assert.deepEqual(
    filterProjectsByFolder(PROJECTS, 'UNCATEGORIZED', FOLDERS).map((p) => p.id),
    ['p2', 'p3']
  );
});

test('resolveMovedProjectFolderId, buildFolderMap, and sortProjectFolders behave deterministically', () => {
  assert.equal(resolveMovedProjectFolderId(''), '');
  assert.equal(resolveMovedProjectFolderId(null), '');
  assert.equal(resolveMovedProjectFolderId('UNCATEGORIZED'), '');
  assert.equal(resolveMovedProjectFolderId('fld-priv'), 'fld-priv');

  const map = buildFolderMap(FOLDERS);
  assert.equal(map['fld-gov'].name, 'Proyek Pemerintah');

  const sorted = sortProjectFolders([FOLDERS[1], FOLDERS[0]]);
  assert.deepEqual(
    sorted.map((f) => f.id),
    ['fld-gov', 'fld-priv']
  );
});
