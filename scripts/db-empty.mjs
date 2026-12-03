// يرجع 0 إذا قاعدة البيانات فاضية (ما فيها مستخدمين)، و1 إذا فيها بيانات.
// يُستخدم في start.sh لتعبئة البيانات التجريبية أول مرة فقط.
import pg from "pg";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const { rows } = await c.query("select count(*)::int as n from users");
await c.end();
process.exit(rows[0].n === 0 ? 0 : 1);
