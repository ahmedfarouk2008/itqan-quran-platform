// Single source for the password rules, used wherever a password is chosen
// (signup, admin adding a teacher, and all three settings pages).
export const PASSWORD_HINT = '٨ أحرف على الأقل، وفيها حرف إنجليزي كبير ورقم';

export const getPasswordRequirements = (password: string): Array<{ label: string; met: boolean }> => [
    { label: '٨ أحرف على الأقل', met: password.length >= 8 },
    { label: 'حرف إنجليزي كبير', met: /[A-Z]/.test(password) },
    { label: 'رقم', met: /[0-9]/.test(password) },
];

export const isPasswordValid = (password: string): boolean =>
    getPasswordRequirements(password).every((r) => r.met);
