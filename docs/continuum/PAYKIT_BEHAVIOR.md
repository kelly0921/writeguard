# Frozen PayKit v1 -> v2 behavior

This contract is immutable for the hackathon demo unless the authoritative
brief changes.

## PayKit v1

`paykit.charges.create({ amount, source })` resolves to a charge. Customer code
returns the charge ID as a string.

## PayKit v2

`paykit.paymentIntents.create({ amount, payment_method })` resolves to a payment
intent.

- When `status` is `requires_action`, customer code returns
  `{ status: "requires_action", clientSecret }`.
- Otherwise customer code returns
  `{ status: "succeeded", paymentId }`.

Compatibility requires both the new operation and the `requires_action`
behavior. A rename-only patch is invalid.

The machine-readable sources are:

- `fixtures/continuum/paykit/v1.openapi.json`
- `fixtures/continuum/paykit/v2.openapi.json`
- `fixtures/continuum/paykit/change-contract.json`
- `fixtures/continuum/paykit/migration-guide.md`
