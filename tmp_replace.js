const fs = require('fs');

const file = 'src/renderer/components/Toolbar.tsx';
let content = fs.readFileSync(file, 'utf8');

// Replace all aria-label={t('...')} with aria-label={t('...')} title={t('...')}
content = content.replace(
  /aria-label=\{t\('([^']+)'(,\s*'[^']+')?\)\}/g,
  (match, p1, p2) => {
    return `${match} title={t('${p1}'${p2 || ''})}`;
  }
);

fs.writeFileSync(file, content);
console.log('done');
