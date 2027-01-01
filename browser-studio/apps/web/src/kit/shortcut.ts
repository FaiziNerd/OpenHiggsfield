/** The letter of a shortcut such as Ctrl+Z. On Cyrillic, Greek, Arabic or Hebrew keyboards `key` holds that
 * alphabet's letter, so the position of the key decides. Latin layouts such as AZERTY keep their own letters. */
export const letter = ({ key, code }: { key: string; code?: string }) =>
  /^[^\x00-\x7f]+$/.test(key) && /^Key[A-Z]$/.test(code ?? '') ? code!.slice(3).toLowerCase() : key.toLowerCase();
