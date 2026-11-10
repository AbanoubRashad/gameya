/**
 * Payment rails. Only the mock is implemented; a real provider would implement
 * the same interface. No real money is ever charged or paid out.
 */
export interface ChargeRequest {
  installmentId: string;
  userId: string;
  amount: number;
  method: string;
}
export interface PayoutRequest {
  payoutId: string;
  userId: string;
  amount: number;
}
export interface PaymentResult {
  ok: boolean;
  ref?: string;
  error?: string;
}

export interface PaymentProvider {
  charge(req: ChargeRequest): Promise<PaymentResult>;
  payout(req: PayoutRequest): Promise<PaymentResult>;
}

/** Succeeds by default. `shouldFail(userId)` lets /admin force failures to demo defaults. */
export class MockPaymentProvider implements PaymentProvider {
  constructor(private shouldFail: (userId: string) => boolean | Promise<boolean> = () => false) {}

  async charge(req: ChargeRequest): Promise<PaymentResult> {
    if (await this.shouldFail(req.userId)) return { ok: false, error: "mock_declined" };
    return { ok: true, ref: `mock_ch_${req.installmentId}` };
  }

  async payout(req: PayoutRequest): Promise<PaymentResult> {
    return { ok: true, ref: `mock_po_${req.payoutId}` };
  }
}
