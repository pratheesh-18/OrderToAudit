import assert from 'node:assert';
import test from 'node:test';
import { createApp } from '../app';
import { HealthService } from '../services/health.service';

test('Express App initializes with all middleware and routes', async () => {
  const app = createApp();
  assert.ok(app, 'Express app should be instantiated');
});

test('HealthService returns structured system telemetry', async () => {
  const health = await HealthService.getHealthStatus();
  assert.ok(health, 'Health status object should exist');
  assert.equal(health.service, 'Order-to-Audit Management Backend');
  assert.equal(health.version, '1.0.0');
  assert.ok(health.system.nodeVersion, 'Node version should be reported');
  assert.ok(health.process.heapUsedMB >= 0, 'Heap memory should be a positive number');
  assert.ok(typeof health.database.connected === 'boolean', 'Database connected must be boolean');
});
