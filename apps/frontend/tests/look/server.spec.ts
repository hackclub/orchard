import { once } from 'node:events';
import { connect, createServer, type AddressInfo } from 'node:net';
import { expect } from '@playwright/test';
import { openPort, test } from './server';

test('a port held by a connection is swapped for a free one', async () => {
	const server = createServer().listen(0, 'localhost');
	await once(server, 'listening');
	const { port, address } = server.address() as AddressInfo;
	const client = connect(port, address);
	await once(client, 'connect');
	const wanted = client.localPort!;
	const opened = await openPort(wanted);
	expect(opened).not.toBe(wanted);
	expect(await openPort(opened)).toBe(opened);
	client.destroy();
	server.close();
});
