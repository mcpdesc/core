import {
  projectEffectiveProtocolView,
  resolveMcpDescriptionComponentReferences,
  V0_8_REV_20261021_SPECIFICATION,
  V0_8_SCHEMA_URI,
  V0_9_SCHEMA_URI,
  V0_9_SPECIFICATION,
  V0_9_1_DRAFT_1_SPECIFICATION,
  v0_9Snapshot,
  type CoreDiagnostic,
  type JsonValue,
  type McpDescriptionDocument,
  type ProjectEffectiveProtocolViewOptions,
} from '@mcpdesc/core';
import { builtInRules, catalogDigest } from './built-in-rules.js';
import { Differ, type DiffResult, type Dump, type Change } from './differ.js';
import { RulesEngine, type AnalysisResult } from './rules-engine.js';

export const supportedSelectors = [
  V0_8_REV_20261021_SPECIFICATION,
  V0_9_SPECIFICATION,
  V0_9_1_DRAFT_1_SPECIFICATION,
] as const;
export const supportedProtocolVersions = v0_9Snapshot.protocolVersions;
export const engineVersion = '0.1.0';

export type ComparisonSelector = (typeof supportedSelectors)[number];
export type ProtocolVersion =
  ProjectEffectiveProtocolViewOptions['protocolVersion'];
export type ChangeRecord = Omit<Change, 'from' | 'to'> & {
  from?: JsonValue;
  to?: JsonValue;
};
export type StructuralDiff = Omit<DiffResult, 'changes'> & {
  changes: ChangeRecord[];
};
export type ComparisonDiagnostic = CoreDiagnostic & { side: 'from' | 'to' };
export interface ComparisonInput {
  document: unknown;
  selector?: ComparisonSelector;
  protocolVersion?: ProtocolVersion;
  label?: string;
}
export interface CompareDescriptionsOptions {
  from: ComparisonInput;
  to: ComparisonInput;
  normalize?: 'sorted';
}
export interface EffectiveInput {
  label: string;
  selector: ComparisonSelector;
  protocolVersion: ProtocolVersion;
}
export type ComparisonResult =
  | { ok: false; diagnostics: ComparisonDiagnostic[] }
  | {
      ok: true;
      engineVersion: string;
      from: EffectiveInput;
      to: EffectiveInput;
      diagnostics: ComparisonDiagnostic[];
      classification: 'not-evaluated';
      diff: StructuralDiff;
    };

const differ = new Differ();
const rulesEngine = new RulesEngine(builtInRules);

function sortedJson<Value>(value: Value): Value {
  if (Array.isArray(value)) return value.map(sortedJson) as Value;
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, sortedJson(record[key])]),
    ) as Value;
  }
  return value;
}

function prepare(input: ComparisonInput, side: 'from' | 'to') {
  const { document } = input;
  const failure = (code: string, message: string, path: string[]) => ({
    ok: false as const,
    diagnostics: [
      { side, code, message, path, phase: 'source', severity: 'error' },
    ] satisfies ComparisonDiagnostic[],
  });
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    return failure(
      'invalid-document',
      'Expected a parsed MCP Description object',
      [],
    );
  }
  const source = document as Record<string, unknown>;
  if (
    source.mcpdesc !== '0.8.0' &&
    source.mcpdesc !== '0.9.0' &&
    source.mcpdesc !== '0.9.1'
  ) {
    return failure(
      'unsupported-format',
      'Expected MCP Description format 0.8.0, 0.9.0, or 0.9.1',
      ['mcpdesc'],
    );
  }
  const selector =
    input.selector ??
    (source.mcpdesc === '0.8.0'
      ? V0_8_REV_20261021_SPECIFICATION
      : source.mcpdesc === '0.9.0'
        ? V0_9_SPECIFICATION
        : undefined);
  if (selector === undefined) {
    return failure(
      'selector-required',
      'Format 0.9.1 requires an explicit selector',
      ['mcpdesc'],
    );
  }
  if (!supportedSelectors.includes(selector)) {
    return failure(
      'unsupported-selector',
      `Unsupported selector: ${selector}`,
      ['mcpdesc'],
    );
  }
  if (
    (source.mcpdesc === '0.8.0' &&
      selector !== V0_8_REV_20261021_SPECIFICATION) ||
    (source.mcpdesc === '0.9.0' && selector !== V0_9_SPECIFICATION) ||
    (source.mcpdesc === '0.9.1' && selector !== V0_9_1_DRAFT_1_SPECIFICATION)
  ) {
    return failure(
      'selector-format-mismatch',
      'The selector must match the input document format',
      ['mcpdesc'],
    );
  }
  const schemaUri =
    source.mcpdesc === '0.8.0' ? V0_8_SCHEMA_URI : V0_9_SCHEMA_URI;
  if (
    input.selector === undefined &&
    source.$schema !== undefined &&
    source.$schema !== schemaUri
  ) {
    return failure(
      'unsupported-schema-selector',
      'The schema identity does not identify a supported selector',
      ['$schema'],
    );
  }
  const versions = source.protocolVersions;
  if (
    !Array.isArray(versions) ||
    versions.length === 0 ||
    versions.some((version) => typeof version !== 'string')
  ) {
    return failure(
      'invalid-protocol-versions',
      'Expected non-empty protocolVersions',
      ['protocolVersions'],
    );
  }
  const version =
    input.protocolVersion ?? (versions.length === 1 ? versions[0] : undefined);
  if (version === undefined) {
    return failure(
      'ambiguous-protocol-view',
      'Select a protocol version for this input',
      ['protocolVersions'],
    );
  }
  if (!supportedProtocolVersions.includes(version)) {
    return failure(
      'unsupported-protocol-view',
      `Unsupported protocol version: ${version}`,
      ['protocolVersions'],
    );
  }
  const view = projectEffectiveProtocolView(document, {
    selector,
    protocolVersion: version,
  });
  const diagnostics = view.diagnostics.map((diagnostic) => ({
    ...diagnostic,
    side,
  }));
  if (!view.ok) return { ok: false as const, diagnostics };
  const resolved = resolveMcpDescriptionComponentReferences(view.value, {
    selector,
  });
  diagnostics.push(
    ...resolved.diagnostics.map((diagnostic) => ({ ...diagnostic, side })),
  );
  if (!resolved.ok) return { ok: false as const, diagnostics };
  const selected: EffectiveInput = {
    selector,
    protocolVersion: version,
    label: input.label ?? side,
  };
  return {
    ok: true as const,
    diagnostics,
    selected,
    document: sortedJson(resolved.value),
  };
}

function asDump(
  document: McpDescriptionDocument,
  protocolVersion: ProtocolVersion,
  preserveListPresence: boolean,
): Dump {
  const { info, capabilities, instructions } = document;
  const declared = Array.isArray(capabilities) ? capabilities[0] : capabilities;
  const { protocolVersions: _versions, ...flags } = (declared ?? {}) as Record<
    string,
    JsonValue
  >;
  const nonempty = (value: unknown) => Array.isArray(value) && value.length > 0;
  const inferred = {
    ...(nonempty(document.tools) ? { tools: {} } : {}),
    ...(nonempty(document.resources) ? { resources: {} } : {}),
    ...(nonempty(document.prompts) ? { prompts: {} } : {}),
  };
  return {
    version: document.mcpdesc,
    serverInfo: {
      ...info,
      protocolVersion,
      capabilities: declared ? flags : inferred,
      ...(typeof instructions === 'string' ? { instructions } : {}),
    } as Dump['serverInfo'],
    tools: (document.tools ??
      (preserveListPresence ? undefined : [])) as Dump['tools'],
    prompts: (document.prompts ??
      (preserveListPresence ? undefined : [])) as Dump['prompts'],
    resources: (document.resources ??
      (preserveListPresence ? undefined : [])) as Dump['resources'],
    resourceTemplates: (document.resourceTemplates ??
      (preserveListPresence ? undefined : [])) as Dump['resourceTemplates'],
  };
}

export async function compareDescriptions(
  options: CompareDescriptionsOptions,
): Promise<ComparisonResult> {
  const from = prepare(options.from, 'from');
  const to = prepare(options.to, 'to');
  const diagnostics = [...from.diagnostics, ...to.diagnostics];
  if (!from.ok || !to.ok) return { ok: false, diagnostics };
  const preserveListPresence =
    from.selected.selector === V0_9_1_DRAFT_1_SPECIFICATION ||
    to.selected.selector === V0_9_1_DRAFT_1_SPECIFICATION;
  const fromDump = asDump(
    from.document,
    from.selected.protocolVersion,
    preserveListPresence,
  );
  const toDump = asDump(
    to.document,
    to.selected.protocolVersion,
    preserveListPresence,
  );
  const diff = await differ.compareDumps(
    fromDump,
    toDump,
    from.selected.label,
    to.selected.label,
    !preserveListPresence ||
      Boolean(from.document.capabilities && to.document.capabilities),
  );
  return {
    ok: true,
    engineVersion,
    from: from.selected,
    to: to.selected,
    diagnostics,
    classification: 'not-evaluated',
    diff: JSON.parse(JSON.stringify(diff)) as StructuralDiff,
  };
}

export type RuleMatch =
  | { status: 'no-rule'; message: string }
  | {
      status: 'matched';
      ruleId: string;
      breaking: boolean;
      severity: string;
      message: string;
    };
export type ClassificationResult =
  | {
      ok: false;
      diagnostics: { code: string; severity: 'error'; message: string }[];
    }
  | {
      ok: true;
      engineVersion: string;
      catalog: { id: string; version: string; sha256: string };
      changes: ({ changeId: string } & RuleMatch)[];
      cliAnalysis: AnalysisResult;
    };

export function classifyChanges({
  diff,
  rules = 'built-in',
}: {
  diff: StructuralDiff;
  rules?: 'built-in';
}): ClassificationResult {
  if (
    rules !== 'built-in' ||
    diff.schemaVersion !==
      'https://developer.cisco.com/mcpcontract/schema/diff/1.0.0'
  ) {
    return {
      ok: false,
      diagnostics: [
        {
          severity: 'error',
          code: 'unsupported-classification-input',
          message:
            'Expected the built-in catalog and structural diff schema 1.0.0',
        },
      ],
    };
  }
  return {
    ok: true,
    engineVersion,
    catalog: {
      id: 'mcpcontract/built-in',
      version: builtInRules.version,
      sha256: catalogDigest,
    },
    changes: diff.changes.map((change) => {
      const match = rulesEngine.match(change as Change);
      return match.status === 'matched'
        ? { changeId: change.id, ...match }
        : {
            changeId: change.id,
            status: 'no-rule',
            message: 'No built-in rule matched this change',
          };
    }),
    cliAnalysis: JSON.parse(
      JSON.stringify(
        rulesEngine.analyze(
          diff as DiffResult,
          `${diff.comparison.from.file} -> ${diff.comparison.to.file}`,
          'built-in',
        ),
      ),
    ) as AnalysisResult,
  };
}
