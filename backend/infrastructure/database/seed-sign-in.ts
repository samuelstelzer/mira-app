import { withOwner } from "./owner.ts";
import { hashPassword } from "../session-secrets.ts";
export async function seedSignIn(password: string) {
  await withOwner(async (client) => {
    const [sam, jo, blocked] = await Promise.all([
      hashPassword(password),
      hashPassword(password),
      hashPassword(password),
    ]);
    // One explicit seed. A collision must never change existing credentials.
    await client.query(
      `INSERT INTO app.accounts (id,email,password_hash,suspended) VALUES
 (gen_random_uuid(),'Sam.a+Table@example.test',$1,false),
 (gen_random_uuid(),'Jo@example.test',$2,false),
 (gen_random_uuid(),'Suspended@example.test',$3,true)`,
      [sam, jo, blocked],
    );
  });
}
