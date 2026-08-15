const fs = require('fs');
const p = 'e:/SIH/disasterlens-frontend/src/components/chat/DisasterChat.jsx';
let buf = fs.readFileSync(p);
// If it has null bytes but isn't actually utf16 decoded properly, let's just strip 0x00
let clean = Buffer.alloc(buf.length);
let j = 0;
for(let i=0; i<buf.length; i++) {
  if(buf[i] !== 0x00) {
    clean[j++] = buf[i];
  }
}
fs.writeFileSync(p, clean.subarray(0, j));
console.log("Stripped null bytes");
