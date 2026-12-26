// Problem: Chainable async queue
// Queue async steps and run them in order. Each method returns `this` so calls can chain.
//
// Example:
//   driver.pick('Ada').drive('airport').drop().run()

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class Driver {
  constructor() {
    this.steps = [];
  }

  pick(name) {
    this.steps.push(async () => {
      console.log('pick', name);
      await delay(10);
    });
    return this;
  }

  drive(place) {
    this.steps.push(async () => {
      console.log('drive', place);
      await delay(10);
    });
    return this;
  }

  drop() {
    this.steps.push(async () => {
      console.log('drop');
      await delay(10);
    });
    return this;
  }

  async run() {
    for (const step of this.steps) await step();
  }
}

await new Driver().pick('Ada').drive('airport').drop().run();
