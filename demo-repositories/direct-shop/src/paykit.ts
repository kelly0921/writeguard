export interface PayKitV1Client {
  charges: {
    create(input: { amount: number; source: string }): Promise<{ id: string }>;
  };
}

export interface PayKitV2Client {
  paymentIntents: {
    create(input: {
      amount: number;
      payment_method: string;
    }): Promise<{
      id: string;
      status: "succeeded" | "requires_action";
      client_secret: string | null;
    }>;
  };
}
