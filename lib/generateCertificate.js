/*
 * A self-signed certificate for the development server, built with
 * `node:crypto`: an RSA key, and an X.509 v3 certificate DER-encoded here.
 */
import crypto from "node:crypto";
import net from "node:net";
import { promisify } from "node:util";

const generateKeyPair = promisify(crypto.generateKeyPair);

/**
 * @param {number} length length of the contents
 * @returns {Buffer} its DER length octets
 */
function encodeLength(length) {
  if (length < 0x80) {
    return Buffer.from([length]);
  }

  const octets = [];

  for (let rest = length; rest > 0; rest = Math.floor(rest / 256)) {
    octets.unshift(rest % 256);
  }

  return Buffer.from([0x80 | octets.length, ...octets]);
}

/**
 * @param {number} tag tag
 * @param {...Buffer} contents contents
 * @returns {Buffer} the element
 */
function element(tag, ...contents) {
  const body = Buffer.concat(contents);

  return Buffer.concat([Buffer.from([tag]), encodeLength(body.length), body]);
}

/**
 * @param {...Buffer} contents contents
 * @returns {Buffer} a SEQUENCE
 */
const sequence = (...contents) => element(0x30, ...contents);

/**
 * @param {Buffer} magnitude unsigned big-endian value
 * @returns {Buffer} a positive INTEGER, in as few octets as DER requires:
 * no leading zero octet unless the next one has its top bit set
 */
function positiveInteger(magnitude) {
  let start = 0;

  while (start < magnitude.length - 1 && magnitude[start] === 0) {
    start++;
  }

  const value = magnitude.subarray(start);

  return element(
    0x02,
    value[0] & 0x80 ? Buffer.concat([Buffer.from([0]), value]) : value,
  );
}

/**
 * @param {string} id dotted object identifier
 * @returns {Buffer} an OBJECT IDENTIFIER
 */
function objectIdentifier(id) {
  const [first, second, ...rest] = id.split(".").map(Number);
  const octets = [first * 40 + second];

  for (const arc of rest) {
    const arcOctets = [arc & 0x7f];

    for (let value = Math.floor(arc / 128); value > 0; value >>= 7) {
      arcOctets.unshift(0x80 | (value & 0x7f));
    }

    octets.push(...arcOctets);
  }

  return element(0x06, Buffer.from(octets));
}

/**
 * @param {Buffer} contents contents
 * @returns {Buffer} an OCTET STRING
 */
const octetString = (contents) => element(0x04, contents);

/**
 * @param {Buffer} contents contents, whole octets
 * @param {number=} unusedBits unused bits in the last octet
 * @returns {Buffer} a BIT STRING
 */
const bitString = (contents, unusedBits = 0) =>
  element(0x03, Buffer.from([unusedBits]), contents);

/**
 * @param {Date} date date, before 2050
 * @returns {Buffer} a UTCTime
 */
function utcTime(date) {
  const text = `${date.toISOString().slice(2, 19).replaceAll(/[-:T]/g, "")}Z`;

  return element(0x17, Buffer.from(text, "ascii"));
}

/**
 * @param {string} commonName common name
 * @returns {Buffer} a Name with that common name only
 */
const name = (commonName) =>
  sequence(
    element(
      0x31,
      sequence(
        objectIdentifier("2.5.4.3"),
        element(0x0c, Buffer.from(commonName, "utf8")),
      ),
    ),
  );

/**
 * @param {string} ip IPv4 or IPv6 address
 * @returns {Buffer} its octets
 */
function ipOctets(ip) {
  if (net.isIPv4(ip)) {
    return Buffer.from(ip.split(".").map(Number));
  }

  const [head, tail = ""] = ip.split("::", 2);
  /**
   * @param {string} part part of the address
   * @returns {string[]} its groups
   */
  const groups = (part) => (part ? part.split(":") : []);
  const missing = 8 - groups(head).length - groups(tail).length;
  const all = [
    ...groups(head),
    ...Array.from({ length: missing }, () => "0"),
    ...groups(tail),
  ];

  return Buffer.from(
    all.flatMap((group) => {
      const value = Number.parseInt(group, 16);

      return [value >> 8, value & 0xff];
    }),
  );
}

/**
 * @param {string} id extension identifier
 * @param {boolean} critical whether it is critical (none is, as with `selfsigned` before)
 * @param {Buffer} value DER-encoded value
 * @returns {Buffer} an Extension
 */
const extension = (id, critical, value) =>
  sequence(
    objectIdentifier(id),
    ...(critical ? [element(0x01, Buffer.from([0xff]))] : []),
    octetString(value),
  );

/**
 * @typedef {object} CertificateOptions
 * @property {string} commonName subject and issuer common name
 * @property {string[]} dnsNames DNS names it is valid for
 * @property {string[]} ipAddresses IP addresses it is valid for
 * @property {number} days days it is valid for, from now
 */

/**
 * @param {CertificateOptions} options options
 * @returns {Promise<{ key: string, cert: string }>} the private key and the certificate, PEM-encoded
 */
export default async function generateCertificate({
  commonName,
  dnsNames,
  ipAddresses,
  days,
}) {
  const { privateKey, publicKey } = await generateKeyPair("rsa", {
    modulusLength: 2048,
  });

  const notBefore = new Date();
  const notAfter = new Date(notBefore);

  notAfter.setDate(notAfter.getDate() + days);

  // A positive, nonzero serial number of up to 16 random octets
  // (RFC 5280 allows 20, counting the sign octet).
  const serial = crypto.randomBytes(16);

  serial[0] &= 0x7f;

  if (serial.every((octet) => octet === 0)) {
    serial[serial.length - 1] = 1;
  }

  // sha256WithRSAEncryption, with NULL parameters
  const signatureAlgorithm = sequence(
    objectIdentifier("1.2.840.113549.1.1.11"),
    Buffer.from([0x05, 0x00]),
  );
  const subject = name(commonName);
  const tbsCertificate = sequence(
    // version: v3
    element(0xa0, positiveInteger(Buffer.from([0x02]))),
    positiveInteger(serial),
    signatureAlgorithm,
    subject,
    sequence(utcTime(notBefore), utcTime(notAfter)),
    subject,
    publicKey.export({ type: "spki", format: "der" }),
    element(
      0xa3,
      sequence(
        // basicConstraints: cA
        extension(
          "2.5.29.19",
          false,
          sequence(element(0x01, Buffer.from([0xff]))),
        ),
        // keyUsage: digitalSignature, nonRepudiation, keyEncipherment,
        // dataEncipherment, keyCertSign
        extension("2.5.29.15", false, bitString(Buffer.from([0xf4]), 2)),
        // extKeyUsage: serverAuth, clientAuth, codeSigning, timeStamping
        extension(
          "2.5.29.37",
          false,
          sequence(
            objectIdentifier("1.3.6.1.5.5.7.3.1"),
            objectIdentifier("1.3.6.1.5.5.7.3.2"),
            objectIdentifier("1.3.6.1.5.5.7.3.3"),
            objectIdentifier("1.3.6.1.5.5.7.3.8"),
          ),
        ),
        // subjectAltName: dNSName [2], iPAddress [7]
        extension(
          "2.5.29.17",
          false,
          sequence(
            ...dnsNames.map((dnsName) =>
              element(0x82, Buffer.from(dnsName, "ascii")),
            ),
            ...ipAddresses.map((ip) => element(0x87, ipOctets(ip))),
          ),
        ),
      ),
    ),
  );
  const signature = crypto.sign("sha256", tbsCertificate, privateKey);
  const certificate = sequence(
    tbsCertificate,
    signatureAlgorithm,
    bitString(signature),
  );
  const base64 = certificate.toString("base64").replaceAll(/.{64}/g, "$&\n");

  return {
    key: /** @type {string} */ (
      privateKey.export({ type: "pkcs8", format: "pem" })
    ),
    cert: `-----BEGIN CERTIFICATE-----\n${base64.trimEnd()}\n-----END CERTIFICATE-----\n`,
  };
}
