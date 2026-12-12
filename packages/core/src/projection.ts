import {
  Validator,
  type Schema,
  type SchemaDraft,
} from '@cfworker/json-schema';
import {
  validateMcpDescription,
  type McpDescriptionDiagnostic,
  type SupportedProtocolVersion,
} from '@mcpdesc/validator/standalone';
import schema2024_11_05 from './mcp-schemas/2024-11-05/schema.json' with { type: 'json' };
import schema2025_03_26 from './mcp-schemas/2025-03-26/schema.json' with { type: 'json' };
import schema2025_06_18 from './mcp-schemas/2025-06-18/schema.json' with { type: 'json' };
import schema2025_11_25 from './mcp-schemas/2025-11-25/schema.json' with { type: 'json' };
import schema2026_07_28 from './mcp-schemas/2026-07-28/schema.json' with { type: 'json' };

import type {
  CoreDiagnostic,
  DiagnosticPhase,
  JsonObject,
  McpDescriptionDocument,
  OperationResult,
  ProtocolScopedDeclaration,
} from './model.js';
import {
  selectCoreSpecification,
  V0_9_1_DRAFT_1_SPECIFICATION,
  V0_9_SPECIFICATION,
  V0_9_RC_3_SPECIFICATION,
  type CoreSelectorOptions,
  type SupportedCoreSpecification,
} from './snapshot.js';
import { resolveMcpDescriptionComponentReferences } from './components.js';
import { orderNativeValue } from './document-ordering.js';

const scopedCollections = [
  'transports',
  'capabilities',
  'tools',
  'resources',
  'resourceTemplates',
  'prompts',
] as const;

const primitiveCollections = [
  'tools',
  'resources',
  'resourceTemplates',
  'prompts',
] as const;

const mcpSchemas: Readonly<Record<SupportedProtocolVersion, Schema>> = {
  '2024-11-05': schema2024_11_05 as Schema,
  '2025-03-26': schema2025_03_26 as Schema,
  '2025-06-18': schema2025_06_18 as Schema,
  '2025-11-25': schema2025_11_25 as Schema,
  '2026-07-28': schema2026_07_28 as Schema,
};

const nativeSchemaValidators = new Map<string, Validator>();

function nativeSchemaValidator(
  protocolVersion: SupportedProtocolVersion,
  typeName: string,
): Validator {
  const key = `${protocolVersion}/${typeName}`;
  const cached = nativeSchemaValidators.get(key);
  if (cached) return cached;

  const schema = structuredClone(mcpSchemas[protocolVersion]);
  const definitions = schema.$defs ? '$defs' : 'definitions';
  const draft: SchemaDraft = schema.$schema?.includes('2020-12')
    ? '2020-12'
    : '7';
  const validator = new Validator(
    { ...schema, $ref: `#/${definitions}/${typeName}` },
    draft,
  );
  nativeSchemaValidators.set(key, validator);
  return validator;
}

function instancePath(
  location: string,
  value: unknown,
): readonly (number | string)[] {
  if (!location.startsWith('#/')) return [];
  let current = value;
  return location
    .slice(2)
    .split('/')
    .map((segment) => segment.replaceAll('~1', '/').replaceAll('~0', '~'))
    .map((segment) => {
      if (Array.isArray(current) && /^(?:0|[1-9]\d*)$/.test(segment)) {
        const index = Number(segment);
        current = current[index];
        return index;
      }
      if (
        typeof current === 'object' &&
        current !== null &&
        !Array.isArray(current)
      ) {
        current = (current as Record<string, unknown>)[segment];
      }
      return segment;
    });
}

function postconditionDiagnostic(
  value: JsonObject,
  typeName: string,
  collection: string,
  declarationIndex: number,
  protocolVersion: SupportedProtocolVersion,
): CoreDiagnostic | undefined {
  const result = nativeSchemaValidator(protocolVersion, typeName).validate(
    value,
  );
  if (result.valid || result.errors.length === 0) return undefined;
  const error = result.errors.reduce((deepest, candidate) =>
    candidate.instanceLocation.length > deepest.instanceLocation.length
      ? candidate
      : deepest,
  );
  return {
    code: 'projection-postcondition-failed',
    severity: 'error',
    message: `Projected MCP ${typeName} does not validate for protocol revision ${JSON.stringify(protocolVersion)}: ${error.error}`,
    path: [
      collection,
      declarationIndex,
      ...instancePath(error.instanceLocation, value),
    ],
    rule: 'mcpdesc.projection.native-schema',
    phase: 'operation',
    protocolVersion,
  };
}

export interface ProjectEffectiveProtocolViewOptions extends CoreSelectorOptions {
  readonly protocolVersion: SupportedProtocolVersion;
}

function diagnosticsForPhase(
  diagnostics: readonly McpDescriptionDiagnostic[],
  phase: DiagnosticPhase,
  protocolVersion: SupportedProtocolVersion,
): CoreDiagnostic[] {
  return diagnostics.map((diagnostic) => ({
    ...diagnostic,
    phase,
    protocolVersion,
  }));
}

function diagnosticIdentity(diagnostic: CoreDiagnostic): string {
  return JSON.stringify([
    diagnostic.code,
    diagnostic.severity,
    diagnostic.message,
    diagnostic.path,
    diagnostic.protocolVersion,
    diagnostic.rule,
    diagnostic.protocolVersions,
    diagnostic.detail,
    diagnostic.relatedLocations,
  ]);
}

function uniqueDiagnostics(
  ...groups: readonly (readonly CoreDiagnostic[])[]
): CoreDiagnostic[] {
  const seen = new Set<string>();
  return groups.flatMap((group) =>
    group.filter((diagnostic) => {
      const identity = diagnosticIdentity(diagnostic);
      if (seen.has(identity)) return false;
      seen.add(identity);
      return true;
    }),
  );
}

function operationDiagnostic(
  code: string,
  message: string,
  path: readonly (number | string)[],
  protocolVersion: SupportedProtocolVersion,
): CoreDiagnostic {
  return {
    code,
    severity: 'error',
    message,
    path,
    phase: 'operation',
    protocolVersion,
  };
}

function effectiveScope(
  declaration: ProtocolScopedDeclaration,
  parentScope: readonly string[],
): readonly string[] {
  return declaration.protocolVersions ?? parentScope;
}

function withoutScope<T extends ProtocolScopedDeclaration>(declaration: T): T {
  const result = structuredClone(declaration);
  delete result.protocolVersions;
  return result;
}

function projectDeclaration(
  declaration: ProtocolScopedDeclaration,
  parentScope: readonly string[],
  protocolVersion: SupportedProtocolVersion,
  specification: SupportedCoreSpecification,
): ProtocolScopedDeclaration {
  const declarationScope = effectiveScope(declaration, parentScope);
  const projected = withoutScope(declaration);
  const elicitations = declaration.elicitations;

  if (Array.isArray(elicitations)) {
    const projectedElicitations = elicitations
      .filter(
        (elicitation): elicitation is ProtocolScopedDeclaration =>
          typeof elicitation === 'object' &&
          elicitation !== null &&
          !Array.isArray(elicitation) &&
          effectiveScope(elicitation, declarationScope).includes(
            protocolVersion,
          ),
      )
      .map(withoutScope);

    if (projectedElicitations.length > 0) {
      projected.elicitations = projectedElicitations;
    } else if (
      specification === V0_9_1_DRAFT_1_SPECIFICATION &&
      elicitations.length === 0
    ) {
      projected.elicitations = [];
    } else {
      delete projected.elicitations;
    }
  }

  return projected;
}

function projectDocument(
  document: McpDescriptionDocument,
  protocolVersion: SupportedProtocolVersion,
  specification: SupportedCoreSpecification,
): McpDescriptionDocument {
  const result = structuredClone(document);
  result.protocolVersions = [protocolVersion];

  for (const collection of scopedCollections) {
    const declarations = document[collection];
    if (!Array.isArray(declarations)) continue;

    const projected = declarations
      .filter(
        (declaration): declaration is ProtocolScopedDeclaration =>
          typeof declaration === 'object' &&
          declaration !== null &&
          !Array.isArray(declaration) &&
          effectiveScope(declaration, document.protocolVersions).includes(
            protocolVersion,
          ),
      )
      .map((declaration) =>
        projectDeclaration(
          declaration,
          document.protocolVersions,
          protocolVersion,
          specification,
        ),
      );

    if (projected.length > 0) {
      result[collection] = projected;
    } else if (
      specification === V0_9_1_DRAFT_1_SPECIFICATION &&
      (primitiveCollections as readonly string[]).includes(collection) &&
      Object.hasOwn(document, collection)
    ) {
      result[collection] = [];
    } else {
      delete result[collection];
    }
  }

  return result;
}

const componentNamespaces = [
  'schemas',
  'toolExamples',
  'resourceExamples',
  'resourceTemplateExamples',
  'promptExamples',
] as const;

function pruneUnusedComponents(document: McpDescriptionDocument): void {
  const components = document.components;
  if (!components) return;
  const registries = components as NonNullable<
    McpDescriptionDocument['components']
  >;

  const retained = new Set<string>();
  function collect(value: unknown): void {
    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }
    if (value === null || typeof value !== 'object') return;
    const reference = (value as JsonObject).$componentRef;
    if (typeof reference === 'string') {
      const match = /^#\/components\/([^/]+)\/([^/]+)$/.exec(reference);
      if (!match) return;
      const namespace = match[1]!;
      const name = match[2]!;
      if (!(componentNamespaces as readonly string[]).includes(namespace))
        return;
      const key = `${namespace}/${name}`;
      if (retained.has(key)) return;
      retained.add(key);
      const registry = registries[namespace];
      if (
        registry &&
        typeof registry === 'object' &&
        !Array.isArray(registry)
      ) {
        collect((registry as JsonObject)[name]);
      }
      return;
    }
    Object.values(value).forEach(collect);
  }

  for (const [key, value] of Object.entries(document)) {
    if (key !== 'components') collect(value);
  }

  for (const namespace of componentNamespaces) {
    const registry = registries[namespace];
    if (!registry || typeof registry !== 'object' || Array.isArray(registry)) {
      continue;
    }
    for (const name of Object.keys(registry)) {
      if (!retained.has(`${namespace}/${name}`)) delete registry[name];
    }
    if (Object.keys(registry).length === 0) delete components[namespace];
  }

  if (Object.keys(registries).length === 0) delete document.components;
}

export function projectEffectiveProtocolView(
  document: unknown,
  options: ProjectEffectiveProtocolViewOptions,
): OperationResult<McpDescriptionDocument> {
  const selection = selectCoreSpecification(
    document,
    options,
    'Effective Protocol View projection',
  );
  if (!selection.ok) {
    return {
      ok: false,
      diagnostics: selection.diagnostics.map((diagnostic) => ({
        ...diagnostic,
        protocolVersion: options.protocolVersion,
      })),
    };
  }
  const { specification } = selection;

  const sourceValidation = validateMcpDescription(document, {
    specification,
  });
  const sourceDiagnostics = diagnosticsForPhase(
    sourceValidation.diagnostics,
    'source',
    options.protocolVersion,
  );
  if (!sourceValidation.valid) {
    return { ok: false, diagnostics: sourceDiagnostics };
  }

  const source = document as McpDescriptionDocument;
  if (!source.protocolVersions.includes(options.protocolVersion)) {
    return {
      ok: false,
      diagnostics: [
        ...sourceDiagnostics,
        operationDiagnostic(
          specification === V0_9_SPECIFICATION ||
            specification === V0_9_RC_3_SPECIFICATION ||
            specification === V0_9_1_DRAFT_1_SPECIFICATION
            ? 'projection-protocol-version-not-declared'
            : 'projection-version-not-declared',
          `MCP protocol revision ${JSON.stringify(options.protocolVersion)} is absent from root protocolVersions`,
          ['protocolVersions'],
          options.protocolVersion,
        ),
      ],
    };
  }

  const value = projectDocument(source, options.protocolVersion, specification);
  if (
    specification === V0_9_SPECIFICATION ||
    specification === V0_9_RC_3_SPECIFICATION ||
    specification === V0_9_1_DRAFT_1_SPECIFICATION
  ) {
    pruneUnusedComponents(value);
  }
  const resultValidation = validateMcpDescription(value, {
    specification,
  });
  const diagnostics = uniqueDiagnostics(
    sourceDiagnostics,
    diagnosticsForPhase(
      resultValidation.diagnostics,
      'result',
      options.protocolVersion,
    ),
  );

  if (!resultValidation.valid) return { ok: false, diagnostics };
  return { ok: true, value, diagnostics };
}

const nativeKinds = {
  tool: { collection: 'tools', identity: 'name', typeName: 'Tool' },
  resource: { collection: 'resources', identity: 'uri', typeName: 'Resource' },
  resourceTemplate: {
    collection: 'resourceTemplates',
    identity: 'uriTemplate',
    typeName: 'ResourceTemplate',
  },
  prompt: { collection: 'prompts', identity: 'name', typeName: 'Prompt' },
} as const;

export type McpNativeKind = keyof typeof nativeKinds;

export interface ProjectMcpNativeValueOptions extends CoreSelectorOptions<
  | typeof V0_9_SPECIFICATION
  | typeof V0_9_RC_3_SPECIFICATION
  | typeof V0_9_1_DRAFT_1_SPECIFICATION
> {
  readonly protocolVersion: SupportedProtocolVersion;
  readonly kind: McpNativeKind;
  readonly identifier?: string;
  readonly keyOrder?: 'preserve' | 'document';
}

const descriptionOnlyFields = new Set([
  'protocolVersions',
  'examples',
  'interactionExamples',
  'completionExamples',
  'tags',
  'elicitations',
  'deprecated',
  'security',
  'clientRequirements',
]);

function nativeValue(declaration: JsonObject): JsonObject {
  const value: JsonObject = {};
  for (const [key, child] of Object.entries(declaration)) {
    if (descriptionOnlyFields.has(key) || key.startsWith('x-')) continue;
    if ((key === 'arguments' || key === 'icons') && Array.isArray(child)) {
      value[key] = child.map((entry) =>
        Object.fromEntries(
          Object.entries(entry as JsonObject).filter(
            ([field]) => !field.startsWith('x-'),
          ),
        ),
      );
    } else {
      value[key] = structuredClone(child);
    }
  }
  return value;
}

export function projectMcpNativeValue(
  document: unknown,
  options: ProjectMcpNativeValueOptions & { readonly identifier: string },
): OperationResult<JsonObject>;
export function projectMcpNativeValue(
  document: unknown,
  options: ProjectMcpNativeValueOptions & { readonly identifier?: undefined },
): OperationResult<JsonObject[]>;
export function projectMcpNativeValue(
  document: unknown,
  options: ProjectMcpNativeValueOptions,
): OperationResult<JsonObject | JsonObject[]>;
export function projectMcpNativeValue(
  document: unknown,
  options: ProjectMcpNativeValueOptions,
): OperationResult<JsonObject | JsonObject[]> {
  const failure = (
    code: string,
    message: string,
    path: readonly (number | string)[] = [],
  ): CoreDiagnostic =>
    operationDiagnostic(code, message, path, options.protocolVersion);
  const selection = selectCoreSpecification(
    document,
    options,
    'Native MCP projection',
  );
  if (!selection.ok) {
    return {
      ok: false,
      diagnostics: selection.diagnostics.map((diagnostic) => ({
        ...diagnostic,
        protocolVersion: options.protocolVersion,
      })),
    };
  }
  if (
    selection.specification !== V0_9_SPECIFICATION &&
    selection.specification !== V0_9_RC_3_SPECIFICATION &&
    selection.specification !== V0_9_1_DRAFT_1_SPECIFICATION
  ) {
    return {
      ok: false,
      diagnostics: [
        failure(
          'unsupported-specification',
          `Native MCP projection does not support ${JSON.stringify(selection.specification)}`,
        ),
      ],
    };
  }
  if (!Object.hasOwn(nativeKinds, options.kind)) {
    return {
      ok: false,
      diagnostics: [
        failure(
          'projection-unsupported-kind',
          `Unsupported MCP kind ${JSON.stringify(options.kind)}`,
        ),
      ],
    };
  }
  const selector = selection.specification;
  const view = projectEffectiveProtocolView(document, {
    selector,
    protocolVersion: options.protocolVersion,
  });
  if (!view.ok) {
    const sourceInvalid = view.diagnostics.some(
      (diagnostic) =>
        diagnostic.phase === 'source' && diagnostic.severity === 'error',
    );
    return {
      ok: false,
      diagnostics: sourceInvalid
        ? [
            ...view.diagnostics,
            failure(
              'projection-source-invalid',
              'Native MCP projection requires a valid source document',
            ),
          ]
        : view.diagnostics.map((diagnostic) =>
            diagnostic.code === 'projection-version-not-declared'
              ? { ...diagnostic, code: 'projection-revision-not-declared' }
              : diagnostic,
          ),
    };
  }
  const resolved = resolveMcpDescriptionComponentReferences(view.value, {
    selector,
  });
  if (!resolved.ok) return resolved;
  const diagnostics = uniqueDiagnostics(view.diagnostics, resolved.diagnostics);
  const { collection, identity } = nativeKinds[options.kind];
  if (
    selector === V0_9_1_DRAFT_1_SPECIFICATION &&
    options.identifier === undefined &&
    !Object.hasOwn(resolved.value, collection)
  ) {
    return {
      ok: false,
      diagnostics: [
        ...diagnostics,
        failure(
          'projection-list-undeclared',
          `The ${collection} list is not declared in the MCP Description document`,
          [collection],
        ),
      ],
    };
  }
  const declarations = (resolved.value[collection] ?? []) as JsonObject[];
  const selected = declarations
    .map((declaration, index) => ({ declaration, index }))
    .filter(
      ({ declaration }) =>
        options.identifier === undefined ||
        declaration[identity] === options.identifier,
    );
  if (options.identifier !== undefined && selected.length === 0) {
    return {
      ok: false,
      diagnostics: [
        ...diagnostics,
        failure(
          'projection-declaration-not-applicable',
          `No applicable ${options.kind} ${JSON.stringify(options.identifier)}`,
          [collection],
        ),
      ],
    };
  }
  const values = selected.map(({ declaration }) => {
    const value = nativeValue(declaration);
    return options.keyOrder === 'document'
      ? orderNativeValue(value, options.kind)
      : value;
  });
  const postconditionDiagnostics = selected.flatMap(({ index }, valueIndex) => {
    const failure = postconditionDiagnostic(
      values[valueIndex]!,
      nativeKinds[options.kind].typeName,
      collection,
      index,
      options.protocolVersion,
    );
    return failure ? [failure] : [];
  });
  if (postconditionDiagnostics.length > 0) {
    return {
      ok: false,
      diagnostics: uniqueDiagnostics(diagnostics, postconditionDiagnostics),
    };
  }
  const projectedDocument = { ...resolved.value };
  if (
    values.length > 0 ||
    (selector === V0_9_1_DRAFT_1_SPECIFICATION &&
      Object.hasOwn(resolved.value, collection))
  ) {
    projectedDocument[collection] = values;
  } else delete projectedDocument[collection];
  const resultValidation = validateMcpDescription(projectedDocument, {
    selector,
  });
  const resultDiagnostics = uniqueDiagnostics(
    diagnostics,
    diagnosticsForPhase(
      resultValidation.diagnostics,
      'result',
      options.protocolVersion,
    ),
  );
  if (!resultValidation.valid)
    return { ok: false, diagnostics: resultDiagnostics };
  return {
    ok: true,
    value: options.identifier === undefined ? values : values[0]!,
    diagnostics: resultDiagnostics,
  };
}
