# 4. Connect this project to your bot

This is the only step you type yourself. It saves the access token on **your computer only**,
so it never passes through a chat.

1. Open a terminal (Mac: *Terminal*; Windows: *PowerShell*).
2. Go to the app folder. Your AI assistant tells you the exact line, for example:
   ```
   cd ~/my-pos
   ```
   (`cd` means "go into this folder".)
3. Type:
   ```
   npx tgcloud login
   ```
   (`npx tgcloud login` = "link this folder to my bot".)
4. When it asks for the token, paste the **access token** from step 3 (`app…`) and press Enter.
   Nothing may appear while you paste — that's normal.
5. You should see that it is linked to your bot. Tell your AI assistant "done".

The token is saved in the hidden folder `.tgcloud/`, which is never uploaded to GitHub.

Next: [Put the app online](05-deploy.md)
