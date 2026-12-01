import { render, screen } from '@test-utils';
import { JsonEditorField } from './json-editor-field';

describe('JsonEditorField', () => {
  it('renders a fixed-height, scrollable textarea (not an autosizing one)', () => {
    render(<JsonEditorField value={{ a: 1 }} onChange={() => {}} minRows={8} />);

    const input = screen.getByTestId('json-editor-input');
    // Mantine autosize sets data-no-overflow, which maps to overflow: hidden and
    // grows the box to fit all lines — the root cause of the scroll bug.
    expect(input).not.toHaveAttribute('data-no-overflow');
    expect(input.style.overflowY).toBe('auto');
    expect(input.style.height).toBe('100%');
  });

  it('keeps the user formatted text while the echoed value is unchanged', () => {
    const { rerender } = render(<JsonEditorField value={{ a: 1 }} onChange={() => {}} />);
    const input = screen.getByTestId('json-editor-input') as HTMLTextAreaElement;

    // Parent echoes the same value; the editor must not reformat/rewrite.
    rerender(<JsonEditorField value={{ a: 1 }} onChange={() => {}} />);
    expect(input.value).toBe('{\n  "a": 1\n}');
  });
});
