import { WebSocket } from 'ws';

/** What the guard uses of a ws client: a subset of ws's WebSocket, so a test can pass a stand-in. */
export interface GuardedClient {
	readonly readyState: number;
	/** Bytes queued for the client that the OS has not taken yet (ws: socket buffer + sender queue). */
	readonly bufferedAmount: number;
	send(data: string): void;
	ping(): void;
	terminate(): void;
}

/**
 * Keeps WebSocket clients that stopped reading from holding the bridge's memory.
 *
 * ws queues in the bridge's heap, with no limit, whatever a client does not read: a server frame is not masked, so a
 * text message stays queued as the very string passed to send(). A Web UI that stays connected without reading (a
 * phone's browser frozen in the background, a laptop asleep while the proxy in front keeps the connection open) thus
 * kept every broadcast, ~20 MB an hour, until Node stopped with "Reached heap limit". Two checks drop such a client;
 * the Web UI opens a new connection by itself once it runs again:
 * - send(): a client with more than `maxBufferedBytes` still queued is terminated instead of sent to;
 * - heartbeat(): pings every open client, and terminates those that did not answer the previous ping (no pong).
 */
export class WsClientGuard {
	/** Clients that answered the last ping, or connected since it. */
	private readonly answered = new WeakSet<GuardedClient>();

	constructor(
		private readonly maxBufferedBytes: number,
		private readonly onDrop: (reason: string) => void = () => {}
	) {}

	/** A new client: it counts as having answered, so the next heartbeat only pings it. */
	public track(ws: GuardedClient): void {
		this.answered.add(ws);
	}

	/** Wire to the client's 'pong' event. */
	public pong(ws: GuardedClient): void {
		this.answered.add(ws);
	}

	/** Sends `payload` to an open client, unless its backlog is over the limit: then it is terminated. True if sent. */
	public send(ws: GuardedClient, payload: string): boolean {
		if (ws.readyState !== WebSocket.OPEN) return false;
		if (ws.bufferedAmount > this.maxBufferedBytes) {
			this.drop(ws, `not reading, ${Math.round(ws.bufferedAmount / 1024)} KB unsent`);
			return false;
		}
		ws.send(payload);
		return true;
	}

	/** Call every heartbeat interval with all the clients. */
	public heartbeat(clients: Iterable<GuardedClient>): void {
		for (const ws of clients) {
			if (ws.readyState !== WebSocket.OPEN) continue;
			if (!this.answered.has(ws)) {
				this.drop(ws, 'no answer to the last ping');
				continue;
			}
			this.answered.delete(ws);
			ws.ping();
		}
	}

	private drop(ws: GuardedClient, reason: string): void {
		this.onDrop(reason);
		// terminate(), not close(): close() queues a close frame behind everything the client is not reading.
		ws.terminate();
	}
}
