const fs = require('fs');
const p = 'e:/SIH/disasterlens-frontend/src/components/chat/DisasterChat.jsx';
let text = fs.readFileSync(p, 'utf8');
// Remove all bullet characters
text = text.replace(/•/g, '');
fs.writeFileSync(p, text, 'utf8');
console.log("Stripped bullets");
