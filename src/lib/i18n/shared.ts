export type Locale = 'en' | 'es';

export const DEFAULT_LOCALE: Locale = 'en';

export function resolveLocale(input: string | null | undefined): Locale {
  const normalized = String(input ?? '')
    .trim()
    .toLowerCase();

  if (normalized.startsWith('es')) {
    return 'es';
  }

  return 'en';
}

export function resolveLocaleFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) {
    return DEFAULT_LOCALE;
  }

  const candidates = header
    .split(',')
    .map((entry) => entry.split(';')[0]?.trim())
    .filter(Boolean);

  for (const candidate of candidates) {
    const locale = resolveLocale(candidate);
    if (locale === 'es') {
      return 'es';
    }
  }

  return 'en';
}

export function tx(locale: Locale, english: string, spanish: string) {
  return locale === 'es' ? spanish : english;
}

export function translateMessage(message: string, locale: Locale): string {
  if (locale !== 'es') {
    return message;
  }

  const normalized = message.trim();

  // 1. Regex patterns for dynamic messages
  const issuePatterns: Array<{ pattern: RegExp; translate: (match: RegExpExecArray) => string }> = [
    {
      pattern: /^Item (\d+): name is required\.$/i,
      translate: (match) => `Artículo ${match[1]}: el nombre es obligatorio.`,
    },
    {
      pattern: /^Item (\d+): unit price must be greater than 0\.$/i,
      translate: (match) => `Artículo ${match[1]}: el precio unitario debe ser mayor a 0.`,
    },
    {
      pattern: /^Item (\d+): quantity must be a whole number greater than 0\.$/i,
      translate: (match) => `Artículo ${match[1]}: la cantidad debe ser un entero mayor a 0.`,
    },
    {
      pattern: /^Item (\d+): one assignee is not in this group\.$/i,
      translate: (match) => `Artículo ${match[1]}: uno de los asignados no pertenece al grupo.`,
    },
    {
      pattern: /^Item (\d+): non-shared items can only have one assignee\.$/i,
      translate: (match) => `Artículo ${match[1]}: los artículos no compartidos solo permiten un asignado.`,
    },
    {
      pattern: /^Could not find user by email: (.*)$/i,
      translate: (match) => `No se pudo buscar el usuario por correo: ${match[1]}`,
    },
    {
      pattern: /^Could not find user by username: (.*)$/i,
      translate: (match) => `No se pudo buscar el usuario por nombre de usuario: ${match[1]}`,
    },
    {
      pattern: /^Could not check friendship status: (.*)$/i,
      translate: (match) => `No se pudo verificar el estado de amistad: ${match[1]}`,
    },
    {
      pattern: /^Could not check pending requests: (.*)$/i,
      translate: (match) => `No se pudieron verificar las solicitudes pendientes: ${match[1]}`,
    },
    {
      pattern: /^Could not send friend request: (.*)$/i,
      translate: (match) => `No se pudo enviar la solicitud de amistad: ${match[1]}`,
    },
    {
      pattern: /^Members updated: (\d+) added, (\d+) invited, (\d+) placeholders added, (\d+) placeholders replaced\.$/i,
      translate: (match) => `Miembros actualizados: ${match[1]} agregados, ${match[2]} invitados, ${match[3]} temporales agregados, ${match[4]} temporales reemplazados.`,
    },
    {
      pattern: /^Members updated: (.*)$/i,
      translate: (match) => {
        return `Miembros actualizados: ${match[1]}`
          .replace(/added/g, 'agregados')
          .replace(/invited/g, 'invitados')
          .replace(/placeholders/g, 'temporales')
          .replace(/replaced/g, 'reemplazados');
      },
    },
    {
      pattern: /^Could not delete group: (.*)$/i,
      translate: (match) => `No se pudo eliminar el grupo: ${match[1]}`,
    },
    {
      pattern: /^Could not delete expense: (.*)$/i,
      translate: (match) => `No se pudo eliminar el gasto: ${match[1]}`,
    },
    {
      pattern: /^Could not leave the group:? (.*)$/i,
      translate: (match) => `No se pudo salir del grupo: ${match[1]}`,
    },
    {
      pattern: /^Could not accept request: (.*)$/i,
      translate: (match) => `No se pudo aceptar la solicitud: ${match[1]}`,
    },
    {
      pattern: /^Could not decline request: (.*)$/i,
      translate: (match) => `No se pudo rechazar la solicitud: ${match[1]}`,
    },
    {
      pattern: /^Could not cancel request: (.*)$/i,
      translate: (match) => `No se pudo cancelar la solicitud: ${match[1]}`,
    },
    {
      pattern: /^Could not remove friend: (.*)$/i,
      translate: (match) => `No se pudo eliminar al amigo: ${match[1]}`,
    },
    {
      pattern: /^Could not save friendship: (.*)$/i,
      translate: (match) => `No se pudo guardar la amistad: ${match[1]}`,
    },
    {
      pattern: /^Could not verify group ownership: (.*)$/i,
      translate: (match) => `No se pudo verificar la propiedad del grupo: ${match[1]}`,
    },
    {
      pattern: /^Could not delete group expenses: (.*)$/i,
      translate: (match) => `No se pudo eliminar los gastos del grupo: ${match[1]}`,
    },
    {
      pattern: /^Invalid placeholder names: (.*)$/i,
      translate: (match) => `Nombres temporales inválidos: ${match[1]}`,
    },
    {
      pattern: /^Invalid email\(s\): (.*)$/i,
      translate: (match) => `Correos inválidos: ${match[1]}`,
    },
  ];

  for (const issuePattern of issuePatterns) {
    const match = issuePattern.pattern.exec(normalized);
    if (match) {
      return issuePattern.translate(match);
    }
  }

  // 2. Exact match dictionary
  const dictionary: Record<string, string> = {
    // Auth Validation & Errors (Zod & Supabase)
    'Valid email is required.': 'Se requiere un correo válido.',
    'Password must be at least 6 characters.': 'La contraseña debe tener al menos 6 caracteres.',
    'Name is required.': 'El nombre es obligatorio.',
    'Invalid form input.': 'Datos del formulario inválidos.',
    'Invalid email credentials': 'Credenciales de acceso inválidas.',
    'Invalid login credentials': 'Correo o contraseña incorrectos.',
    'User already registered': 'El usuario ya se encuentra registrado.',
    'Email not confirmed': 'El correo no ha sido confirmado aún.',
    'Signup requires email confirmation.': 'El registro requiere confirmación por correo electrónico.',

    // Group Validation & Actions
    'Group name must have at least 2 characters.': 'El nombre del grupo debe tener al menos 2 caracteres.',
    'Invalid group data.': 'Datos del grupo inválidos.',
    'Group created successfully.': 'Grupo creado correctamente.',
    'Group updated successfully.': 'Grupo actualizado correctamente.',
    'Could not create group.': 'No se pudo crear el grupo.',
    'Could not add owner to group.': 'No se pudo agregar al creador al grupo.',
    'Could not add members.': 'No se pudieron agregar los miembros.',
    'Only the group owner can delete this group.': 'Solo el propietario del grupo puede eliminar este grupo.',
    'You left the group.': 'Saliste del grupo.',
    'Group owners cannot leave the group.': 'Los propietarios del grupo no pueden salir del grupo.',
    'You already left this group.': 'Ya saliste de este grupo.',
    'You are not a member of this group.': 'No eres miembro de este grupo.',
    'You cannot leave yet because your past expenses, settlements, or shares are still linked to this group.': 'Aún no puedes salir porque tus gastos, pagos o participaciones históricas siguen vinculados a este grupo.',

    // Expense Validation & Actions
    'Invalid expense form.': 'Formulario de gasto inválido.',
    'Title must be at least 2 characters.': 'El título debe tener al menos 2 caracteres.',
    'Amount is required.': 'El monto es obligatorio.',
    'Use a 3-letter currency code.': 'Usa un código de moneda de 3 letras.',
    'Date is required.': 'La fecha es obligatoria.',
    'Paid by is required.': 'Quien pagó es obligatorio.',
    'Tip percentage must be 0 or greater.': 'La propina debe ser 0 o mayor.',
    'Tip percentage is too large.': 'La propina es demasiado grande.',
    'Delivery fee must be 0 or greater.': 'El cargo de envío debe ser 0 o mayor.',
    'Payer must be a group member.': 'Quien pagó debe pertenecer al grupo.',
    'Select at least one participant for equal itemized split.': 'Selecciona al menos un participante para la división igual itemizada.',
    'Could not compute itemized shares.': 'No se pudo calcular la división del gasto itemizado.',
    'Expense created successfully.': 'Gasto creado correctamente.',
    'Expense updated successfully.': 'Gasto actualizado correctamente.',
    'Expense deleted successfully.': 'Gasto eliminado correctamente.',
    'Expense not found.': 'No se encontró el gasto.',
    'Subtotal amount must be greater than 0.': 'El monto subtotal debe ser mayor a 0.',
    'Select at least one participant.': 'Selecciona al menos un participante.',
    'At least one participant is required.': 'Se requiere al menos un participante.',
    'Every participant must have a valid custom amount.': 'Cada participante debe tener un monto personalizado válido.',
    'Custom amounts must add up to the total amount.': 'Los montos personalizados deben sumar el total.',
    'Every participant must have a valid percentage.': 'Cada participante debe tener un porcentaje válido.',
    'Percentages must add up to 100.': 'Los porcentajes deben sumar 100.',
    'Add at least one line item for an itemized expense.': 'Agrega al menos un artículo para un gasto itemizado.',
    "You're not authorized to do this.": 'No estás autorizado para hacer esto.',

    // Friend Validation & Actions
    'Enter an email or username.': 'Ingresa un correo o nombre de usuario.',
    'No user found with that email/username.': 'No se encontró un usuario con ese correo/nombre de usuario.',
    'You cannot add yourself as a friend.': 'No puedes agregarte a ti mismo como amigo.',
    'You are already friends with this user.': 'Ya eres amigo de este usuario.',
    'You already sent a friend request to this user.': 'Ya enviaste una solicitud de amistad a este usuario.',
    'This user already sent you a request. Accept it below.': 'Este usuario ya te envió una solicitud. Acéptala abajo.',
    'Friend request sent.': 'Solicitud de amistad enviada.',

    // Settlement Validation & Actions
    'Invalid settlement form.': 'Formulario de pago inválido.',
    'Payer is required.': 'Quien pagó es obligatorio.',
    'Receiver is required.': 'Quien recibió es obligatorio.',
    'Payer and receiver must be different users.': 'Quien pagó y quien recibió deben ser personas diferentes.',
    'Amount must be greater than 0.': 'El monto debe ser mayor que 0.',
    'Payer and receiver must belong to this group.': 'Quien pagó y quien recibió deben pertenecer a este grupo.',
    'Settlement recorded successfully.': 'Pago registrado correctamente.',
    
    // Generic fallback errors
    'Request failed.': 'La solicitud falló.',
  };

  const exactMatch = dictionary[normalized];
  if (exactMatch) return exactMatch;

  const lowerNormalized = normalized.toLowerCase();
  for (const [englishKey, spanishVal] of Object.entries(dictionary)) {
    if (englishKey.trim().toLowerCase() === lowerNormalized) {
      return spanishVal;
    }
  }

  if (
    lowerNormalized.includes('row-level security policy') ||
    lowerNormalized.includes('permission denied')
  ) {
    return 'No estás autorizado para hacer esto.';
  }

  return normalized;
}

