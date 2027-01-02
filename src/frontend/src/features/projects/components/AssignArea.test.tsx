import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AssignArea } from './AssignArea';
import { AssignBar } from './AssignBar';
import { AssignTarget } from './AssignTarget';
import { demoModules } from './moduleDemoData';

function Harness({ onPress = vi.fn(), onEnd = vi.fn() }: { onPress?: (entry: string) => void; onEnd?: () => void }) {
  const [picked, setPicked] = useState<string | null>('sign-in');
  return (
    <>
      <AssignArea active onEnd={onEnd}>
        <AssignBar modules={demoModules} picked={picked} onPick={setPicked} onDone={onEnd} announcement="Login: Sign-in" />
        {['Login', 'Search', 'Report'].map((entry) => (
          <div key={entry}>
            <AssignTarget entry={entry} onPress={() => onPress(entry)} />
          </div>
        ))}
      </AssignArea>
      <input aria-label="Elsewhere" />
    </>
  );
}

const target = (name: string) => screen.getByRole('button', { name });

describe('AssignArea', () => {
  it('names each row with the picked module', async () => {
    render(<Harness />);
    expect(target('Assign Sign-in to Login')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'No module', hidden: true }));
    expect(target('Remove the module of Login')).toBeInTheDocument();
  });

  it('is one stop for Tab, whose rows the arrow keys reach', async () => {
    const onPress = vi.fn();
    render(<Harness onPress={onPress} />);

    target('Assign Sign-in to Login').focus();
    await userEvent.keyboard('{ArrowUp}{Enter}{ArrowDown}{Enter}{End}{ArrowDown} ');
    expect(onPress.mock.calls).toEqual([['Login'], ['Search'], ['Report']]);

    await userEvent.tab();
    expect(screen.getByRole('textbox', { name: 'Elsewhere' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(target('Assign Sign-in to Report')).toHaveFocus();
  });

  it('ends with Done, and with Escape from anywhere', async () => {
    const onEnd = vi.fn();
    render(<Harness onEnd={onEnd} />);

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onEnd).toHaveBeenCalledTimes(1);

    screen.getByRole('textbox', { name: 'Elsewhere' }).focus();
    await userEvent.keyboard('{Escape}');
    expect(onEnd).toHaveBeenCalledTimes(2);
  });

  it('announces what the last press did', () => {
    render(<Harness />);
    expect(screen.getByRole('status')).toHaveTextContent('Login: Sign-in');
  });
});
