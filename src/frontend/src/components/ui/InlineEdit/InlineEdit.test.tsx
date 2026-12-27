import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { InlineEdit, type InlineEditProps } from './InlineEdit';
import { InlineInput } from './InlineInput';

function renderEdit(props: Partial<InlineEditProps> = {}) {
  const onCommit = vi.fn();
  function Demo() {
    const [value, setValue] = useState('Login');
    return (
      <>
        <InlineEdit
          value={value}
          label="Name of Login"
          onCommit={(next) => {
            onCommit(next);
            setValue(next);
          }}
          {...props}
        />
        <button type="button">Elsewhere</button>
      </>
    );
  }
  const view = render(<Demo />);
  return { onCommit, ...view };
}

const text = (name = 'Login') => screen.getByRole('button', { name: `Edit ${name}` });
const input = () => screen.getByRole('textbox', { name: 'Name of Login' });

describe('InlineEdit', () => {
  it('opens on click with the text selected, so typing replaces it, and Enter stores it', async () => {
    const { onCommit } = renderEdit();

    await userEvent.click(text());
    await userEvent.keyboard('  Sign in {Enter}');

    expect(onCommit.mock.calls).toEqual([['Sign in']]);
    expect(text('Sign in')).toHaveFocus();
  });

  it('opens with Enter and stores when focus moves away, without taking it back', async () => {
    const { onCommit } = renderEdit();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');

    await userEvent.type(input(), ' form');
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));

    expect(onCommit).toHaveBeenCalledWith('Login form');
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
  });

  it('restores the text on Escape', async () => {
    const { onCommit } = renderEdit();
    await userEvent.click(text());
    await userEvent.keyboard('Other{Escape}');

    expect(onCommit).not.toHaveBeenCalled();
    expect(text()).toHaveFocus();
  });

  it('stores nothing when the text did not change', async () => {
    const { onCommit } = renderEdit();
    await userEvent.click(text());
    await userEvent.keyboard('Login {Enter}');

    expect(onCommit).not.toHaveBeenCalled();
  });

  it('restores the old text for an empty one and says so', async () => {
    const onEmpty = vi.fn();
    const { onCommit } = renderEdit({ onEmpty });
    await userEvent.click(text());
    await userEvent.keyboard('{Backspace}{Enter}');

    expect(onEmpty).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
    expect(text()).toBeInTheDocument();
  });

  it('stays open with the reason while the text is not valid', async () => {
    const { onCommit } = renderEdit({ validate: (value) => (value.length > 5 ? 'Too long.' : undefined) });
    await userEvent.click(text());
    await userEvent.keyboard('Sign in');
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));

    expect(input()).toHaveValue('Sign in');
    expect(input()).toBeInvalid();
    expect(input()).toHaveAccessibleDescription('Too long.');
    expect(onCommit).not.toHaveBeenCalled();

    await userEvent.type(input(), '{Backspace}{Backspace}');
    expect(input()).not.toBeInvalid();
    await userEvent.keyboard('{Enter}');
    expect(onCommit).toHaveBeenCalledWith('Sign');
  });

  it('turns pasted line breaks into spaces', async () => {
    renderEdit();
    await userEvent.click(text());
    await userEvent.paste('Login\r\nand\nlogout');

    expect(input()).toHaveValue('Login and logout');
  });

  it('reports the typed text until it is stored or dropped', async () => {
    const onDraftChange = vi.fn();
    renderEdit({ onDraftChange });
    await userEvent.click(text());
    await userEvent.keyboard('A');
    expect(onDraftChange).toHaveBeenLastCalledWith('A');

    await userEvent.keyboard('{Escape}');
    expect(onDraftChange).toHaveBeenLastCalledWith(undefined);
  });

  it('keeps the typed text when the value changes from outside', async () => {
    const { rerender } = render(<InlineEdit value="Login" label="Name" onCommit={vi.fn()} />);
    await userEvent.click(text());
    await userEvent.keyboard('Mine');

    rerender(<InlineEdit value="Theirs" label="Name" onCommit={vi.fn()} />);

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Mine');
  });

  it('can be opened from outside', () => {
    renderEdit({ editing: true });

    expect(input()).toHaveFocus();
    expect((input() as HTMLInputElement).selectionEnd).toBe('Login'.length);
  });
});

describe('InlineInput', () => {
  it('asks a touch screen for the keyboard it is given', () => {
    const handlers = { onValueChange: vi.fn(), onEnter: vi.fn(), onEscape: vi.fn(), onLeave: vi.fn() };
    render(<InlineInput label="Optimistic" value="1" inputMode="decimal" {...handlers} />);

    expect(screen.getByRole('textbox', { name: 'Optimistic' })).toHaveAttribute('inputmode', 'decimal');
  });
});

describe('InlineEdit with wrap', () => {
  it.each(['{Enter}', '{Shift>}{Enter}{/Shift}'])('stores one line with %s', async (keys) => {
    const { onCommit } = renderEdit({ wrap: true });
    await userEvent.click(text());
    expect(input().tagName).toBe('TEXTAREA');

    await userEvent.keyboard(`Sign in${keys}`);

    expect(onCommit.mock.calls).toEqual([['Sign in']]);
  });

  it('turns line breaks that do not come from the keyboard into spaces', () => {
    renderEdit({ wrap: true, editing: true });

    fireEvent.change(input(), { target: { value: 'Sign\nin' } });

    expect(input()).toHaveValue('Sign in');
  });
});

describe('InlineInput with onPasteLines', () => {
  function renderPaste(start = '') {
    const onPasteLines = vi.fn();
    function Demo() {
      const [value, setValue] = useState(start);
      return <InlineInput label="New" value={value} onValueChange={setValue} onEnter={vi.fn()} onEscape={vi.fn()} onPasteLines={onPasteLines} wrap focusOnMount />;
    }
    render(<Demo />);
    return onPasteLines;
  }
  const box = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'New' });

  it('hands over several lines pasted into the empty input as they are', async () => {
    const onPasteLines = renderPaste();

    await userEvent.paste('- One\r\n\n\tTwo ');

    expect(onPasteLines.mock.calls).toEqual([[['- One', '', '\tTwo ']]]);
    expect(box()).toHaveValue('');
  });

  it('puts a single line in as text, without the space around it', async () => {
    const onPasteLines = renderPaste();

    await userEvent.paste('\n  One \n\n');

    expect(onPasteLines).not.toHaveBeenCalled();
    expect(box()).toHaveValue('One');
  });

  it('turns the line breaks into spaces when there is text already', async () => {
    const onPasteLines = renderPaste('Zero ');
    box().setSelectionRange(5, 5);

    await userEvent.paste('One\nTwo');

    expect(onPasteLines).not.toHaveBeenCalled();
    expect(box()).toHaveValue('Zero One Two');
  });
});

describe('InlineEdit that goes on with a text typed in another place', () => {
  function renderResumed(onCommit = vi.fn()) {
    render(
      <>
        <input aria-label="Other" />
        <InlineEdit value="Login" label="Name" startText="Log" onCommit={onCommit} />
      </>,
    );
    return onCommit;
  }

  it('is open with the text and the cursor behind it', async () => {
    const onCommit = renderResumed();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();

    await userEvent.keyboard('out{Enter}');

    expect(onCommit.mock.calls).toEqual([['Logout']]);
  });

  it('leaves the focus where the person works', () => {
    const other = document.body.appendChild(document.createElement('input'));
    other.focus();
    renderResumed();

    expect(other).toHaveFocus();
    other.remove();
  });

  it('starts from the value when it is opened again', async () => {
    renderResumed();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Edit Login' }));

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Login');
  });
});
