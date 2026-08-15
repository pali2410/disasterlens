const fs = require('fs');
const path = require('path');
const p = path.join('disasterlens-frontend', 'src', 'components', 'chat', 'DisasterChat.jsx');
let content = fs.readFileSync(p, 'utf8');
content = content.replace(/\uFFFD/g, '•');
content = content.replace(/^[- ] (.+)$/gm, '<div style="padding-left:14px;margin:2px 0;position:relative"><span style="position:absolute;left:0">•</span>$1</div>');
fs.writeFileSync(p, content, 'utf8');
console.log('Fixed');
