import { describe, expect, it } from 'vitest';
import { translateMessage } from './shared';

describe('translateMessage', () => {
  it('returns english messages as-is when locale is en', () => {
    const msg = 'Expense created successfully.';
    expect(translateMessage(msg, 'en')).toBe(msg);
  });

  it('translates exact matches to Spanish', () => {
    expect(translateMessage('Expense created successfully.', 'es')).toBe('Gasto creado correctamente.');
    expect(translateMessage('You left the group.', 'es')).toBe('Saliste del grupo.');
    expect(translateMessage("You're not authorized to do this.", 'es')).toBe('No estás autorizado para hacer esto.');
  });

  it('is case-insensitive and trims whitespace', () => {
    expect(translateMessage('  expense created successfully.  ', 'es')).toBe('Gasto creado correctamente.');
    expect(translateMessage('you left the group.', 'es')).toBe('Saliste del grupo.');
  });

  it('correctly translates dynamic regex-based messages', () => {
    expect(translateMessage('Item 3: name is required.', 'es')).toBe('Artículo 3: el nombre es obligatorio.');
    expect(translateMessage('Item 12: unit price must be greater than 0.', 'es')).toBe('Artículo 12: el precio unitario debe ser mayor a 0.');
    expect(translateMessage('Item 7: quantity must be a whole number greater than 0.', 'es')).toBe('Artículo 7: la cantidad debe ser un entero mayor a 0.');
    expect(translateMessage('Could not find user by email: test@example.com', 'es')).toBe('No se pudo buscar el usuario por correo: test@example.com');
    expect(translateMessage('Invalid email(s): bad1, bad2', 'es')).toBe('Correos inválidos: bad1, bad2');
  });

  it('handles row-level security or permission denied fallback', () => {
    expect(translateMessage('new row violates row-level security policy for table "expenses"', 'es')).toBe('No estás autorizado para hacer esto.');
    expect(translateMessage('Permission denied on schema public', 'es')).toBe('No estás autorizado para hacer esto.');
  });

  it('returns original message if no translation is found', () => {
    expect(translateMessage('Some brand new unlocalized message.', 'es')).toBe('Some brand new unlocalized message.');
  });
});
