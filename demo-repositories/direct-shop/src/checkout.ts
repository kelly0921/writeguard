import type { PayKitV1Client } from "./paykit.js";

export async function createCheckout(
  paykit: PayKitV1Client,
  amount: number,
  paymentToken: string
): Promise<string> {
  const charge = await paykit.charges.create({
    amount,
    source: paymentToken
  });

  return charge.id;
}
