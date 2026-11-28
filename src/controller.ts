import type { TemplateResult } from './geometry/template';
import { parseInputs, type TemplateParams, type Unit } from './inputs';

interface Built {
  result: TemplateResult;
  fileName: string;
}

export type ViewState =
  | ({ status: 'ready' } & Built)
  | { status: 'invalid'; message: string; last?: Built };

const BUILD_FAILED = 'Could not build this template. Try a different scale or fret count.';

/**
 * Turns raw form values into what the page should show. Builds are synchronous,
 * so the returned state always belongs to the values just passed in.
 */
export function createController(build: (params: TemplateParams) => TemplateResult): {
  update(scaleText: string, unit: Unit, fretsText: string): ViewState;
} {
  let last: Built | undefined;

  const invalid = (message: string): ViewState => (last ? { status: 'invalid', message, last } : { status: 'invalid', message });

  return {
    update(scaleText, unit, fretsText) {
      const parsed = parseInputs(scaleText, unit, fretsText);
      if (!parsed.ok) return invalid(parsed.message);
      try {
        last = { result: build(parsed.params), fileName: parsed.fileName };
      } catch {
        return invalid(BUILD_FAILED);
      }
      return { status: 'ready', ...last };
    },
  };
}
