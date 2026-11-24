export const migrationPlanJsonSchema = {
  type: "object",
  properties: {
    schemaVersion: { type: "integer", const: 1 },
    repository: { type: "string" },
    provider: { type: "string" },
    versionTransition: { type: "string" },
    filesToModify: { type: "array", items: { type: "string" } },
    behavioralChanges: { type: "array", items: { type: "string" } },
    testsToUpdate: { type: "array", items: { type: "string" } },
    retrievedMemoryIds: { type: "array", items: { type: "string" } },
    expectedRisks: { type: "array", items: { type: "string" } }
  },
  required: [
    "schemaVersion",
    "repository",
    "provider",
    "versionTransition",
    "filesToModify",
    "behavioralChanges",
    "testsToUpdate",
    "retrievedMemoryIds",
    "expectedRisks"
  ],
  additionalProperties: false
} as const;

export const patchProposalJsonSchema = {
  type: "object",
  properties: {
    schemaVersion: { type: "integer", const: 1 },
    summary: { type: "string" },
    edits: {
      type: "array",
      items: {
        type: "object",
        properties: {
          path: { type: "string" },
          content: { type: "string" }
        },
        required: ["path", "content"],
        additionalProperties: false
      }
    }
  },
  required: ["schemaVersion", "summary", "edits"],
  additionalProperties: false
} as const;
