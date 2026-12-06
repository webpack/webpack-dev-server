/** @import { ConsoleMessage } from "puppeteer" */

// Chromium's errors for the machine running out of sockets or socket buffers,
// which Windows CI runners do now and then once a long suite has opened
// thousands of connections. They say nothing about the server under test.
const RUNNER_SOCKET_ERROR =
  /^WebSocket connection to '[^']+' failed: .*net::ERR_(?:NO_BUFFER_SPACE|INSUFFICIENT_RESOURCES)$/;
const CONNECTED = "[webpack-dev-server] connected";
const OUTAGE = new Set([
  "[webpack-dev-server] Disconnected!",
  "[webpack-dev-server] Trying to reconnect...",
]);
// The client retries after about a second; this leaves room for a few.
const RECONNECT_TIMEOUT = 15000;

/**
 * @param {ConsoleMessage[]} consoleMessages messages, still being added to
 * @param {number} from index to look from
 * @returns {Promise<number>} index of the next `connected`, or -1 if none came in time
 */
async function waitForConnected(consoleMessages, from) {
  const deadline = Date.now() + RECONNECT_TIMEOUT;

  for (;;) {
    const index = consoleMessages
      .slice(from)
      .findIndex((message) => message.text() === CONNECTED);

    if (index !== -1) {
      return from + index;
    }

    if (Date.now() >= deadline) {
      return -1;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  }
}

/**
 * The text of the messages a page logged, for a snapshot, without an outage
 * the runner caused: a WebSocket that failed for lack of sockets, and the
 * client saying it lost the connection and retried, once it has connected
 * again. Anything else is kept as it is, and so is an outage the client did
 * not get over, so a server that refuses the connection still fails the test.
 * @param {ConsoleMessage[]} consoleMessages messages the page logged so far, still being added to
 * @returns {Promise<string[]>} their text
 */
export default async function consoleTexts(consoleMessages) {
  /** @type {Set<number>} */
  const dropped = new Set();
  let from = 0;

  for (;;) {
    const next = consoleMessages
      .slice(from)
      .findIndex((message) => RUNNER_SOCKET_ERROR.test(message.text()));

    if (next === -1) {
      break;
    }

    const failed = from + next;

    const reconnected = await waitForConnected(consoleMessages, failed);

    if (reconnected === -1) {
      break;
    }

    for (let index = failed; index < reconnected; index++) {
      const text = consoleMessages[index].text();

      if (RUNNER_SOCKET_ERROR.test(text) || OUTAGE.has(text)) {
        dropped.add(index);
      }
    }

    from = reconnected;
  }

  return consoleMessages
    .filter((_message, index) => !dropped.has(index))
    .map((message) => message.text());
}
