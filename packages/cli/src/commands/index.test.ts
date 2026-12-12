import { describe, expect, it } from "vitest";
import {
  agentCommand,
  analyzeCommand,
  approveCommand,
  checkCommand,
  ingestCommand,
  initCommand,
  pipelineCommand,
  recoverCommand,
  reportCommand,
  simulateCommand,
  auditCommand,
  userCommand,
} from "./index.js";

describe("CLI command registration", () => {
  const builders = {
    init: initCommand,
    ingest: ingestCommand,
    analyze: analyzeCommand,
    simulate: simulateCommand,
    recover: recoverCommand,
    approve: approveCommand,
    check: checkCommand,
    report: reportCommand,
    agent: agentCommand,
    pipeline: pipelineCommand,
    user: userCommand,
    audit: auditCommand,
  };

  for (const [name, build] of Object.entries(builders)) {
    it(`registers the "${name}" command with a name and description`, () => {
      const command = build();
      expect(command.name()).toBe(name);
      expect(command.description().length).toBeGreaterThan(0);
    });
  }

  it("registers a `run` subcommand under `pipeline`", () => {
    const command = pipelineCommand();
    const subcommandNames = command.commands.map((sub) => sub.name());
    expect(subcommandNames).toContain("run");
  });
});
