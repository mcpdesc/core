import { describe, expect, it } from 'vitest';

import {
  V0_8_SCHEMA_URI,
  areMcpDescriptionDocumentsSemanticallyEquivalent,
  mergeEffectiveProtocolViews,
  projectEffectiveProtocolView,
} from '../src/index.js';

const extensions = {
  'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] },
};
const source = {
  $schema: V0_8_SCHEMA_URI,
  mcpdesc: '0.8.0',
  info: { name: 'extension-round-trip', version: '1.0.0' },
  protocolVersions: ['2025-11-25', '2026-07-28'],
  capabilities: [{ extensions }],
};

describe('mergeEffectiveProtocolViews', () => {
  it('compares elicitations after filtering each protocol view', () => {
    const scoped = {
      mcpdesc: '0.9.1',
      info: { name: 'scoped-elicitation', version: '1.0.0' },
      protocolVersions: ['2025-11-25', '2026-07-28'],
      tools: [
        {
          name: 'tool',
          inputSchema: { type: 'object' },
          elicitations: [
            {
              name: 'approval',
              mode: 'form',
              message: 'Approve?',
              requestedSchema: { type: 'object', properties: {} },
              protocolVersions: ['2026-07-28'],
            },
          ],
        },
      ],
    };
    const earlier = {
      ...scoped,
      protocolVersions: ['2025-11-25'],
      tools: [{ name: 'tool', inputSchema: { type: 'object' } }],
    };
    const result = mergeEffectiveProtocolViews([scoped, earlier]);
    expect(result.ok, JSON.stringify(result.diagnostics)).toBe(true);
    if (!result.ok) return;
    const earlyView = projectEffectiveProtocolView(result.value, {
      protocolVersion: '2025-11-25',
    });
    const lateView = projectEffectiveProtocolView(result.value, {
      protocolVersion: '2026-07-28',
    });
    expect(earlyView.ok).toBe(true);
    expect(lateView.ok).toBe(true);
    if (earlyView.ok)
      expect(earlyView.value.tools?.[0]?.elicitations).toBeUndefined();
    if (lateView.ok)
      expect(lateView.value.tools?.[0]?.elicitations).toHaveLength(1);
  });

  it('distinguishes omitted and empty elicitations while retaining other empty equivalences', () => {
    const omitted = {
      mcpdesc: '0.9.1',
      info: { name: 'equivalence', version: '1.0.0' },
      protocolVersions: ['2025-11-25'],
      tools: [{ name: 'tool', inputSchema: { type: 'object' } }],
    };
    const empty = structuredClone(omitted) as typeof omitted & {
      tools: Array<
        (typeof omitted.tools)[number] & {
          elicitations?: unknown[];
          tags?: unknown[];
        }
      >;
    };
    empty.tools[0]!.elicitations = [];
    expect(
      areMcpDescriptionDocumentsSemanticallyEquivalent(omitted, empty),
    ).toBe(false);
    expect(mergeEffectiveProtocolViews([omitted, empty]).ok).toBe(false);
    delete empty.tools[0]!.elicitations;
    empty.tools[0]!.tags = [];
    expect(
      areMcpDescriptionDocumentsSemanticallyEquivalent(omitted, empty),
    ).toBe(true);
    expect(mergeEffectiveProtocolViews([omitted, empty]).ok).toBe(true);
  });

  it('retains equivalent pre-standard and formal extension protocol views', () => {
    const original = structuredClone(source);
    const views = source.protocolVersions.map((protocolVersion) => {
      const result = projectEffectiveProtocolView(source, {
        specification: '0.8.0',
        protocolVersion,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('projection failed');
      return result.value;
    });

    const merged = mergeEffectiveProtocolViews(views, {
      specification: '0.8.0',
    });
    expect(merged.ok).toBe(true);
    if (!merged.ok) return;
    expect(merged.value.capabilities).toEqual([{ extensions }]);

    for (const [index, protocolVersion] of source.protocolVersions.entries()) {
      const roundTrip = projectEffectiveProtocolView(merged.value, {
        specification: '0.8.0',
        protocolVersion,
      });
      expect(roundTrip.ok).toBe(true);
      if (!roundTrip.ok) continue;
      expect(
        areMcpDescriptionDocumentsSemanticallyEquivalent(
          roundTrip.value,
          views[index],
        ),
      ).toBe(true);
    }
    expect(source).toEqual(original);
  });

  it('rejects conflicting views for the same protocol revision', () => {
    const changed = structuredClone(source);
    changed.capabilities[0].extensions['io.modelcontextprotocol/ui'] = {
      mimeTypes: ['text/plain'],
    };
    const result = mergeEffectiveProtocolViews([source, changed], {
      specification: '0.8.0',
    });
    expect(result.ok).toBe(false);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({ code: 'conflicting-protocol-view' }),
    );
  });
});
