import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Prose, ProseTable } from './Prose';

describe('Prose', () => {
  it('leaves the elements inside as they are', () => {
    render(
      <Prose size="sm">
        <h3>Range</h3>
        <ul>
          <li>Never below 0</li>
        </ul>
      </Prose>,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Range' })).toBeInTheDocument();
    expect(screen.getByRole('listitem')).toHaveTextContent('Never below 0');
  });
});

describe('ProseTable', () => {
  it('puts the table into a named box the keyboard can scroll', () => {
    render(
      <ProseTable label="Guide">
        <tbody>
          <tr>
            <td>0.2</td>
          </tr>
        </tbody>
      </ProseTable>,
    );

    const box = screen.getByRole('region', { name: 'Guide' });
    expect(box).toContainElement(screen.getByRole('table'));
    expect(box).toHaveAttribute('tabindex', '0');
  });
});
