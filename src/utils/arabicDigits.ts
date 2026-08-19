const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export const toArabicDigits = (n: number | string): string =>
    String(n).split('').map((d) => ARABIC_DIGITS[Number(d)] ?? d).join('');
