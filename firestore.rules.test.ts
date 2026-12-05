import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules enforces rules_version 2 and default deny catch-all', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2'/);
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules enforces Path Variable Hardening and email verification', () => {
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
});

test('firestore.rules enforces strict list query ownerId checks without get() in list', () => {
  const listMatches = rulesContent.match(/allow list:.*;/g) || [];
  assert.ok(listMatches.length >= 15, 'All collections should declare explicit allow list');
  for (const line of listMatches) {
    assert.ok(!line.includes('get(') && !line.includes('exists('), `List rule must not use get/exists: ${line}`);
    assert.ok(line.includes('resource.data.ownerId') || line.includes('resource.data.uid'), `List rule must evaluate resource.data: ${line}`);
  }
});

test('firestore.rules supports rab_categories and custom string category fields for RAB items', () => {
  assert.match(rulesContent, /match \/rab_categories\/\{categoryId\}/);
  assert.match(rulesContent, /function isValidRabCategory\(data\)/);
  assert.match(rulesContent, /function isValidRabItem\(data\)[\s\S]*isStr\(data\.category,\s*1,\s*80\)/);
});

test('firestore.rules validates optional RAB integration fields on schedules', () => {
  assert.match(rulesContent, /function isValidSchedule\(data\)[\s\S]*weightPct[\s\S]*targetVolume[\s\S]*completedVolume/);
});

test('firestore.rules allows updating material_transactions fields cleanly', () => {
  assert.match(
    rulesContent,
    /match \/material_transactions\/\{txId\}[\s\S]*affectedKeys\(\)\.hasOnly\(\['materialId', 'projectId', 'type', 'quantity', 'date', 'status', 'notes', 'updatedAt'\]\)/
  );
});

test('firestore.rules enforces per-module RBAC roles and keeps Viewer strictly read-only', () => {
  assert.match(rulesContent, /function userDocExists\(\)/);
  assert.match(rulesContent, /function getUserRole\(\)/);
  assert.match(rulesContent, /function hasModuleRole\(allowedRoles\)/);
  assert.match(
    rulesContent,
    /match \/projects\/\{projectId\}[\s\S]*allow create:[\s\S]*hasModuleRole\(\['Super Admin', 'Admin', 'Project Manager', 'Site Manager'\]\)/
  );
  assert.match(
    rulesContent,
    /match \/progress_updates\/\{updateId\}[\s\S]*allow create:[\s\S]*hasModuleRole\(\['Super Admin', 'Admin', 'Project Manager', 'Site Manager', 'Engineer', 'Quantity Surveyor'\]\)/
  );
  assert.match(
    rulesContent,
    /match \/finance_transactions\/\{txId\}[\s\S]*allow create:[\s\S]*hasModuleRole\(\['Super Admin', 'Admin', 'Project Manager', 'Finance'\]\)/
  );
});

test('firestore.rules supports project_folders and Project.folderId assignment', () => {
  assert.match(rulesContent, /match \/project_folders\/\{folderId\}/);
  assert.match(rulesContent, /function isValidProjectFolder\(data\)/);
  assert.match(rulesContent, /function isValidProject\(data\)[\s\S]*'folderId'/);
  assert.match(
    rulesContent,
    /match \/projects\/\{projectId\}[\s\S]*affectedKeys\(\)\.hasOnly\([\s\S]*'folderId'/
  );
});


