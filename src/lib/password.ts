import { compare, hash } from "bcryptjs";
// Embedded common-password denylist; also subject to length and email checks.
export const COMMON_PASSWORDS = new Set(`123456 password 123456789 12345 12345678 qwerty 1234567 111111 1234567890 123123 abc123 password1 1234 iloveyou 1q2w3e4r 000000 qwerty123 zaq12wsx dragon sunshine princess letmein 654321 monkey 27653 1qaz2wsx 123321 qwertyuiop superman asdfghjkl 7777777 121212 admin welcome football 123qwe zxcvbnm 1q2w3e 555555 666666 123abc password123 112233 123654 qazwsx azerty 987654321 123456a michael master jennifer jordan hunter buster soccer harley batman andrew tigger charlie robert thomas hockey ranger daniel starwars klaster 11223344 george computer michelle jessica pepper 1111 zxcvbn 55555 11111111 131313 freedom 777777 pass fuckyou secret welcome1 whatever trustno1 password1234 password12345 password123456 qwertyuiop12 qwertyuiop123 123456789012 1234567890123 12345678901234 123456789012345 1234567890123456 abcdefghijkl administrator changeme12345 welcome12345`.split(/\s+/));
export function validPassword(password: unknown, email: string): password is string {
  return typeof password === "string" && password.length >= 12 && Buffer.byteLength(password, "utf8") <= 72 &&
    password.toLowerCase() !== email.toLowerCase() && !COMMON_PASSWORDS.has(password.toLowerCase());
}
export const hashPassword = (password: string) => hash(password, 12);
export const checkPassword = (password: string, encoded: string) => compare(password, encoded);
