import http from "node:http";
import net from "node:net";

import { resolvePublicAddresses } from "./ssrf";

const CONNECT_TIMEOUT_MS = 10_000;
const IDLE_TIMEOUT_MS = 30_000;

export interface GuardProxy {
  server: string;
  close: () => Promise<void>;
}

function splitHostPort(
  value: string,
  fallbackPort: number,
): { hostname: string; port: number } {
  const bracketed = /^\[([^\]]+)\](?::(\d+))?$/.exec(value);
  const plain = /^([^:]+)(?::(\d+))?$/.exec(value);
  const match = bracketed ?? plain;
  if (!match) throw new Error("Invalid proxy target");

  const port = match[2] ? Number(match[2]) : fallbackPort;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Invalid proxy port");
  }
  return { hostname: match[1], port };
}

function connectOnce(address: string, port: number): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: address, port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("Connection timed out"));
    }, CONNECT_TIMEOUT_MS);

    const onError = (error: Error) => {
      clearTimeout(timer);
      socket.destroy();
      reject(error);
    };

    socket.once("error", onError);
    socket.once("connect", () => {
      clearTimeout(timer);
      socket.removeListener("error", onError);
      resolve(socket);
    });
  });
}

/**
 * Connects to an address returned by the public-address check, never by
 * resolving the hostname again. This keeps DNS rebinding from reaching
 * loopback or private services.
 */
async function connectPublic(hostname: string, port: number): Promise<net.Socket> {
  const addresses = await resolvePublicAddresses(hostname);
  let lastError: unknown;

  for (const address of addresses) {
    try {
      return await connectOnce(address, port);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Could not connect");
}

async function handleConnect(
  request: http.IncomingMessage,
  client: net.Socket,
  head: Buffer,
): Promise<void> {
  const target = splitHostPort(request.url ?? "", 443);
  const upstream = await connectPublic(target.hostname, target.port);

  client.setTimeout(IDLE_TIMEOUT_MS, () => client.destroy());
  upstream.setTimeout(IDLE_TIMEOUT_MS, () => upstream.destroy());
  client.once("close", () => upstream.destroy());
  client.once("error", () => upstream.destroy());
  upstream.once("close", () => client.destroy());
  upstream.once("error", () => client.destroy());

  client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
  if (head.length > 0) upstream.write(head);
  upstream.pipe(client);
  client.pipe(upstream);
}

function proxyPlainRequest(
  request: http.IncomingMessage,
  response: http.ServerResponse,
  target: URL,
  address: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const upstream = http.request(
      {
        host: address,
        port: target.port ? Number(target.port) : 80,
        method: request.method,
        path: `${target.pathname}${target.search}`,
        headers: { ...request.headers, host: target.host },
      },
      (upstreamResponse) => {
        response.writeHead(upstreamResponse.statusCode ?? 502, upstreamResponse.headers);
        upstreamResponse.pipe(response);
        upstreamResponse.once("end", resolve);
        upstreamResponse.once("error", reject);
      },
    );

    upstream.setTimeout(IDLE_TIMEOUT_MS, () => upstream.destroy(new Error("Proxy timeout")));
    upstream.once("error", reject);
    response.once("close", () => {
      upstream.destroy();
      resolve();
    });
    request.pipe(upstream);
  });
}

async function handlePlainRequest(
  request: http.IncomingMessage,
  response: http.ServerResponse,
): Promise<void> {
  if (!request.url?.startsWith("http://")) {
    response.writeHead(400, { "content-type": "text/plain" });
    response.end("Only absolute HTTP URLs are proxied");
    return;
  }

  const target = new URL(request.url);
  const addresses = await resolvePublicAddresses(target.hostname);
  let lastError: unknown;

  for (const address of addresses) {
    try {
      await proxyPlainRequest(request, response, target, address);
      return;
    } catch (error) {
      lastError = error;
      if (response.headersSent) return;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Could not connect");
}

export async function startGuardProxy(): Promise<GuardProxy> {
  const sockets = new Set<net.Socket>();

  const server = http.createServer((request, response) => {
    handlePlainRequest(request, response).catch(() => {
      if (!response.headersSent) {
        response.writeHead(502, { "content-type": "text/plain" });
      }
      response.end("Proxy request blocked");
    });
  });

  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
    socket.setTimeout(IDLE_TIMEOUT_MS, () => socket.destroy());
  });

  server.on("connect", (request, client, head) => {
    const socket = client as net.Socket;
    handleConnect(request, socket, head).catch(() => {
      if (!socket.destroyed) {
        socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
        socket.destroy();
      }
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Proxy did not bind to a port");
  }

  return {
    server: `http://127.0.0.1:${address.port}`,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
