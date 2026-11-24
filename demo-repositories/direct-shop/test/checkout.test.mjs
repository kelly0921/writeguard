import assert from "node:assert/strict";
import test from "node:test";
import { createCheckout } from "../dist/checkout.js";

test("returns the PayKit v1 charge ID", async () => {
  const paykit = {
    charges: {
      async create(input) {
        assert.deepEqual(input, { amount: 2000, source: "tok_demo" });
        return { id: "ch_direct_shop" };
      }
    }
  };

  assert.equal(await createCheckout(paykit, 2000, "tok_demo"), "ch_direct_shop");
});
