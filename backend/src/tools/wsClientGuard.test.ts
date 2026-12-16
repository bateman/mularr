import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { connect, type AddressInfo } from 'node:net';
import { randomBytes } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import { WsClientGuard, type GuardedClient } from './wsClientGuard';

/** A stand-in client that records what the guard did to it. */
function fakeClient(bufferedAmount = 0) {
	const calls: string[] = [];
	const ws: GuardedClient & { bufferedAmount: number; readyState: number } = {
		readyState: WebSocket.OPEN,
		bufferedAmount,
		send: (data: string) => void calls.push(`send ${data}`),
		ping: () => void calls.push('ping'),
		terminate: () => {
			calls.push('terminate');
			ws.readyState = WebSocket.CLOSED;
		},
	};
	return { ws, calls };
}

test('send() delivers to an open client within the limit', () => {
	const guard = new WsClientGuard(1000);
	const { ws, calls } = fakeClient(1000);
	assert.equal(guard.send(ws, 'a'), true);
	assert.deepEqual(calls, ['send a']);
});

test('send() terminates a client whose backlog is over the limit, and says why', () => {
	const drops: string[] = [];
	const guard = new WsClientGuard(1000, (r) => drops.push(r));
	const { ws, calls } = fakeClient(4096);
	assert.equal(guard.send(ws, 'a'), false);
	assert.deepEqual(calls, ['terminate']);
	assert.deepEqual(drops, ['not reading, 4 KB unsent']);
});

test('send() skips a client that is not open', () => {
	const guard = new WsClientGuard(1000);
	const { ws, calls } = fakeClient();
	ws.readyState = WebSocket.CLOSING;
	assert.equal(guard.send(ws, 'a'), false);
	assert.deepEqual(calls, []);
});

test('heartbeat() pings a client that answered, and drops it once it stops answering', () => {
	const drops: string[] = [];
	const guard = new WsClientGuard(1000, (r) => drops.push(r));
	const { ws, calls } = fakeClient();
	guard.track(ws);
	guard.heartbeat([ws]); // just connected: pinged
	guard.pong(ws);
	guard.heartbeat([ws]); // answered: pinged again
	guard.heartbeat([ws]); // no answer since: dropped
	assert.deepEqual(calls, ['ping', 'ping', 'terminate']);
	assert.deepEqual(drops, ['no answer to the last ping']);
});

test('heartbeat() leaves clients that are not open alone', () => {
	const guard = new WsClientGuard(1000);
	const { ws, calls } = fakeClient();
	ws.readyState = WebSocket.CLOSED;
	guard.heartbeat([ws]);
	assert.deepEqual(calls, []);
});

/**
 * The case seen in production, with the real ws: a client that completes the upgrade and then never reads again.
 * Without the guard every message stays queued in the server's memory; with it the client is terminated once the
 * backlog passes the limit, and the queue goes with it.
 */
test('a real client that stops reading is terminated once its backlog passes the limit', async () => {
	const http = createServer();
	const wss = new WebSocketServer({ server: http });
	const drops: string[] = [];
	const guard = new WsClientGuard(256 * 1024, (r) => drops.push(r));
	const connected = new Promise<WebSocket>((resolve) => wss.on('connection', resolve));
	await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
	const { port } = http.address() as AddressInfo;

	// A raw client: the upgrade, then the socket is paused for good
	const raw = connect(port, '127.0.0.1', () => {
		raw.write(
			'GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
				`Sec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`
		);
	});
	raw.once('data', () => raw.pause());
	const ws = await connected;
	const closed = new Promise<void>((resolve) => ws.on('close', () => resolve()));
	guard.track(ws);

	// 64 KB messages until the guard gives up on the client (the OS buffers absorb the first few MB)
	const payload = 'x'.repeat(64 * 1024);
	let sent = 0;
	while (guard.send(ws, payload)) {
		sent++;
		assert.ok(sent < 10_000, 'the client was never dropped');
		await new Promise((r) => setImmediate(r));
	}
	assert.equal(drops.length, 1);
	assert.match(drops[0], /^not reading, \d+ KB unsent$/);
	await closed; // terminate() closed the connection on the server side
	assert.equal(ws.readyState, WebSocket.CLOSED);

	raw.destroy();
	wss.close();
	http.close();
});
