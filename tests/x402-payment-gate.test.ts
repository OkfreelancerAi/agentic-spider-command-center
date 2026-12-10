import { describe, expect, it } from "vitest";
import {
  assertMatchingBaseTransfer,
  validateAuthorization,
  validatePaymentEnvelope,
  type PaymentPayload,
  type PaymentRequirement,
} from "../lib/x402/payment-gate";

const requirement: PaymentRequirement = {
  scheme: "exact",
  network: "eip155:8453",
  asset: "0x833589fcd6edb6e08f4c7c32d4f71b54bdA02913",
  payTo: "0x1111111111111111111111111111111111111111",
  maxAmountRequired: "10000",
  resource: "https://example.test/api/x402/agent-job",
  description: "test",
  mimeType: "application/json",
  maxTimeoutSeconds: 300,
};
const valid = (): PaymentPayload => ({
  x402Version: 2, scheme: "exact", network: "eip155:8453",
  payload: { authorization: {
    from: "0x2222222222222222222222222222222222222222",
    to: requirement.payTo, value: "10000",
    validAfter: "0", validBefore: String(Math.floor(Date.now() / 1000) + 300),
    nonce: "0x" + "ab".repeat(32),
  }, signature: "0xsignature" },
});

describe("Base x402 payment gate", () => {
  it("rejects a wrong chain or payment scheme", () => {
    const p = valid(); p.network = "eip155:1";
    expect(() => validatePaymentEnvelope(p)).toThrow("PAYMENT_NETWORK_OR_SCHEME_MISMATCH");
  });
  it("rejects wrong recipient", () => {
    const p = valid(); (p.payload.authorization as any).to = "0x3333333333333333333333333333333333333333";
    expect(() => validateAuthorization(p, requirement)).toThrow("PAYMENT_RECIPIENT_MISMATCH");
  });
  it("rejects underpayment or overpayment", () => {
    const p = valid(); (p.payload.authorization as any).value = "9999";
    expect(() => validateAuthorization(p, requirement)).toThrow("PAYMENT_AMOUNT_MISMATCH");
  });
  it("rejects expired authorization", () => {
    const p = valid(); (p.payload.authorization as any).validBefore = "1";
    expect(() => validateAuthorization(p, requirement)).toThrow("PAYMENT_AUTHORIZATION_EXPIRED");
  });
  it("rejects malformed payer and nonce", () => {
    const p = valid(); (p.payload.authorization as any).nonce = "bad";
    expect(() => validateAuthorization(p, requirement)).toThrow("PAYMENT_NONCE_INVALID");
  });
  it("accepts exactly one matching Base USDC transfer", () => {
    const transfers = [{ token: requirement.asset, from: "0x2222222222222222222222222222222222222222", to: requirement.payTo, value: "10000" }];
    expect(assertMatchingBaseTransfer(transfers, requirement).value).toBe("10000");
  });
  it("rejects a wrong token, recipient, amount, or ambiguous duplicate transfer", () => {
    const base = { from: "0x2222222222222222222222222222222222222222", to: requirement.payTo, value: "10000" };
    expect(() => assertMatchingBaseTransfer([{ ...base, token: "0x3333333333333333333333333333333333333333" }], requirement)).toThrow("BASE_USDC_TRANSFER_MISMATCH");
    expect(() => assertMatchingBaseTransfer([{ ...base, token: requirement.asset, to: "0x4444444444444444444444444444444444444444" }], requirement)).toThrow("BASE_USDC_TRANSFER_MISMATCH");
    expect(() => assertMatchingBaseTransfer([{ ...base, token: requirement.asset, value: "10001" }], requirement)).toThrow("BASE_USDC_TRANSFER_MISMATCH");
    expect(() => assertMatchingBaseTransfer([{ ...base, token: requirement.asset }, { ...base, token: requirement.asset }], requirement)).toThrow("BASE_USDC_TRANSFER_MISMATCH");
  });
});
