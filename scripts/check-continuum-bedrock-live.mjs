const required = ["AWS_REGION", "BEDROCK_MODEL_ID"];

if (process.env.RUN_CONTINUUM_BEDROCK_LIVE !== "1") {
  throw new Error("Set RUN_CONTINUUM_BEDROCK_LIVE=1 to authorize the opt-in live Bedrock test");
}

for (const name of required) {
  if (!process.env[name]?.trim()) {
    throw new Error(`${name} is required for the live Bedrock test`);
  }
}

console.log("Continuum live Bedrock preflight passed; credentials will use the AWS SDK chain.");
