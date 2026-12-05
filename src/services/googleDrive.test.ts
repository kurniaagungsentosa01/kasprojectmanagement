import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDriveSearchQuery,
  DRIVE_FOLDER_MIME,
  formatDriveFileSize,
  getDriveExportTarget,
  getDriveFileTypeLabel,
  mapDriveMimeToDocCategory,
} from './googleDrive';

test('buildDriveSearchQuery scopes folders and safely escapes search text', () => {
  assert.equal(buildDriveSearchQuery({ folderId: 'root' }), "trashed = false and 'root' in parents");
  assert.equal(
    buildDriveSearchQuery({ folderId: 'fld-123', searchText: '' }),
    "trashed = false and 'fld-123' in parents"
  );
  assert.equal(
    buildDriveSearchQuery({ folderId: 'root', searchText: "rab 'proyek'" }),
    "trashed = false and name contains 'rab \\'proyek\\''"
  );
});

test('formatDriveFileSize renders readable file sizes and handles folders cleanly', () => {
  assert.equal(formatDriveFileSize(undefined), '-');
  assert.equal(formatDriveFileSize('0'), '-');
  assert.equal(formatDriveFileSize('512'), '512 B');
  assert.equal(formatDriveFileSize('2048'), '2 KB');
  assert.equal(formatDriveFileSize(String(1024 * 1024 * 3.5)), '3.5 MB');
});

test('getDriveExportTarget and getDriveFileTypeLabel handle Google Workspace docs and binary files', () => {
  assert.deepEqual(getDriveExportTarget('application/vnd.google-apps.spreadsheet'), {
    exportMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extension: '.xlsx',
  });
  assert.equal(getDriveExportTarget('application/pdf'), null);
  assert.equal(getDriveFileTypeLabel(DRIVE_FOLDER_MIME), 'Folder');
  assert.equal(getDriveFileTypeLabel('application/vnd.google-apps.document'), 'Google Docs');
});

test('mapDriveMimeToDocCategory classifies construction documents accurately', () => {
  assert.equal(mapDriveMimeToDocCategory('application/pdf', 'RAB Gedung Kantor.pdf'), 'RAB');
  assert.equal(mapDriveMimeToDocCategory('application/pdf', 'Shop Drawing Kolom Lt 2.pdf'), 'Shop Drawing');
  assert.equal(mapDriveMimeToDocCategory('application/pdf', 'SPK Kontrak Utama.pdf'), 'Contract');
  assert.equal(mapDriveMimeToDocCategory('image/jpeg', 'Foto Lapangan Minggu 4.jpg'), 'Photo');
  assert.equal(mapDriveMimeToDocCategory('application/octet-stream', 'Catatan Teknis.bin'), 'Other');
});
