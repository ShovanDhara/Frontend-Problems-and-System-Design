// Problem: Analytics queue
// logEvent() should send events one after another, in order.
//
// Example:
//   sdk.logEvent('open');
//   sdk.logEvent('click');
//   // sends open, then click

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class Analytics {
  constructor() {
    this.queue = [];
    this.sending = false;
  }

  logEvent(name) {
    this.queue.push(name);
    void this.flush();
  }

  async flush() {
    if (this.sending) return;
    this.sending = true;

    while (this.queue.length) {
      const name = this.queue.shift();
      console.log('send', name);
      await delay(20);
    }

    this.sending = false;
  }
}

const sdk = new Analytics();
sdk.logEvent('open');
sdk.logEvent('click');
sdk.logEvent('close');
await delay(80);
