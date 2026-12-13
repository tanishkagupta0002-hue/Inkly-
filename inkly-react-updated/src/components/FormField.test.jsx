import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FormField from './FormField.jsx';

describe('FormField component', () => {
  it('renders a labelled input and lets the user type', async () => {
    const user = userEvent.setup();
    render(<FormField label="Your name" name="name" placeholder="Enter name" />);
    const input = screen.getByRole('textbox', { name: 'Your name' });
    await user.type(input, 'Saloni');
    expect(input).toHaveValue('Saloni');
  });

  it('shows validation feedback when an error is passed', () => {
    render(<FormField label="Email" name="email" error="Enter a valid email address." />);
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('aria-invalid', 'true');
  });
});
