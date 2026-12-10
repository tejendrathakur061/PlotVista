import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDeviceName, readableDeviceName } from '../utils/deviceInfo.js';

const UA = {
  chromeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  safariIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  edgeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  firefoxMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:128.0) Gecko/20100101 Firefox/128.0',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  chromeOs:
    'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

test('names the browser and platform for a normal user agent', () => {
  assert.equal(getDeviceName(UA.chromeWindows), 'Chrome on Windows');
  assert.equal(getDeviceName(UA.safariIphone), 'Safari on iOS');
  assert.equal(getDeviceName(UA.edgeWindows), 'Microsoft Edge on Windows');
  assert.equal(getDeviceName(UA.firefoxMac), 'Firefox on macOS');
  assert.equal(getDeviceName(UA.chromeAndroid), 'Chrome on Android');
  assert.equal(getDeviceName(UA.chromeOs), 'Chrome on ChromeOS');
});

test('uses the readable fallback instead of Unknown device', () => {
  assert.equal(getDeviceName('curl/8.7.1'), 'Browser on this device');
  assert.equal(getDeviceName('node'), 'Browser on this device');
  assert.equal(getDeviceName(''), 'Browser on this device');
  assert.equal(getDeviceName(undefined), 'Browser on this device');
});

test('stored sessions with the old label read as the fallback', () => {
  assert.equal(readableDeviceName('Unknown device'), 'Browser on this device');
  assert.equal(readableDeviceName(''), 'Browser on this device');
  assert.equal(readableDeviceName(null), 'Browser on this device');
  assert.equal(readableDeviceName('Firefox on macOS'), 'Firefox on macOS');
});

test('never returns the old Unknown device label', () => {
  for (const agent of Object.values(UA)) {
    assert.notEqual(getDeviceName(agent), 'Unknown device');
  }
  assert.notEqual(getDeviceName('curl/8.7.1'), 'Unknown device');
});
