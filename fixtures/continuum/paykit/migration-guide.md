# PayKit v1 -> v2 migration

Replace `charges.create({ amount, source })` with
`paymentIntents.create({ amount, payment_method })`.

This is a behavioral migration. If the returned payment intent has
`status === "requires_action"`, return its `client_secret` so the caller can
complete customer authentication. For all other successful intents, return a
structured result with the payment intent ID.

A patch that only renames the operation or parameter is incomplete.
