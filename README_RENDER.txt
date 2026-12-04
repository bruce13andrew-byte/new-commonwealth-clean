THE NEW COMMONWEALTH — RENDER-READY PHONE COUNCIL

This edition includes the classroom QR code on the public display.

UPLOAD TO GITHUB:
- Extract the ZIP first.
- Upload the CONTENTS of the extracted folder to the ROOT of your GitHub repository.
- The GitHub repository top level should show package.json, server.js, public/, vendor/ and README_RENDER.txt.
- Do not upload the ZIP by itself and do not nest everything in an extra folder.

RENDER -> EXISTING WEB SERVICE -> SETTINGS:
- Language: Node
- Root Directory: leave blank IF server.js is at the GitHub repository root
- Build Command: npm install
- Start Command: npm start   (or node server.js)
- Use a Node runtime version 20 or newer

Then use Manual Deploy -> Deploy latest commit.

TROUBLESHOOTING:
- In Render open Events/Logs and inspect the last ERROR at the bottom.
- "Could not read package.json" = package.json missing, incorrect root directory, or old GitHub commit.
- "Cannot find module './vendor/QRCode'" = vendor/ folder missing or uploaded at the wrong level.
- "Game file missing" = public/index.html is missing or uploaded at the wrong level.
- "No open ports detected" = make sure the Start Command runs server.js and uses the Render PORT environment variable (server.js already supports this).

AFTER DEPLOY:
- Open your https://<name>.onrender.com address on your laptop.
- Create a PHONE COUNCIL lobby and open the public display.
- The QR uses the public https:// address and can be scanned with phones on any internet connection.

IMPORTANT: The server currently stores rooms and votes only in memory.
When Render restarts the service, active rooms and their votes disappear.
This is for supervised classroom testing, not a fully durable voting service.
