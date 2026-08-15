const fs = require('fs');
const p = 'e:/SIH/disasterlens-frontend/src/components/chat/DisasterChat.jsx';
let buf = fs.readFileSync(p);

// The file was likely messed up. Let's just remove all null bytes AND actual bullets if they got mixed in.
let clean = Buffer.alloc(buf.length);
let j = 0;
for(let i=0; i<buf.length; i++) {
  if (buf[i] !== 0x00 && buf[i] !== 0xE2 && buf[i] !== 0x80 && buf[i] !== 0xA2) { // 0xE2 0x80 0xA2 is UTF-8 for bullet •
    clean[j++] = buf[i];
  }
}
fs.writeFileSync(p, clean.subarray(0, j));
console.log("Stripped bullets and nulls, remaining size:", j);
