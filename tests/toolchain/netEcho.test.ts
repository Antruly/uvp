import { existsSync } from "node:fs";
import { join } from "node:path";
import { createSocket } from "node:dgram";
import { createConnection } from "node:net";

import { afterAll, describe, expect, it } from "vitest";

import {
  buildWorkspace,
  cleanup,
  createWorkspace,
  realLibuvcpp,
  resultOrThrow,
  skipReason,
  startService,
} from "../support/realLibuvcpp.js";

/**
 * Raw TCP and UDP echo modules on a real generated service.
 *
 * The web route stays up while each module opens its own loopback listener in
 * its own thread. The probes speak raw sockets, not uvp's HTTP client, so the
 * observation is the transport itself.
 */

const SERVICE_PORT = 8150;
const TCP_PORT = 8151;
const UDP_PORT = 8152;

const hasNetEcho =
  realLibuvcpp !== undefined &&
  existsSync(join(realLibuvcpp.prefix, "include", "net", "uvcpp_tcp_server.h")) &&
  existsSync(join(realLibuvcpp.prefix, "include", "net", "uvcpp_udp_server.h"));

const tcpEcho = async (): Promise<string> =>
  await new Promise<string>((resolve, reject) => {
    const socket = createConnection(TCP_PORT, "127.0.0.1");
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("TCP echo timed out"));
    }, 3_000);
    let received = "";
    socket.on("connect", () => socket.write("ping"));
    socket.on("data", (chunk: Buffer) => {
      received += chunk.toString("utf8");
      if (received.length >= 4) {
        clearTimeout(timer);
        socket.end();
        resolve(received);
      }
    });
    socket.on("error", (cause) => {
      clearTimeout(timer);
      reject(cause);
    });
  });

const udpEcho = async (): Promise<string> =>
  await new Promise<string>((resolve, reject) => {
    const socket = createSocket("udp4");
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error("UDP echo timed out"));
    }, 3_000);
    socket.on("message", (message) => {
      clearTimeout(timer);
      socket.close();
      resolve(message.toString("utf8"));
    });
    socket.send("ping", UDP_PORT, "127.0.0.1");
  });

describe.skipIf(realLibuvcpp === undefined || !hasNetEcho)(
  realLibuvcpp === undefined
    ? `the raw TCP/UDP echo modules — skipped: ${skipReason}`
    : !hasNetEcho
      ? `the raw TCP/UDP echo modules — skipped: libuvcpp ${realLibuvcpp.version} does not ship both net server headers`
      : `the raw TCP/UDP echo modules, on real CMake, libuvcpp ${realLibuvcpp.version}`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("echoes one TCP payload and one UDP datagram", async () => {
      const workspace = await createWorkspace(
        "hello-http",
        SERVICE_PORT,
        ["tcp", "udp"],
        ["tcp-echo", "udp-echo"],
        "split",
      );
      const build = resultOrThrow(await buildWorkspace(workspace));
      expect(
        build["succeeded"],
        JSON.stringify(build["diagnostics"] ?? build).slice(0, 2_000),
      ).toBe(true);

      const service = await startService(workspace, {
        env: { UVP_TCP_ECHO_PORT: String(TCP_PORT), UVP_UDP_ECHO_PORT: String(UDP_PORT) },
      });
      try {
        // The listeners start on their own threads just after the HTTP
        // listener; retry the probes rather than assuming that race.
        let tcp = "";
        let udp = "";
        for (let attempt = 0; attempt < 30 && (tcp !== "ping" || udp !== "ping"); attempt += 1) {
          if (tcp !== "ping") tcp = await tcpEcho().catch(() => "");
          if (udp !== "ping") udp = await udpEcho().catch(() => "");
          if (tcp !== "ping" || udp !== "ping")
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        expect(tcp).toBe("ping");
        expect(udp).toBe("ping");
      } finally {
        await service.stop();
      }
    }, 120_000);
  },
);
