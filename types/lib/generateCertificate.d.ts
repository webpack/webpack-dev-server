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
export default function generateCertificate({
  commonName,
  dnsNames,
  ipAddresses,
  days,
}: CertificateOptions): Promise<{
  key: string;
  cert: string;
}>;
export type CertificateOptions = {
  /**
   * subject and issuer common name
   */
  commonName: string;
  /**
   * DNS names it is valid for
   */
  dnsNames: string[];
  /**
   * IP addresses it is valid for
   */
  ipAddresses: string[];
  /**
   * days it is valid for, from now
   */
  days: number;
};
