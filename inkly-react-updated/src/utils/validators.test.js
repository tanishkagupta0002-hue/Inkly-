import { describe, expect, it } from 'vitest';
import { isValidEmail, validateLogin, validateContact, validatePublish } from './validators.js';

describe('Inkly form validation', () => {
  it('accepts a valid email and rejects an invalid email', () => {
    expect(isValidEmail('writer@example.com')).toBe(true);
    expect(isValidEmail('writer.example.com')).toBe(false);
  });

  it('returns errors for incomplete login details', () => {
    const errors = validateLogin({ name: 'A', email: 'wrong', password: '123' });
    expect(errors.name).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.password).toBeTruthy();
  });

  it('accepts valid contact form details', () => {
    const errors = validateContact({
      name: 'Saloni', email: 'saloni@example.com', subject: 'Project query',
      message: 'I would like to know more about Inkly.'
    });
    expect(errors).toEqual({});
  });

  it('prevents publishing a story with missing required content', () => {
    const errors = validatePublish({
      title: 'Hi', category: '', excerpt: 'Short', body: 'Too short',
      seoTitle: '', metaDescription: ''
    });
    expect(errors.title).toBeTruthy();
    expect(errors.category).toBeTruthy();
    expect(errors.excerpt).toBeTruthy();
    expect(errors.body).toBeTruthy();
  });
});
