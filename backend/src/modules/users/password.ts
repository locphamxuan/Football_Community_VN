import argon2 from 'argon2';

export const hashPassword = (password: string): Promise<string> =>
  argon2.hash(password, { type: argon2.argon2id });

let dummyHash: Promise<string> | undefined;

/** Without a stored hash it still does the same work, so timing does not reveal unknown phones. */
export async function verifyPassword(hash: string | null, password: string): Promise<boolean> {
  dummyHash ??= hashPassword('no such account');
  const matches = await argon2.verify(hash ?? (await dummyHash), password);
  return hash !== null && matches;
}
