import crypto from "node:crypto";
import { once } from "node:events";
import https from "node:https";
import { before, describe, it, mock } from "node:test";
import { expect } from "expect";
import generateCertificate from "../lib/generateCertificate.js";

describe("generateCertificate", () => {
  let key;
  let cert;
  let certificate;

  before(async () => {
    ({ key, cert } = await generateCertificate({
      commonName: "localhost",
      dnsNames: ["localhost", "*.lvh.me"],
      ipAddresses: ["127.0.0.1", "fe80::1"],
      days: 30,
    }));
    certificate = new crypto.X509Certificate(cert);
  });

  it("is a self-signed CA certificate for its key", () => {
    expect(certificate.subject).toBe("CN=localhost");
    expect(certificate.issuer).toBe("CN=localhost");
    expect(certificate.ca).toBe(true);
    expect(certificate.verify(certificate.publicKey)).toBe(true);
    expect(certificate.checkPrivateKey(crypto.createPrivateKey(key))).toBe(
      true,
    );
    expect(certificate.publicKey.asymmetricKeyDetails.modulusLength).toBe(2048);
  });

  it("is valid from now for the given number of days", () => {
    const from = Date.parse(certificate.validFrom);
    const to = Date.parse(certificate.validTo);

    expect(Math.abs(from - Date.now())).toBeLessThan(60 * 1000);
    expect(Math.round((to - from) / (24 * 60 * 60 * 1000))).toBe(30);
  });

  it("names the hosts and addresses it is for, and only those", () => {
    expect(certificate.subjectAltName).toBe(
      "DNS:localhost, DNS:*.lvh.me, IP Address:127.0.0.1, IP Address:FE80:0:0:0:0:0:0:1",
    );
    expect(certificate.checkHost("localhost")).toBe("localhost");
    expect(certificate.checkHost("app.lvh.me")).toBe("*.lvh.me");
    expect(certificate.checkHost("example.com")).toBeUndefined();
    expect(certificate.checkIP("127.0.0.1")).toBe("127.0.0.1");
    expect(certificate.checkIP("fe80::1")).toBe("fe80::1");
  });

  it("is a serial number of its own each time", async () => {
    const other = new crypto.X509Certificate(
      (
        await generateCertificate({
          commonName: "localhost",
          dnsNames: ["localhost"],
          ipAddresses: [],
          days: 1,
        })
      ).cert,
    );

    expect(other.serialNumber).not.toBe(certificate.serialNumber);
  });

  for (const [label, octets, serialNumber] of [
    ["a redundant leading zero", [0x00, 0x01], "01"],
    ["a sign octet it needs", [0x00, 0x80], "80"],
    ["all zeros", [], "01"],
  ]) {
    it(`encodes a serial number with ${label} as DER requires`, async () => {
      const randomBytes = mock.method(crypto, "randomBytes", (size) => {
        const bytes = Buffer.alloc(size);

        bytes.set(octets);

        return bytes;
      });

      try {
        const pems = await generateCertificate({
          commonName: "localhost",
          dnsNames: ["localhost"],
          ipAddresses: [],
          days: 1,
        });

        // OpenSSL refuses an INTEGER with a redundant leading zero octet.
        expect(() => https.createServer(pems)).not.toThrow();
        expect(
          new crypto.X509Certificate(pems.cert).serialNumber.startsWith(
            serialNumber,
          ),
        ).toBe(true);
      } finally {
        randomBytes.mock.restore();
      }
    });
  }

  it("serves TLS that a client trusting it verifies", async () => {
    const server = https.createServer({ key, cert }, (req, res) => {
      res.end("ok");
    });

    server.listen(0, "127.0.0.1");
    await once(server, "listening");

    try {
      const body = await new Promise((resolve, reject) => {
        https
          .get(
            `https://127.0.0.1:${server.address().port}/`,
            { ca: cert, servername: "localhost" },
            (res) => {
              let data = "";

              res.on("data", (chunk) => {
                data += chunk;
              });
              res.on("end", () => resolve(data));
            },
          )
          .on("error", reject);
      });

      expect(body).toBe("ok");
    } finally {
      server.close();
    }
  });
});
