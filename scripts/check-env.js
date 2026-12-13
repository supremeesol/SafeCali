const path = require('path');
require('./load-env')(path.join(__dirname, '..'));

const need = [
  ['DATABASE_URL', 'Neon connection string (https://neon.tech)'],
  ['AUTH_SECRET', 'random string; run: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64url\'))"']
];
let bad = 0;
for (const [k, hint] of need) {
  const ok = !!process.env[k];
  if (!ok) bad++;
  console.log((ok ? 'OK      ' : 'MISSING ') + k + (ok ? '' : '  -> ' + hint));
}
console.log(process.env.MOD_PASSWORD ? 'OK      MOD_PASSWORD (moderator page /moderator.html)' : 'OPTIONAL MOD_PASSWORD  -> set it to enable the moderator page (/moderator.html) that gives alerts the Official badge');
process.exit(bad ? 1 : 0);
